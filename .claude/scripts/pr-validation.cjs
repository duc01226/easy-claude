'use strict';

// Local host coordination only. Never sign results, execute commands from evidence or grant publication.
const { posix } = require('node:path');
const { captureReviewTarget } = require('../hooks/lib/review-receipt.cjs');
const { gates, digest, nonempty } = require('../hooks/lib/pr-validation/policy.cjs');

const runtime = ['business', 'ui'];
const reviews = [...gates.filter(id => id !== 'tests' && !runtime.includes(id)), 'impact', 'docs', 'spec', 'context'];
const waves = [reviews, runtime, ['tests', 'affected'], ['local']];
const optional = new Set(['business', 'ui', 'tests', 'affected', 'local']);

function candidate(base, repository = process.cwd(), committed = false) {
    const snap = captureReviewTarget({ repository, target: 'branch', descriptor: committed ? { base, committed: true } : { base, staged: true } });
    if (snap.status !== 'CHANGED') throw new Error(snap.errorCode || 'No staged branch change');
    const tip = snap.descriptor.baseCommit;
    return { scope: digest([base, tip, snap.fingerprint]), candidateTree: snap.candidateTree, mergeBase: snap.descriptor.mergeBase };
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

// Host adapters may provide their own agent dispatcher. Join even rejected readers before allowing repairs.
async function run(capture, dispatch, rows = []) {
    const results = [...rows];
    for (;;) {
        const snapshot = capture();
        const step = next(snapshot, results);
        if (!step.dispatch.length) return { ...step, results };
        const batch = await Promise.allSettled(
            step.dispatch.map(async id => {
                const result = await dispatch(id, snapshot.scope);
                if (result?.id !== id) throw new Error('Unexpected validation result');
                return result;
            })
        );
        const failed = batch.find(item => item.status === 'rejected');
        if (failed) throw failed.reason;
        results.push(...batch.map(item => item.value));
    }
}

async function main() {
    const [operation, base, ...extra] = process.argv.slice(2);
    if (!['plan', 'next', 'check'].includes(operation) || !base || extra.length) throw new Error('Expected plan|next|check <base-ref>');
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
    const step = next(snapshot, operation === 'plan' ? [] : JSON.parse(input));
    console.log(JSON.stringify(step));
    if (step.phase === 'blocked' || (operation === 'check' && step.phase !== 'complete')) process.exitCode = 2;
}
if (require.main === module)
    main().catch(error => {
        console.error(error instanceof SyntaxError ? 'Invalid validation JSON' : error.message);
        process.exitCode = 1;
    });
module.exports = { candidate, next, run };
