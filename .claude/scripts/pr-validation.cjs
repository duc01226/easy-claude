'use strict';

// Local host coordination only. Never sign results, execute commands from evidence or grant publication.
const { posix } = require('node:path');
const { captureReviewTarget } = require('../hooks/lib/review-receipt.cjs');
const { contextVerified } = require('../hooks/lib/pr-validation/context.cjs');
const { waves, digest, nonempty } = require('../hooks/lib/pr-validation/policy.cjs');

const [reviews] = waves;
const optional = new Set(['business', 'ui', 'tests', 'affected', 'local']);

function candidate(base, repository = process.cwd(), committed = false) {
    const snap = captureReviewTarget({
        repository,
        target: 'branch',
        includePaths: true,
        descriptor: committed ? { base, committed: true } : { base, staged: true }
    });
    if (snap.status !== 'CHANGED') throw new Error(snap.errorCode || 'No staged branch change');
    const tip = snap.descriptor.baseCommit;
    return {
        scope: digest([base, tip, snap.fingerprint]),
        candidateTree: snap.candidateTree,
        mergeBase: snap.descriptor.mergeBase,
        paths: snap.paths,
        contextRevision: 1
    };
}

function validate(row, scope, ids) {
    if (row?.scope !== scope || !ids.includes(row.id) || !nonempty(row.evidence)) throw new Error('Stale, duplicate, out-of-order or incomplete result');
    if (['FAIL', 'BLOCKED'].includes(row.status)) return;
    if (row.status === 'N/A' && optional.has(row.id) && nonempty(row.reason)) return;
    if (row.status === 'BYPASSED' && nonempty(row.reason) && nonempty(row.authorization)) return;
    if (row.id === 'impact' && typeof row.uiRequired !== 'boolean') throw new Error('Classify UI impact');
    if (row.id === 'spec' && typeof row.executable !== 'boolean') throw new Error('Classify executable impact');
    if (row.status !== 'PASS') throw new Error('Unresolved ' + row.id);
    if (['tests', 'affected', 'local'].includes(row.id) && !(Number.isSafeInteger(row.count) && row.count > 0)) throw new Error('Empty execution');
    if (row.id === 'business' && (!nonempty(row.expected) || row.expected !== row.actual)) throw new Error('Business outcome mismatch');
    if (row.id === 'ui' && ![row.journey, row.screenshots, row.logs].every(nonempty)) throw new Error('Missing journey inspection');
    if (['docs', 'spec', 'context'].includes(row.id) && !['updated', 'verified', 'unaffected'].includes(row.change))
        throw new Error('Missing documentation decision');
}

// Propose parallel repairs only for independent, explicitly owned resources.
// Aliases, shared generators and unknown dependencies require coordinator review.
function repairGroups(rows) {
    const groups = [];
    const last = new Map();
    for (const row of rows.filter(r => r.status === 'FAIL')) {
        const keys = row.writes;
        if (!Array.isArray(keys) || !keys.length || keys.length > 256 || !keys.every(nonempty)) return rows.filter(r => r.status === 'FAIL').map(r => [r.id]);
        const names = keys.map(k => posix.normalize(k.trim().replaceAll('\\', '/')).normalize().toLowerCase());
        const index = Math.max(...names.map(k => last.get(k) ?? -1)) + 1;
        for (const key of names) last.set(key, index);
        (groups[index] ??= []).push(row.id);
    }
    return groups;
}

// The caller supplies one append-only list in wave order. No shared state for parallel workers to overwrite.
function next(snapshot, rows) {
    if (!nonempty(snapshot.scope) || !Array.isArray(rows)) throw new Error('Expected scoped evidence');
    if (snapshot.contextRevision !== undefined && snapshot.contextRevision !== 1) throw new Error('Unsupported context revision');
    let cursor = 0;
    const exceptions = [];
    for (const wave of waves) {
        const pending = [...wave],
            failures = [];
        while (cursor < rows.length && pending.length) {
            const row = rows[cursor++];
            validate(row, snapshot.scope, pending);
            pending.splice(pending.indexOf(row.id), 1);
            if (['FAIL', 'BLOCKED'].includes(row.status)) failures.push(row.id);
            if (row.status === 'BYPASSED') exceptions.push(row.id);
        }
        if (wave === reviews && !pending.length && !failures.length) {
            const spec = rows.find(row => row.id === 'spec');
            const impact = rows.find(row => row.id === 'impact');
            const context = rows.find(row => row.id === 'context');
            if (
                snapshot.contextRevision === 1 &&
                (impact.status !== 'PASS' || context.status !== 'PASS' || !contextVerified(snapshot.paths, snapshot.scope, impact, context))
            ) {
                throw new Error('Context requires current impact tasks, complete paths and verified guidance');
            }
            if ((impact.status !== 'PASS' || impact.uiRequired) && rows.some(row => row?.id === 'ui' && row.status === 'N/A'))
                throw new Error('UI evidence required');
            const executable = spec.status !== 'PASS' || spec.executable !== false;
            if (executable && rows.some(row => ['business', 'tests'].includes(row?.id) && row.status === 'N/A'))
                throw new Error('Executable work needs targeted and business evidence');
        }
        if (pending.length) return { ...snapshot, phase: wave.length > 1 ? 'parallel' : 'sequential', dispatch: pending, failures, exceptions };
        if (failures.length) {
            if (cursor !== rows.length) throw new Error('Execution continued after failure');
            return { ...snapshot, phase: 'blocked', dispatch: [], failures, exceptions, repairs: repairGroups(rows) };
        }
    }
    if (cursor !== rows.length) throw new Error('Unexpected extra result');
    return { ...snapshot, phase: 'complete', dispatch: [], exceptions };
}

