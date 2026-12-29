'use strict';
const { nonempty, requireProof } = require('./policy.cjs');
// A pinned installation supplies authenticated, bounded synchronous HTTP and authoritative
// discovery. The route prefix is trusted deployment configuration (including on-prem roots).
function hosted(provider, installation) {
    const { prefix, http, discover, normalize, lookup, verifyResponse } = installation;
    requireProof(['azure', 'github'].includes(provider) && nonempty(prefix));
    const azure = provider === 'azure';
    function id(candidate) {
        requireProof(/^[1-9]\d*$/.test(candidate.request));
        return String(candidate.request);
    }
    const request = (method, suffix, body, key) => http({ method, path: prefix + suffix + (azure ? '?api-version=7.1' : ''), body, key });
    const pulls = azure ? '/pullrequests' : '/pulls';
    return {
        discover: () => discover(request),
        lookup,
        mutate(c, key) {
            const x = c.candidate;
            let result;
            if (c.action === 'create') {
                const { title, description, draft, head, base } = installation.details(x);
                requireProof(nonempty(title) && nonempty(head) && nonempty(base) && typeof draft === 'boolean');
                result = request(
                    'POST',
                    pulls,
                    azure ? { sourceRefName: head, targetRefName: base, title, description, isDraft: draft } : { head, base, title, body: description, draft },
                    key
                );
            } else {
                requireProof(c.action === 'ready');
                result = azure
                    ? request('PATCH', pulls + '/' + id(x), { isDraft: false }, key)
                    : installation.graphql(
                          'mutation Ready($id: ID!) { markPullRequestReadyForReview(input: {pullRequestId: $id}) { pullRequest { id isDraft } } }',
                          { id: installation.nodeId(x) },
                          key
                      );
            }
            return verifyResponse(c, result);
        },
        retarget(x, base, key) {
            requireProof(nonempty(base));
            return request('PATCH', pulls + '/' + id(x), azure ? { targetRefName: base } : { base }, key);
        },
        publish(x, payload, report) {
            const suffix = azure ? pulls + '/' + id(x) + '/statuses' : '/check-runs';
            return request('POST', suffix, payload, installation.publicationKey(report));
        },
        read(c) {
            const x = c.candidate;
            const suffix = azure ? pulls + '/' + id(x) + '/statuses' : '/commits/' + encodeURIComponent(x.group || x.head) + '/check-runs';
            return normalize(c, request('GET', suffix));
        }
    };
}
module.exports = { hosted };
