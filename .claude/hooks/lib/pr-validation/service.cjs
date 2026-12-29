'use strict';
const { requireProof, nonempty, digest, scopeOf, evaluate, challenge, canRequestException, recordsFor } = require('./policy.cjs');
const { manifestFor, assess } = require('./evidence.cjs');
const { journal, MAX_GENERATIONS } = require('./journal.cjs');
const { coordinate } = require('./host.cjs');

// Only the trusted service constructs adapters. No endpoint, policy, module or storage path from the caller.
function service(owner, request) {
    if (!['plan', 'run', 'check', 'record', 'request-bypass', 'manage', 'poll', 'discover', 'retarget'].includes(request?.operation))
        return { decision: 'BLOCK' };
    return handle(owner, request);
}
// This entry point belongs exclusively to the independently authorized provider.
function admission(owner, request) {
    if (!['publish', 'admit'].includes(request?.operation)) return { decision: 'BLOCK' };
    return handle(owner, request);
}
function handle(owner, request) {
    try {
        const { operation, action } = request;
        if (operation === 'discover') return { decision: 'RECORDED', binding: owner.discover() };
        if (operation === 'retarget')
            return owner.exclusive(() => {
                const current = owner.resolve('retarget');
                requireProof(journal(owner.root, current.candidate).read().generation < MAX_GENERATIONS);
                requireProof(
                    current.policy.mode === 'enforce' &&
                        current.action === 'retarget' &&
                        nonempty(current.candidate.request) &&
                        nonempty(current.newTarget) &&
                        owner.authorized(current) === true
                );
                requireProof(owner.retarget(current.candidate, current.newTarget, digest([current.candidate, current.newTarget])) === true);
                return { decision: 'PENDING', reason: 'Reassess the new target' };
            });
        const load = () => {
            const source = owner.resolve(action);
            const { policy, candidate, epoch } = source;
            requireProof(source.action === action && nonempty(epoch));
            const manifest = manifestFor(policy, candidate, source.manual, source.suggestions);
            const scope = scopeOf(policy, candidate, manifest);
            const store = journal(owner.root, candidate);
            let state = store.read();
            if (state.request) requireProof(state.request === candidate.request);
            if (state.scope !== scope || state.epoch !== epoch) {
                state = store.append(state.generation, { type: 'assess', scope, epoch });
                requireProof(state.scope === scope && state.epoch === epoch);
            }
            requireProof(state.generation < MAX_GENERATIONS);
            return { ...source, ...state, scope, manifest, store, impact: owner.impact(scope, manifest) };
        };
        const c = load();
        if (operation === 'manage') requireProof(c.policy.mode === 'enforce' && ['create', 'ready', 'propose'].includes(action));
        if (operation === 'plan')
            return {
                decision: 'PENDING',
                version: c.policy.version,
                gates: recordsFor(c.policy),
                scope: c.scope,
                generation: c.generation,
                manifest: c.manifest
            };
        if (operation === 'record') {
            const { envelope } = request;
            const gate = envelope.body.gate;
            requireProof(recordsFor(c.policy).includes(gate));
            assess(c, gate, envelope);
            const state = c.store.append(envelope.body.generation, { scope: c.scope, type: 'record', envelope });
            return { decision: 'RECORDED', generation: state.generation };
        }
        if (operation === 'request-bypass') {
            const row = evaluate({ ...c, approvals: {} }).results.find(r => r.gate === request.gate);
            requireProof(row?.disposition === 'DUE' && canRequestException(row.observed) && c.policy.exceptions.includes(row.gate));
            const subject = challenge(c, row);
            const envelope = owner.approve({ subject, action, generation: c.generation });
            const approved = evaluate({ ...c, approvals: { [row.gate]: envelope } });
            requireProof(approved.results.find(r => r.gate === row.gate).disposition === 'BYPASSED');
            c.store.append(c.generation, { type: 'approve', scope: c.scope, envelope });
            return { decision: 'RECORDED' };
        }
        if (operation === 'run' && c.impact && c.policy.version === 1) {
            const stale = Object.entries(c.records).filter(([, r]) => c.now - r.body.at >= c.policy.maxAge);
            if (stale.length) {
                for (const [gate, r] of stale) owner.launch({ producer: 'refresh', gate, scope: c.scope, key: digest(r) });
                return { decision: 'PENDING', reason: 'Refresh stale records' };
            }
        }
        if (!c.impact || !c.manifest.complete) {
            if (['run', 'manage'].includes(operation)) owner.launch({ producer: 'impact', scope: c.scope, manifest: c.manifest, key: c.scope });
            return { decision: 'PENDING', reason: 'Trace consumers and review manifest', scope: c.scope };
        }
        return coordinate(operation, {
            ...owner,
            store: c.store,
            snapshot: ['run', 'check'].includes(operation) ? () => c : load,
            bind: (current, requestId) => current.store.append(current.generation, { type: 'bind', scope: current.scope, request: requestId })
        });
    } catch {
        return { decision: 'BLOCK', reason: 'Verify policy, current generation and signed evidence' };
    }
}
module.exports = { service, admission };
