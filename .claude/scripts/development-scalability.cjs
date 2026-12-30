#!/usr/bin/env node
'use strict';

// Compare a frozen expectation with observations. Never run a command supplied by a report.
// This is diagnostic evidence for F6, not a test receipt or a release decision.
const fs = require('node:fs');
const { TextDecoder } = require('node:util');

const MAX_BYTES = 1024 * 1024;
const SCENARIOS = ['edit', 'repeat', 'shared', 'growth', 'concurrent', 'restart', 'control'];
const METRICS = new Set([
    'coldMs',
    'warmMs',
    'unchangedMs',
    'editMs',
    'feedbackMs',
    'successMs',
    'totalMs',
    'queueMs',
    'setupMs',
    'compileMs',
    'testMs',
    'cleanupMs',
    'criticalPathMs',
    'peakMemoryBytes',
    'cpuMs',
    'cpuPercent',
    'diskBytes',
    'extraBuilds',
    'cost'
]);

function requireValid(condition) {
    if (!condition) throw new Error('Invalid development scalability data');
}

function record(value, keys) {
    requireValid(value !== null && typeof value === 'object' && !Array.isArray(value));
    if (keys) requireValid(Object.keys(value).every(key => keys.includes(key)));
}

function id(value) {
    requireValid(typeof value === 'string' && /^[a-zA-Z0-9._:/-]{1,160}$/.test(value));
    return value;
}

function identities(values) {
    requireValid(Array.isArray(values));
    const result = new Set(values.map(id));
    requireValid(result.size === values.length);
    return result;
}

function metrics(values) {
    record(values);
    for (const [name, value] of Object.entries(values)) {
        requireValid(METRICS.has(name) && Number.isFinite(value) && value >= 0);
        if (name === 'extraBuilds') requireValid(Number.isSafeInteger(value));
    }
}

function differenceSize(left, right) {
    let count = 0;
    for (const item of left) if (!right.has(item)) count++;
    return count;
}

function assessRun(expected, observed, scenario) {
    record(expected, ['candidate', 'session', 'environment', 'scope', 'required', 'setup', 'budgets', 'fault', 'inputs', 'abandoned', 'sessions']);
    const required = identities(expected.required);
    const setup = identities(expected.setup);
    requireValid(['focused', 'full', 'unknown'].includes(expected.scope));
    requireValid(expected.scope === 'focused' || required.size > 0);
    metrics(expected.budgets);
    const keys = ['candidate', 'session', 'environment'];
    for (const key of keys) id(expected[key]);
    if (expected.inputs !== undefined) {
        id(expected.inputs);
        id(expected.fault);
    }
    const abandoned = identities(expected.abandoned === undefined ? [] : expected.abandoned);
    const sessions = identities(expected.sessions === undefined ? [] : expected.sessions);
    if (scenario === 'concurrent' || expected.sessions !== undefined) requireValid(sessions.size >= 2 && sessions.has(expected.session));
    if (scenario === 'restart') requireValid(expected.abandoned !== undefined);
    if (scenario === 'control' || expected.fault !== undefined) id(expected.fault);
    if (observed === undefined) return { scenario, issues: ['missing-observation'] };
    record(observed, [...keys, 'scope', 'selected', 'executed', 'setup', 'measured', 'result', 'reuse', 'control', 'peers', 'recovery']);
    requireValid(['focused', 'full'].includes(observed.scope));
    requireValid(['passed', 'failed', 'skipped'].includes(observed.result));
    const selected = identities(observed.selected);
    const executed = identities(observed.executed);
    const actualSetup = identities(observed.setup);
    metrics(observed.measured);
    const issues = [];
    for (const key of keys) if (id(observed[key]) !== expected[key]) issues.push(key + '-mismatch');
    const comparable = issues.length === 0;
    if (expected.scope !== 'focused' && observed.scope !== 'full') issues.push('full-required');
    const missing = differenceSize(required, executed);
    if (missing || differenceSize(required, selected)) issues.push('missing-required');
    const extra = differenceSize(selected, required);
    if (extra) issues.push('extra-selection');
    if (differenceSize(executed, selected)) issues.push('unselected-execution');
    if (differenceSize(selected, executed)) issues.push('incomplete-execution');
    if (!selected.size) {
        if (observed.result !== 'skipped' || observed.scope === 'full') issues.push('empty-result');
    } else if (observed.result !== 'passed') issues.push('unsuccessful');
    if (differenceSize(setup, actualSetup)) issues.push('missing-setup');
    const extraSetupPositions = [];
    for (const [position, item] of observed.setup.entries()) if (!setup.has(item)) extraSetupPositions.push(position);
    if (extraSetupPositions.length) issues.push('extra-setup');
    if (!Object.keys(expected.budgets).length) issues.push('missing-budget');
    for (const [name, limit] of Object.entries(expected.budgets)) {
        const actual = observed.measured[name];
        if (actual === undefined) issues.push('unmeasured:' + name);
        else if (comparable && actual > limit) issues.push('over-budget:' + name);
    }

    const { reuse, control, peers, recovery } = observed;
    if (expected.inputs !== undefined && reuse === undefined) issues.push('reuse-unproven');
    if (reuse !== undefined) {
        record(reuse, ['inputs', 'trusted', 'intact', 'complete', 'reason']);
        id(reuse.reason);
        if (id(reuse.inputs) !== expected.inputs || reuse.trusted !== true || reuse.intact !== true || reuse.complete !== true) issues.push('unsafe-reuse');
    }
    if (expected.fault !== undefined || reuse !== undefined || control !== undefined) {
        if (control !== undefined) record(control, ['fault', 'valid', 'invalid']);
        if (!expected.fault || control?.fault !== expected.fault || control.valid !== 'accepted' || control.invalid !== 'rejected')
            issues.push('control-unproven');
    }
    const active = sessions.size || peers !== undefined ? checkPeers(sessions, peers, issues) : new Set();
    if (expected.abandoned !== undefined || recovery !== undefined) checkRecovery(abandoned, active, recovery, issues);
    return {
        scenario,
        selected: selected.size,
        executed: executed.size,
        missing,
        extra,
        ...(extraSetupPositions.length ? { extraSetupPositions } : {}),
        result: observed.result,
        issues: [...new Set(issues)]
    };
}