// Timing covers host calls, not time spent on a worker inside a remote queue.
// A local report is diagnostic. Only the independent verifier can attest evidence.
function execution(rows) {
    let barrier = 0;
    return waves.map(wave => {
        const group = rows.filter(row => wave.includes(row.id));
        const serialized = [];
        let peak = 0;
        for (const row of group) {
            const { started, finished } = row;
            if (
                !Number.isFinite(started) ||
                !Number.isFinite(finished) ||
                started <= 0 ||
                started < barrier ||
                finished <= started ||
                finished > Date.now() + 1
            )
                throw new Error('Missing timing or overlapping validation phases');
            const active = group.filter(other => other.started <= started && other.finished > started).length;
            peak = Math.max(peak, active);
            if (group.some(other => other !== row && other.finished <= started && other.started < started)) {
                if (!nonempty(row.serialReason)) throw new Error('Explain serialized validation: ' + row.id);
                serialized.push(row.id);
            }
        }
        barrier = Math.max(...group.map(row => row.finished));
        return { ids: wave, peak, serialized };
    });
}

// A separate, exact acknowledgement is required for each exception. Never infer permission from row text.
function check(snapshot, rows, bypass = []) {
    const step = next(snapshot, rows);
    if (step.phase !== 'complete') return step;
    if (!Array.isArray(bypass) || bypass.length !== step.exceptions.length || step.exceptions.some(id => !bypass.includes(id)))
        throw new Error('Explicit bypass list must match exceptions');
    return { ...step, execution: execution(rows), authority: 'local' };
}

const { performance } = require('node:perf_hooks');
const now = () => performance.timeOrigin + performance.now();
// One project may supply a handler per id or one host dispatcher. Do not load executable adapters from evidence.
async function run(capture, dispatch, rows = [], options = {}) {
    const results = [...rows];
    const { concurrency = waves[0].length, serialReason, bypass = [] } = options;
    if (!Number.isSafeInteger(concurrency) || concurrency < 1) throw new Error('Invalid concurrency');
    for (;;) {
        const snapshot = capture();
        const step = next(snapshot, results);
        if (step.exceptions.some(id => !Array.isArray(bypass) || !bypass.includes(id))) throw new Error('Unacknowledged validation exception');
        if (!step.dispatch.length) return { ...check(snapshot, results, bypass), results };
        const limit = step.dispatch.includes('tests') || step.dispatch.includes('affected') ? (options.testConcurrency ?? concurrency) : concurrency;
        if (!Number.isSafeInteger(limit) || limit < 1 || (limit < step.dispatch.length && !nonempty(serialReason)))
            throw new Error('Explain the runner limit before dispatch');
        const batch = await Promise.allSettled(
            step.dispatch.slice(0, limit).map(async id => {
                const handler = typeof dispatch === 'function' ? dispatch : dispatch[id];
                if (typeof handler !== 'function') throw new Error('Missing validation handler: ' + id);
                const started = now();
                const result = await handler(id, snapshot.scope);
                const finished = now();
                if (result?.id !== id) throw new Error('Unexpected validation result');
                return { ...result, started, finished, serialReason: serialReason ?? result.serialReason };
            })
        );
        const failed = batch.find(item => item.status === 'rejected');
        if (failed) throw failed.reason;
        results.push(...batch.map(item => item.value));
    }
}

async function main() {
    const [operation, base, ...flags] = process.argv.slice(2);
    if (!['plan', 'next', 'check'].includes(operation) || !base || flags.some(flag => operation !== 'check' || !/^--bypass=[a-z]+$/.test(flag)))
        throw new Error('Expected plan|next|check <base-ref>');
    let input = '';
    if (operation !== 'plan') {
        process.stdin.setEncoding('utf8');
        for await (const chunk of process.stdin) {
            input += chunk;
            if (input.length > 262144) throw new Error('Oversized validation report');
        }
    }
    const snapshot = candidate(base);
    if (operation === 'check' && candidate(base, process.cwd(), true).scope !== snapshot.scope) throw new Error('Staged and committed candidates differ');
    const rows = operation === 'plan' ? [] : JSON.parse(input);
    const step =
        operation === 'check'
            ? check(
                  snapshot,
                  rows,
                  flags.map(flag => flag.slice(9))
              )
            : next(snapshot, rows);
    console.log(JSON.stringify({ ...step, observedAt: now() }));
    if (step.phase === 'blocked' || (operation === 'check' && step.phase !== 'complete')) process.exitCode = 2;
}
if (require.main === module)
    main().catch(error => {
        console.error(error instanceof SyntaxError ? 'Invalid validation JSON' : error.message);
        process.exitCode = 1;
    });
module.exports = { candidate, next, run, check, waves };
