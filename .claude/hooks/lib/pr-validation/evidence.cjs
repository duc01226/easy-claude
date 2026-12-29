'use strict';
const { authenticate, requireProof, nonempty, digest, hashBytes } = require('./policy.cjs');
const { MAX_GENERATIONS } = require('./journal.cjs');
const coverage = Object.freeze({
    review: ['code', 'tests', 'fixes'],
    security: ['data', 'permissions', 'inputs', 'dependencies', 'privileges'],
    performance: ['workload', 'growth', 'latency', 'resources', 'concurrency']
});
const runtime = ['tests', 'business', 'ui'];
// Only the authority supplies manual mappings. An assistant can add coverage, never subtract it.
function manifestFor(policy, candidate, manual = {}, suggestions = []) {
    const sets = { tests: new Set(), business: new Set(), ui: new Set() };
    const unknown = [],
        classification = [];
    const add = rule => {
        for (const gate of runtime) {
            const list = rule[gate] ?? [];
            requireProof(Array.isArray(list) && list.every(nonempty));
            for (const id of list) sets[gate].add(id);
        }
    };
    requireProof(Array.isArray(policy.mappings) && policy.mappings.every(m => nonempty(m.prefix)));
    for (const path of candidate.paths) {
        const rules = policy.mappings.filter(r => path.startsWith(r.prefix));
        if (Object.hasOwn(manual, path)) rules.push(manual[path]);
        if (
            !rules.length ||
            rules.some(
                r =>
                    !nonempty(r.reason) ||
                    (r.docs !== true && (!r.tests?.length || (!r.business?.length && !nonempty(r.noBusiness)) || (!r.ui?.length && !nonempty(r.noUI))))
            )
        ) {
            unknown.push(path);
            continue;
        }
        for (const r of rules) add(r);
        classification.push({ path, reasons: rules.map(r => r.reason) });
    }
    for (const extra of suggestions) add(extra);
    return { version: 1, complete: !unknown.length, unknown, classification, ...Object.fromEntries(runtime.map(g => [g, [...sets[g]].sort()])) };
}
function inspect(ctx, record) {
    const { body, inspection } = record;
    if (!inspection) return 'UNVERIFIED';
    const report = authenticate(ctx, inspection, 'inspector');
    requireProof(report.gate === 'ui' && report.execution === digest(body) && Array.isArray(report.observations));
    if (report.observations.some(o => o.clean === false)) return 'FAILED';
    if (report.design !== true) return 'UNVERIFIED';
    const observations = new Map();
    for (const o of report.observations) {
        if (o.clean !== true) return 'FAILED';
        if (!nonempty(o.ref) || !nonempty(o.observation) || observations.has(o.ref)) return 'UNVERIFIED';
        observations.set(o.ref, o.hash);
    }
    const seen = new Set();
    for (const item of body.cases) {
        if (item.real !== true || !Array.isArray(item.errors) || !Array.isArray(item.artifacts)) return 'UNVERIFIED';
        if (item.errors.length) return 'FAILED';
        for (const kind of ['image', 'log']) {
            const files = item.artifacts.filter(a => a.kind === kind);
            if (!files.length) return 'UNVERIFIED';
            for (const a of files) {
                const bytes = ctx.artifact(a.ref);
                if (!bytes?.length || hashBytes(bytes) !== a.hash) return 'UNVERIFIED';
                const observation = observations.get(a.ref);
                if (!observation) return 'UNVERIFIED';
                if (observation !== a.hash || seen.has(a.ref)) return 'UNVERIFIED';
                seen.add(a.ref);
            }
        }
    }
    return seen.size && seen.size === observations.size ? 'PASS' : 'UNVERIFIED';
}
function assess(ctx, gate, record) {
    const expected = ctx.manifest[gate];
    if (!record) return expected?.length === 0 ? 'NOT_APPLICABLE' : 'MISSING';
    const b = authenticate(ctx, record, coverage[gate] ? gate : 'runner');
    requireProof(b.gate === gate && Array.isArray(b.findings) && b.findings.every(nonempty) && nonempty(b.summary));
    if (b.status === 'FAILED' || b.findings.length) return 'FAILED';
    // Known defects outrank any missing coverage, independent of case order.
    if (!coverage[gate] && Array.isArray(b.cases)) {
        for (const item of b.cases) {
            if (item.status === 'FAILED' || (gate === 'ui' && item.errors?.length)) return 'FAILED';
            if (gate === 'business' && item.expected !== undefined && item.actual !== undefined && digest(item.actual) !== digest(item.expected))
                return 'FAILED';
        }
    }
    const visual = gate === 'ui' && Array.isArray(b.cases) ? inspect(ctx, record) : null;
    if (visual === 'FAILED') return visual;
    if (['RUNNING', 'UNVERIFIED'].includes(b.status)) return b.status;
    requireProof(b.status === 'PASS');
    if (coverage[gate])
        return b.whole === true && b.closed === true && Array.isArray(b.checked) && coverage[gate].every(k => b.checked.includes(k)) ? 'PASS' : 'UNVERIFIED';
    if (!Array.isArray(b.cases) || !b.cases.length || b.count !== b.cases.length) return 'UNVERIFIED';
    const executed = new Set();
    for (const item of b.cases) {
        if (item.status !== 'PASS' || !Number.isSafeInteger(item.assertions) || item.assertions < 1 || !nonempty(item.id) || executed.has(item.id))
            return 'UNVERIFIED';
        if (gate === 'business') {
            if (item.expected === undefined || item.actual === undefined) return 'UNVERIFIED';
        }
        executed.add(item.id);
    }
    if (!expected.every(id => executed.has(id))) return 'UNVERIFIED';
    return visual ?? 'PASS';
}
const producers = {
    review: 'workflow-review-changes',
    security: 'security-audit',
    performance: 'performance-review',
    tests: 'test',
    business: 'integration-test',
    ui: 'workflow-e2e'
};
function dispatch(ctx, report, adapters) {
    const due = report.results.filter(r => r.disposition === 'DUE');
    const repairs = due.filter(r => r.next === 'repair');
    if (repairs.length) {
        const batch = digest({ scope: ctx.scope, failures: repairs.map(r => r.evidence) });
        const store = adapters.store;
        const before = store.read();
        requireProof(before.generation === ctx.generation && before.scope === ctx.scope);
        if (before.delivered.includes(batch)) return [];
        const pending = before.repairs.includes(batch);
        requireProof(before.generation + (pending ? 1 : 2) <= MAX_GENERATIONS);
        const reserved = pending ? before : store.append(ctx.generation, { type: 'repair', scope: ctx.scope, batch }, ctx.policy.limit);
        requireProof(adapters.repair({ batch, repairs }) === true);
        store.append(reserved.generation, { type: 'delivered', scope: ctx.scope, batch });
        return ['repair'];
    }
    const first = due.filter(r => coverage[r.gate]);
    const work = first.length ? first : due;
    return work
        .filter(r => r.next === 'run')
        .map(r => {
            const producer = producers[r.gate];
            adapters.launch({ producer, gate: r.gate, cases: ctx.manifest[r.gate] || [], scope: ctx.scope, key: digest([ctx.scope, r.gate, r.evidence]) });
            return producer;
        });
}
module.exports = { manifestFor, coverage, assess, dispatch };
