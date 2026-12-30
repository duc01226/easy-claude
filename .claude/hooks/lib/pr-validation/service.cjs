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
                ...(c.policy.contextRevision === 1 ? { contextRevision: 1, paths: c.candidate.paths } : {}),
                gates: recordsFor(c.policy),
                scope: c.scope,
                generation: c.generation,
                manifest: c.manifest
            };
        if (operation === 'record') {
            const { envelope } = request;
            const gate = envelope.body.gate;
            requireProof(recordsFor(c.policy).includes(gate));
            const observed = assess(c, gate, envelope);
            if (c.policy.contextRevision === 1 && gate === 'context' && envelope.body.status === 'PASS') requireProof(observed === 'PASS');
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
            if (['run', 'manage', 'assess'].includes(operation)) owner.launch({ producer: 'impact', scope: c.scope, manifest: c.manifest, key: c.scope });
            return { decision: 'PENDING', reason: 'Trace consumers and review manifest', scope: c.scope };
        }
        return coordinate(operation, {
            ...owner,
            store: c.store,
            snapshot: ['run', 'check', 'assess'].includes(operation) ? () => c : load,
            bind: (current, requestId) => current.store.append(current.generation, { type: 'bind', scope: current.scope, request: requestId })
        });
    } catch {
        return { decision: 'BLOCK', reason: 'Verify policy, current generation and signed evidence' };
    }
}
// Provider-only entry point. Events are wake-up signals. The operator supplies a
// complete authoritative inventory (one request for an event, all open for a sweep).
// Never expose this operation on the agent socket or forward event data to a worker.
function reconcile(installation, inventory) {
    const { authority, repository, provider, target } = installation;
    const requests = inventory?.requests;
    if (
        !nonempty(authority) ||
        !nonempty(repository) ||
        !nonempty(provider) ||
        !nonempty(target) ||
        inventory?.complete !== true ||
        !Array.isArray(requests) ||
        requests.length > 1024 ||
        !requests.every(nonempty) ||
        new Set(requests).size !== requests.length
    ) {
        return { complete: false, results: [] };
    }
    const results = requests.map(request => {
        try {
            const owner = installation.forRequest(request);
            const resolve = action => {
                const source = owner.resolve(action);
                const c = source.candidate;
                requireProof(
                    c.request === request &&
                        c.authority === authority &&
                        c.repository === repository &&
                        c.provider === provider &&
                        c.target === target &&
                        source.policy.contextRevision === 1
                );
                return source;
            };
            const result = handle({ ...owner, resolve }, { operation: 'assess', action: 'merge' });
            return { request, decision: result.decision, scope: result.scope, advisory: result.advisory === true };
        } catch {
            return { request, decision: 'BLOCK' };
        }
    });
    return { complete: results.every(row => nonempty(row.scope)), results };
}

module.exports = { service, admission, reconcile };
