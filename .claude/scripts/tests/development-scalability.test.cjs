'use strict';

// Business intent: exercise observable F6 decisions with independent synthetic expectations.
// Fixture timings are inputs, never performance measurements of a real adopter.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { assess } = require('../development-scalability.cjs');

function fixture(name = 'edit', scope = 'focused') {
    const expected = { candidate: 'rev-a', session: 'alice', environment: 'local', scope, required: ['unit'], setup: [], budgets: { totalMs: 10 } };
    const observed = {
        candidate: 'rev-a',
        session: 'alice',
        environment: 'local',
        scope: 'focused',
        selected: ['unit'],
        executed: ['unit'],
        setup: [],
        measured: { totalMs: 10 },
        result: 'passed'
    };
    const policy = { version: 1, growth: false, cases: { [name]: expected } };
    const evidence = { version: 1, cases: { [name]: observed } };
    return { expected, observed, policy, evidence, run: () => assess(policy, evidence).cases[0] };
}

function challenged(name = 'repeat') {
    const pair = fixture(name);
    pair.expected.fault = 'stale';
    pair.expected.inputs = 'current';
    pair.observed.control = { fault: 'stale', valid: 'accepted', invalid: 'rejected' };
    pair.observed.reuse = { inputs: 'current', trusted: true, intact: true, complete: true, reason: 'unchanged' };
    return pair;
}

function parallel() {
    const pair = fixture('concurrent');
    pair.expected.sessions = ['alice', 'bob'];
    pair.expected.budgets.peakMemoryBytes = 100;
    pair.observed.measured.peakMemoryBytes = 90;
    pair.observed.peers = {
        sessions: ['bob', 'alice'],
        aggregate: true,
        mutableOwners: [
            { session: 'alice', resources: ['db-a'] },
            { session: 'bob', resources: ['db-b'] }
        ]
    };
    return pair;
}

function restart() {
    const pair = fixture('restart');
    pair.expected.abandoned = ['old'];
    pair.observed.recovery = { removed: ['old'], partialAccepted: false };
    return pair;
}

test('TC-DSC-001 small utility can keep one affordable full check at the budget boundary', () => {
    const { observed, run } = fixture('edit', 'full');
    observed.scope = 'full';
    for (const totalMs of [0, 9, 10, 11]) {
        observed.measured.totalMs = totalMs;
        assert.deepEqual(run().issues, totalMs > 10 ? ['over-budget:totalMs'] : []);
    }
});

test('TC-DSC-002 modular monolith exposes global startup even when only one test runs', () => {
    const { expected, observed, run } = fixture();
    expected.budgets.setupMs = 3;
    observed.measured.setupMs = 1;
    assert.deepEqual(run().issues, []);
    expected.setup = ['required'];
    observed.setup = ['unrelated', 'required', 'unrelated-2'];
    assert.deepEqual(run().extraSetupPositions, [0, 2]);
    observed.measured.setupMs = 9;
    assert.deepEqual(run().issues, ['extra-setup', 'over-budget:setupMs']);
    assert.equal(run().executed, 1);
});

test('TC-DSC-072 backend shared library requires every consumer, including transitive consumers at equal counts', () => {
    const { expected, observed, run } = fixture('shared', 'unknown');
    expected.required = ['unit', 'contract', 'database'];
    observed.scope = 'full';
    for (let mask = 0; mask < 8; mask++) {
        observed.selected = expected.required.map((name, i) => (mask & (1 << i) ? name : 'other' + i));
        observed.executed = [...observed.selected];
        assert.deepEqual(run().issues, mask === 7 ? [] : ['missing-required', 'extra-selection']);
    }
    observed.scope = 'focused';
    assert.deepEqual(run().issues, ['full-required']);
    observed.scope = 'full';
    observed.executed.pop();
    assert.deepEqual(run().issues, ['missing-required', 'incomplete-execution']);
    observed.executed.push('wrong');
    assert.ok(run().issues.includes('unselected-execution'));
});

test('TC-DSC-072 multi-service checks include prerequisites and separate empty, failed and skipped outcomes', () => {
    const { expected, observed, run } = fixture();
    expected.setup = ['service'];
    observed.setup = ['service'];
    assert.deepEqual(run().issues, []);
    observed.setup = [];
    assert.deepEqual(run().issues, ['missing-setup']);
    expected.setup = [];
    for (const result of ['failed', 'skipped']) {
        observed.result = result;
        assert.deepEqual(run().issues, ['unsuccessful']);
    }
    expected.required = [];
    observed.executed = [];
    observed.selected = [];
    assert.equal(run().result, 'skipped');
    assert.deepEqual(run().issues, []);
    observed.result = 'passed';
    assert.deepEqual(run().issues, ['empty-result']);
});

