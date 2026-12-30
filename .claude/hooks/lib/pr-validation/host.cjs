'use strict';
const { execFileSync } = require('node:child_process');
const { digest, evaluate, nonempty, requireProof } = require('./policy.cjs');
const { dispatch } = require('./evidence.cjs');

const { changedPaths } = require('../review-receipt.cjs');

function gitCandidate(cwd, binding) {
    const git = (...args) => execFileSync('git', args, { cwd, encoding: 'utf8', timeout: 30000, maxBuffer: 16777216, stdio: ['ignore', 'pipe', 'pipe'] });
    const { remote, url, source, target } = binding;
    requireProof(nonempty(remote) && !remote.startsWith('-') && nonempty(url) && git('remote', 'get-url', '--all', remote).trim() === url);
    for (const ref of [source, target]) git('check-ref-format', ref);
    const resolve = ref => git('rev-parse', '--verify', '--end-of-options', ref + '^{commit}').trim();
    const head = resolve(source),
        base = resolve(target);
    const baseline = git('merge-base', '--all', head, base).trim();
    requireProof(nonempty(baseline) && !baseline.includes('\n') && git('rev-parse', '--is-shallow-repository').trim() === 'false');
    const content = git('rev-parse', head + '^{tree}').trim();
    const paths = changedPaths(args => git(...args), baseline, head);
    const { authority, repository, provider, proposal, sourceRepository } = binding;
    return { authority, repository, provider, proposal, sourceRepository, source, target, base, head, content, baseline, paths, complete: true };
}
function qualify(c, proof, exception = false) {
    const p = c.policy;
    return (
        !!proof &&
        nonempty(p.issuer) &&
        proof.issuer === p.issuer &&
        proof.repository === p.repository &&
        proof.target === p.target &&
        proof.provider === p.provider &&
        proof.authority === p.authority &&
        proof.action === c.action &&
        (p.contextRevision === undefined || proof.contextRevision === p.contextRevision) &&
        nonempty(proof.edition) &&
        nonempty(proof.route) &&
        ['required', 'exclusive', 'current', 'rejectMissing', 'failClosed', 'allWriters', 'ordinary'].every(k => proof[k] === true) &&
        (!exception || proof.exceptions === true) &&
        (p.provider !== 'azure' ||
            (proof.firstStatus === true &&
                proof.iterations === true &&
                (c.action === 'create' || (Number.isSafeInteger(c.candidate.iteration) && c.candidate.iteration > 0)))) &&
        (p.provider !== 'github' || (proof.appBound === true && (c.action !== 'merge' || !proof.queue || nonempty(c.candidate.group))))
    );
}
function hostAdapter(provider, transport) {
    requireProof(nonempty(provider));
    return {
        publish(c, report) {
            const key = digest(report),
                ok = report.decision === 'ALLOW';
            const payload =
                provider === 'github'
                    ? {
                          name: 'pr-validation',
                          head_sha: c.candidate.group || c.candidate.head,
                          status: 'completed',
                          conclusion: ok ? 'success' : 'failure',
                          external_id: key
                      }
                    : provider === 'azure'
                      ? {
                            context: { genre: 'validation', name: 'pr-validation' },
                            iterationId: c.candidate.iteration,
                            state: ok ? 'succeeded' : 'failed',
                            properties: { decision: key }
                        }
                      : { key, decision: report.decision };
            return transport.publish(c.candidate, payload, report);
        },
        matches(c, report, items) {
            if (!Array.isArray(items) || items.length !== 1) return false;
            const s = items[0],
                key = digest(report);
            if (s.repository !== c.policy.repository || s.request !== c.candidate.request || s.issuer !== c.policy.issuer || provider !== c.policy.provider)
                return false;
            if (provider === 'github')
                return (
                    s.name === 'pr-validation' &&
                    s.head_sha === (c.candidate.group || c.candidate.head) &&
                    s.status === 'completed' &&
                    s.conclusion === 'success' &&
                    s.external_id === key
                );
            if (provider === 'azure')
                return (
                    s.context?.genre === 'validation' &&
                    s.context.name === 'pr-validation' &&
                    s.iterationId === c.candidate.iteration &&
                    s.state === 'succeeded' &&
                    s.properties?.decision === key
                );
            return s.key === key && s.decision === 'ALLOW';
        }
    };
}
function coordinate(operation, adapters) {
    // The protected writer supplies an exclusive transaction. The agent cannot supply a lock or proof.
    const run = () => {
        const c = adapters.snapshot();
        if (c.policy.mode === 'off') return { decision: 'LEGACY' };
        const report = evaluate(c);
        if (operation === 'assess') {
            requireProof(c.policy.contextRevision === 1);
            return { ...report, advisory: c.policy.mode === 'observe', launched: dispatch(c, report, adapters, true) };
        }
        if (c.policy.mode === 'observe') {
            const launched =
                operation === 'run' && c.policy.version === 2 && !report.results.some(r => r.next === 'repair') ? dispatch(c, report, adapters) : [];
            return { ...report, advisory: true, launched };
        }
        const { action, candidate } = c;
        if (action === 'create') requireProof(!candidate.request);
        if (action === 'ready' || action === 'merge') requireProof(nonempty(candidate.request));
        const proof = adapters.capabilities(c);
        requireProof(
            qualify(
                c,
                proof,
                report.results.some(r => r.disposition === 'BYPASSED')
            )
        );
        const host = hostAdapter(c.policy.provider, adapters);
        if (operation === 'run' || (operation === 'manage' && report.decision !== 'ALLOW')) return { ...report, launched: dispatch(c, report, adapters) };
        if (operation === 'check') return report;
        const protectedAction = ['merge', 'update'].includes(action);
        requireProof(protectedAction === ['publish', 'poll', 'admit'].includes(operation));
        if (operation === 'publish') {
            requireProof(adapters.publishAllowed(c) === true);
            requireProof(host.publish(c, report) === true);
            if (report.decision === 'ALLOW') requireProof(host.matches(c, report, adapters.read(c)));
            return report;
        }
        if (report.decision !== 'ALLOW') return report;
        if (protectedAction) {
            const items = adapters.read(c);
            requireProof(host.matches(c, report, items));
        }
        const current = adapters.snapshot();
        requireProof(digest(evaluate(current)) === digest(report) && digest(adapters.capabilities(current)) === digest(proof));
        if (operation === 'poll') return report;
        requireProof(adapters.authorized(current) === true);
        if (operation === 'admit') {
            requireProof(adapters.write(current, report) === true);
        } else {
            requireProof(operation === 'manage' && ['create', 'ready', 'propose'].includes(action));
            const key = digest(report);
            let response = adapters.lookup(current, key);
            if (!response) {
                try {
                    response = adapters.mutate(current, key);
                } catch {
                    response = adapters.lookup(current, key);
                }
            }
            requireProof(response?.scope === c.scope && response.action === action);
            if (action === 'create') {
                requireProof(nonempty(response.request));
                adapters.bind(current, response.request);
            } else if (action === 'ready') requireProof(response.request === candidate.request);
        }
        return report;
    };
    try {
        if (['manage', 'admit', 'publish'].includes(operation)) return adapters.exclusive(run);
        requireProof(['run', 'check', 'poll', 'assess'].includes(operation));
        return run();
    } catch {
        return { decision: 'BLOCK', reason: 'Refresh validation authority, evidence and provider state' };
    }
}
function protectedUpdate(updates, adapter) {
    try {
        requireProof(Array.isArray(updates) && updates.length > 0);
        return adapter.exclusive(() => {
            const tx = digest(updates);
            for (const update of updates) {
                requireProof(nonempty(update.ref) && nonempty(update.old) && nonempty(update.new));
                const c = adapter.resolve(update, tx);
                requireProof(
                    c.action === 'update' &&
                        !c.candidate.request &&
                        c.candidate.transaction === tx &&
                        c.candidate.head === update.new &&
                        c.candidate.base === update.old &&
                        c.candidate.target === update.ref
                );
                const report = evaluate(c);
                requireProof(
                    c.policy.mode === 'enforce' &&
                        report.decision === 'ALLOW' &&
                        qualify(
                            c,
                            adapter.capabilities(c),
                            report.results.some(r => r.receipt)
                        ) &&
                        adapter.authorized(c) === true
                );
            }
            return adapter.writeAll(updates, tx) === true;
        });
    } catch {
        return false;
    }
}
module.exports = { gitCandidate, hostAdapter, qualify, coordinate, protectedUpdate };