function checkPeers(sessions, peers, issues) {
    const seen = new Set();
    if (!peers) issues.push('missing-peers');
    else {
        record(peers, ['sessions', 'mutableOwners', 'aggregate']);
        const reported = identities(peers.sessions);
        if (sessions.size < 2 || differenceSize(sessions, reported) || differenceSize(reported, sessions) || peers.aggregate !== true)
            issues.push('aggregate-unproven');
        requireValid(Array.isArray(peers.mutableOwners));

        for (const owner of peers.mutableOwners) {
            record(owner, ['session', 'resources']);
            requireValid(sessions.delete(id(owner.session)));
            const resources = identities(owner.resources);
            requireValid(resources.size > 0);
            for (const resource of resources) {
                if (seen.has(resource)) issues.push('shared-mutable');
                seen.add(resource);
            }
        }
        if (sessions.size) issues.push('missing-owner');
    }
    return seen;
}
function checkRecovery(abandoned, active, recovery, issues) {
    if (!recovery) issues.push('missing-recovery');
    else {
        record(recovery, ['removed', 'partialAccepted']);
        const removed = identities(recovery.removed);
        if (recovery.removed.some(resource => !abandoned.has(resource) || active.has(resource))) issues.push('unsafe-cleanup');
        if (differenceSize(abandoned, removed)) issues.push('orphaned');
        if (recovery.partialAccepted !== false) issues.push('recovery-unproven');
    }
}
function assess(policy, evidence) {
    record(policy, ['version', 'growth', 'cases']);
    record(evidence, ['version', 'cases']);
    requireValid(policy.version === 1 && evidence.version === 1 && typeof policy.growth === 'boolean');
    record(policy.cases, SCENARIOS);
    const names = Object.keys(policy.cases);
    requireValid(names.length > 0 && (!policy.growth || names.length === SCENARIOS.length));
    record(evidence.cases, names);
    const cases = names.map(name => assessRun(policy.cases[name], evidence.cases[name], name));
    return { advisory: true, cases, hasIssues: cases.some(row => row.issues.length > 0) };
}

function readInput(file) {
    const fd = fs.openSync(file, fs.constants.O_RDONLY | (fs.constants.O_NONBLOCK || 0));
    try {
        const stat = fs.fstatSync(fd);
        requireValid(stat.isFile() && stat.size <= MAX_BYTES);
        const bytes = Buffer.alloc(stat.size + 1);
        let offset = 0;
        while (offset < bytes.length) {
            const n = fs.readSync(fd, bytes, offset, bytes.length - offset, null);
            if (!n) break;
            offset += n;
        }
        requireValid(offset === stat.size);
        return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(0, offset)));
    } finally {
        fs.closeSync(fd);
    }
}

if (require.main === module) {
    try {
        requireValid(process.argv.length === 4);
        const report = assess(readInput(process.argv[2]), readInput(process.argv[3]));
        process.stdout.write(JSON.stringify(report, null, 2) + '\n');
        if (report.hasIssues) process.exitCode = 1;
    } catch {
        process.stderr.write('Invalid or unavailable F6 input. Supply policy.json and observations.json per .claude/docs/development-scalability.md.\n');
        process.exitCode = 2;
    }
}
module.exports = { assess };