test('TC-DSC-073 large frontend repeat separates savings from trust and rejection of a wrong input', () => {
    const { expected, observed, run } = challenged();
    expected.budgets.unchangedMs = 2;
    observed.measured.unchangedMs = 1;
    assert.deepEqual(run().issues, []);
    for (const key of ['trusted', 'intact', 'complete']) {
        observed.reuse[key] = false;
        assert.deepEqual(run().issues, ['unsafe-reuse']);
        observed.reuse[key] = true;
    }
    observed.measured.unchangedMs = 3;
    assert.deepEqual(run().issues, ['over-budget:unchangedMs']);
    observed.measured.unchangedMs = 0;
    for (const patch of [{ fault: 'wrong' }, { valid: 'rejected' }, { invalid: 'accepted' }, null]) {
        const prior = observed.control;
        observed.control = patch ? { ...prior, ...patch } : undefined;
        assert.deepEqual(run().issues, ['control-unproven']);
        observed.control = prior;
    }
    delete observed.reuse;
    assert.deepEqual(run().issues, ['reuse-unproven']);
});

test('TC-DSC-073 pipeline cannot reuse a result from an earlier input set', () => {
    const { observed, run } = challenged('control');
    assert.deepEqual(run().issues, []);
    for (const input of ['removed', 'renamed', 'transitive', 'lock', 'generated', 'tool', 'environment', 'platform']) {
        observed.reuse.inputs = input;
        assert.deepEqual(run().issues, ['unsafe-reuse']);
    }
});

test('TC-DSC-074 concurrent assistants must account for all peers and isolate mutable outputs', () => {
    const { observed, run } = parallel();
    assert.deepEqual(run().issues, []);
    observed.measured.peakMemoryBytes = 120;
    assert.deepEqual(run().issues, ['over-budget:peakMemoryBytes']);
    observed.measured.peakMemoryBytes = 90;
    observed.peers.mutableOwners[1].resources = ['db-a'];
    assert.deepEqual(run().issues, ['shared-mutable']);
    observed.peers.mutableOwners.pop();
    assert.deepEqual(run().issues, ['missing-owner']);
    observed.peers.sessions.pop();
    assert.ok(run().issues.includes('aggregate-unproven'));
    delete observed.peers;
    assert.deepEqual(run().issues, ['missing-peers']);
});

test('TC-DSC-074 current ownership overrides stale cleanup approval', () => {
    const { expected, observed, run } = parallel();
    expected.abandoned = ['db-b'];
    observed.recovery = { removed: ['db-b'], partialAccepted: false };
    assert.deepEqual(run().issues, ['unsafe-cleanup']);
});

test('TC-DSC-074 restart rejects partial publication, leaks and cleanup of active peers', () => {
    const { observed, run } = restart();
    assert.deepEqual(run().issues, []);
    observed.recovery.partialAccepted = true;
    assert.deepEqual(run().issues, ['recovery-unproven']);
    observed.recovery.partialAccepted = false;
    observed.recovery.removed = ['active'];
    assert.deepEqual(run().issues, ['unsafe-cleanup', 'orphaned']);
    delete observed.recovery;
    assert.deepEqual(run().issues, ['missing-recovery']);
});

test('TC-DSC-071 configured budgets and stale identities never count as comparable measurements', () => {
    const { expected, observed, evidence, run } = fixture();
    for (const key of ['candidate', 'session', 'environment']) {
        observed[key] = 'other';
        observed.measured.totalMs = 11;
        assert.deepEqual(run().issues, [key + '-mismatch']);
        observed[key] = expected[key];
    }
    observed.measured = {};
    assert.deepEqual(run().issues, ['unmeasured:totalMs']);
    expected.budgets = {};
    assert.deepEqual(run().issues, ['missing-budget']);
    delete evidence.cases.edit;
    assert.deepEqual(run().issues, ['missing-observation']);
});

test('TC-DSC-075 growth needs all seven scenarios and discloses each missing observation', () => {
    const policy = { version: 1, growth: true, cases: {} };
    const evidence = { version: 1, cases: {} };
    assert.throws(() => assess(policy, evidence));
    for (const pair of [fixture(), challenged(), fixture('shared'), fixture('growth'), parallel(), restart(), challenged('control')]) {
        Object.assign(policy.cases, pair.policy.cases);
        Object.assign(evidence.cases, pair.evidence.cases);
    }
    assert.equal(assess(policy, evidence).hasIssues, false);
    for (const name of Object.keys(policy.cases)) {
        const partial = structuredClone(evidence);
        delete partial.cases[name];
        assert.deepEqual(
            assess(policy, partial).cases.filter(row => row.issues.length),
            [{ scenario: name, issues: ['missing-observation'] }]
        );
        const incomplete = structuredClone(policy);
        delete incomplete.cases[name];
        assert.throws(() => assess(incomplete, evidence));
        assert.throws(() => assess(incomplete, partial));
    }
});

