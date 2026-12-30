'use strict';
// All inputs except signed envelopes come from the independent verifier, never the proposed tree.
const { createHash, verify } = require('node:crypto');
const { MAX_ROUNDS } = require('../../../scripts/lib/review-policy.cjs');
const gates = Object.freeze(['review', 'security', 'performance', 'tests', 'business', 'ui']);
// V1 keeps its original scope and producer roster. Impact is always supplied independently.
const waves = Object.freeze(
    [['review', 'security', 'performance', 'impact', 'docs', 'spec', 'context'], ['business', 'ui'], ['tests', 'affected'], ['local']].map(group =>
        Object.freeze(group)
    )
);
const recordGates = Object.freeze(waves.flat().filter(id => id !== 'impact'));
const recordsFor = policy => (policy.version === 2 ? recordGates : gates);
const actions = ['create', 'ready', 'merge', 'propose', 'update'];
const nonempty = x => typeof x === 'string' && x.trim().length > 0 && x.length <= 4096;
function requireProof(ok) {
    if (!ok) throw new Error('Invalid or unavailable validation proof');
}
function canonical(x) {
    if (Array.isArray(x)) return '[' + x.map(canonical).join(',') + ']';
    if (x && typeof x === 'object')
        return (
            '{' +
            Object.keys(x)
                .sort()
                .map(k => JSON.stringify(k) + ':' + canonical(x[k]))
                .join(',') +
            '}'
        );
    requireProof(x === null || typeof x === 'boolean' || typeof x === 'string' || Number.isFinite(x));
    return JSON.stringify(x);
}
const digest = x => createHash('sha256').update(canonical(x)).digest('hex');
const hashBytes = bytes => createHash('sha256').update(bytes).digest('hex');
function scopeOf(policy, candidate, manifest) {
    requireProof(
        [1, 2].includes(policy.version) &&
            (policy.contextRevision === undefined ||
                (policy.version === 2 &&
                    policy.contextRevision === 1 &&
                    Array.isArray(policy.exceptions) &&
                    !policy.exceptions.includes('context') &&
                    Array.isArray(policy.issuers) &&
                    policy.issuers.some(k => k.roles?.includes('context')))) &&
            (policy.version !== 2 ||
                (manifest.version === 2 && ['affected', 'local'].every(id => Array.isArray(manifest[id]) && manifest[id].every(nonempty)))) &&
            ['enforce', 'observe'].includes(policy.mode) &&
            nonempty(policy.repository) &&
            policy.repository === candidate.repository &&
            policy.authority === candidate.authority &&
            policy.target === candidate.target &&
            policy.provider === candidate.provider &&
            ['authority', 'sourceRepository', 'source', 'head', 'base', 'baseline', 'content', 'target', 'proposal', 'provider'].every(k =>
                nonempty(candidate[k])
            ) &&
            candidate.complete === true &&
            Array.isArray(candidate.paths) &&
            candidate.paths.length > 0 &&
            candidate.paths.every(nonempty) &&
            Number.isSafeInteger(policy.maxAge) &&
            policy.maxAge > 0 &&
            Number.isInteger(policy.limit ?? MAX_ROUNDS) &&
            (policy.limit ?? MAX_ROUNDS) > 0 &&
            (policy.limit ?? MAX_ROUNDS) <= MAX_ROUNDS &&
            Array.isArray(policy.exceptions) &&
            policy.exceptions.every(g => recordsFor(policy).includes(g)) &&
            Array.isArray(policy.issuers) &&
            policy.issuers.length > 0 &&
            policy.issuers.every(k => nonempty(k.id) && nonempty(k.key) && Array.isArray(k.roles) && k.roles.length > 0 && k.roles.every(nonempty))
    );
    return digest({ version: 1, candidate, policy, manifest });
}
function authenticate(ctx, envelope, role) {
    const { body, signature } = envelope;
    const keys = ctx.policy.issuers.filter(k => k.id === body.actor && Array.isArray(k.roles) && k.roles.includes(role));
    requireProof(
        keys.length === 1 &&
            nonempty(body.actor) &&
            nonempty(body.run) &&
            body.version === 1 &&
            body.scope === ctx.scope &&
            Number.isSafeInteger(body.at) &&
            body.at <= ctx.now &&
            ctx.now - body.at < ctx.policy.maxAge &&
            verify(null, Buffer.from(canonical(body)), keys[0].key, Buffer.from(signature, 'base64')) &&
            ctx.active(body.actor, role, body.run) === true
    );
    return body;
}
function challenge(ctx, row) {
    return { scope: ctx.scope, gate: row.gate, outcome: row.observed, evidence: row.evidence, findings: row.findings };
}
const canRequestException = observed => ['MISSING', 'FAILED', 'UNVERIFIED'].includes(observed);
function disposition(ctx, row, approval) {
    if (['PASS', 'NOT_APPLICABLE'].includes(row.observed)) return 'SATISFIED';
    if (!approval || !canRequestException(row.observed)) return 'DUE';
    const a = authenticate(ctx, approval, 'approver');
    requireProof(
        a.gate === row.gate &&
            nonempty(a.reason) &&
            nonempty(a.risk) &&
            Number.isSafeInteger(a.expires) &&
            a.expires > ctx.now &&
            a.kind === (row.observed === 'FAILED' ? 'accept-risk' : 'waive') &&
            a.subject === digest(challenge(ctx, row)) &&
            Array.isArray(a.actions) &&
            a.actions.length > 0 &&
            a.actions.every(x => actions.includes(x))
    );
    if (!ctx.policy.exceptions.includes(row.gate) || !a.actions.includes(ctx.action)) return 'DUE';
    row.receipt = digest(a);
    return 'BYPASSED';
}
function evaluate(ctx) {
    const { candidate, policy, manifest, action, records, approvals } = ctx;
    requireProof(
        actions.includes(action) &&
            Number.isSafeInteger(ctx.now) &&
            Number.isSafeInteger(ctx.generation) &&
            ctx.generation >= 0 &&
            ctx.scope === scopeOf(policy, candidate, manifest) &&
            manifest.complete === true
    );
    const impact = authenticate(ctx, ctx.impact, 'impact');
    requireProof(impact.gate === 'impact' && impact.reviewed === true && nonempty(impact.reason));
    if (policy.contextRevision === 1) requireProof(Array.isArray(impact.contextTasks));
    const { assess } = require('./evidence.cjs');
    const results = (policy.version === 2 ? waves.flat() : gates).map(gate => {
        if (gate === 'impact') return { gate, observed: 'PASS', disposition: 'SATISFIED', evidence: digest(impact), findings: [], next: 'none' };
        const record = records[gate];
        // An expired journal entry is never proof, even for a now optional lane.
        // Keep it due in the normal scheduler so refresh cannot jump barriers.
        const stale = policy.version === 2 && record && ctx.now - record.body.at >= policy.maxAge;
        const observed = stale ? 'STALE' : assess(ctx, gate, record);
        const row = {
            gate,
            observed,
            evidence: record ? digest(record) : digest({ gate, scope: ctx.scope }),
            findings: (record?.body.findings ?? []).map(digest)
        };
        row.disposition = disposition(ctx, row, approvals[gate]);
        row.next = row.disposition !== 'DUE' ? 'none' : observed === 'FAILED' ? 'repair' : observed === 'RUNNING' ? 'wait' : 'run';
        return row;
    });
    const due = results.filter(r => r.disposition === 'DUE');
    const decision = ctx.native !== true || due.some(r => r.observed === 'FAILED') ? 'BLOCK' : due.length ? 'PENDING' : 'ALLOW';
    return {
        version: policy.version,
        scope: ctx.scope,
        impact: digest(impact),
        generation: ctx.generation,
        action,
        decision,
        results,
        independent: ctx.native === true
    };
}
module.exports = {
    MAX_ROUNDS,
    gates,
    waves,
    recordGates,
    recordsFor,
    actions,
    nonempty,
    requireProof,
    canonical,
    digest,
    hashBytes,
    scopeOf,
    authenticate,
    challenge,
    canRequestException,
    evaluate
};