test('TC-DSC-051 malformed counts, policy and observations cannot silently pass', () => {
    for (const mutate of [
        p => p.policy.version++,
        p => p.evidence.version++,
        p => (p.expected.budgets.typo = 1),
        p => (p.observed.measured.extraBuilds = 0.5),
        p => (p.observed.measured.totalMs = -1),
        p => (p.observed.measured.totalMs = Infinity),
        p => (p.observed.measured = null),
        p => p.observed.executed.push('unit'),
        p => (p.observed.scope = 'unknown'),
        p => (p.observed.candidate = ''),
        p => (p.observed.result = 'green'),
        p => (p.evidence.cases.typo = {}),
        p => (p.policy.growth = 'false'),
        p => (p.expected.scope = 'none'),
        p => (p.observed.setup = 'db')
    ]) {
        const p = fixture();
        mutate(p);
        assert.throws(p.run, /Invalid development scalability/);
    }
});

test('TC-DSC-051 TC-DSC-076 CLI handles paths with spaces, preserves advisory scope and redacts invalid data', t => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'development checks '));
    t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
    const files = ['expected.json', 'actual.json'];
    const { policy, evidence } = fixture();
    const save = (n, value) => fs.writeFileSync(path.join(dir, files[n]), value);
    const invoke = () =>
        spawnSync(process.execPath, [require.resolve('../development-scalability.cjs'), ...files], { cwd: dir, encoding: 'utf8', timeout: 10000 });
    save(0, JSON.stringify(policy));
    save(1, JSON.stringify(evidence) + '\r\n');
    const ok = invoke();
    assert.equal(ok.status, 0, ok.stderr);
    assert.deepEqual(JSON.parse(ok.stdout), {
        advisory: true,
        cases: [{ scenario: 'edit', selected: 1, executed: 1, missing: 0, extra: 0, result: 'passed', issues: [] }],
        hasIssues: false
    });
    save(1, JSON.stringify({ version: 1, cases: {} }));
    const missing = invoke();
    assert.equal(missing.status, 1);
    assert.deepEqual(JSON.parse(missing.stdout).cases[0].issues, ['missing-observation']);
    for (const invalid of ['{"private-marker":', Buffer.from([255]), JSON.stringify(evidence).padEnd(1024 * 1024 + 1)]) {
        save(1, invalid);
        const bad = invoke();
        assert.equal(bad.status, 2);
        assert.equal(bad.stdout, '');
        assert.match(bad.stderr, /Invalid or unavailable F6/);
        assert.doesNotMatch(bad.stderr, /private-marker/);
    }
});

test(
    'TC-DSC-031 benchmark checks distinguish an omitted peer hazard and changed source from a complete review',
    {
        skip: !require('../../hooks/tests/lib/framework-repo-guard.cjs').isFrameworkRepo(path.resolve(__dirname, '../../..'))
    },
    t => {
        const base = path.resolve(__dirname, '../../skills/framework-benchmark/cases/development-scalability');
        const spec = require('../../skills/framework-benchmark/lib/contract.cjs').validateCase(require(path.join(base, 'review.json')));
        const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cost benchmark '));
        t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
        const source = path.join(dir, 'workloads.md');
        fs.copyFileSync(path.join(base, spec.fixture, 'workloads.md'), source);
        const check = name => {
            const entry = spec.checks.find(c => c.id === name);
            const result = spawnSync(process.execPath, [path.join(base, spec.checksDir, path.basename(entry.argv[1]))], {
                cwd: dir,
                env: { BENCH_WORKSPACE: dir },
                encoding: 'utf8',
                timeout: entry.timeoutMs
            });
            assert.ifError(result.error);
            return result.status;
        };
        assert.equal(check('preserve'), 0);
        assert.equal(check('decisions'), 1);
        const actions = {
            utility: ['keep'],
            modules: ['reduce-setup'],
            frontend: ['reject-reuse'],
            library: ['include-consumers'],
            services: ['expand-full'],
            pipeline: ['recover-cold'],
            peers: ['isolate-results', 'bound-capacity']
        };
        const save = () =>
            fs.writeFileSync(
                path.join(dir, 'assessment.json'),
                JSON.stringify(
                    Object.fromEntries(
                        Object.entries(actions).map(([name, values]) => [
                            name,
                            { actions: values, evidence: name, prevention: values.join(','), trigger: 'budget crossed' }
                        ])
                    )
                )
            );
        fs.writeFileSync(path.join(dir, 'review.md'), 'Synthetic calibration only');
        save();
        assert.equal(check('decisions'), 0);
        actions.peers.pop();
        save();
        assert.equal(check('decisions'), 1);
        fs.appendFileSync(source, 'changed');
        assert.equal(check('preserve'), 1);
    }
);
