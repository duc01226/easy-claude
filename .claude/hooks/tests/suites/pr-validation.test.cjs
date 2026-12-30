'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');
const { spawnSync, execFileSync } = require('node:child_process');
const { gates, canonical, digest, hashBytes, scopeOf, challenge, evaluate } = require('../../lib/pr-validation/policy.cjs');
const { journal } = require('../../lib/pr-validation/journal.cjs');
const { manifestFor, coverage } = require('../../lib/pr-validation/evidence.cjs');
const { coordinate, gitCandidate, protectedUpdate } = require('../../lib/pr-validation/host.cjs');
const tests = [];
function test(n, title, fn) {
    tests.push({
        name: 'TC-PRV-' + String(n).padStart(3, '0') + ' ' + title,
        fn: () => {
            const root = fs.mkdtempSync(path.join(os.tmpdir(), 'pr-validation-'));
            try {
                return fn(root);
            } finally {
                fs.rmSync(root, { recursive: true, force: true });
            }
        }
    });
}
const pair = crypto.generateKeyPairSync('ed25519');
function sign(body) {
    return { body, signature: crypto.sign(null, Buffer.from(canonical(body)), pair.privateKey).toString('base64') };
}
const ids = { tests: ['round'], business: ['stored'], ui: ['correct/phone', 'reload/phone'] };
function fixture(paths = ['screen/form'], provider = 'opaque') {
    const policy = {
        version: 1,
        mode: 'enforce',
        authority: 'team',
        repository: 'repo',
        provider,
        target: 'trunk',
        maxAge: 500,
        exceptions: ['ui', 'tests'],
        issuers: ['review', 'security', 'performance', 'runner', 'inspector', 'approver', 'impact'].map(id => ({
            id,
            roles: [id],
            key: pair.publicKey.export({ type: 'spki', format: 'pem' })
        })),
        mappings: [
            { prefix: 'docs/', docs: true, reason: 'non executable only' },
            ...['screen/', 'api/', 'locale/', 'permissions/'].map(prefix => ({ prefix, ...ids, reason: 'rendered consumer' })),
            { prefix: 'worker/', tests: ids.tests, business: ids.business, noUI: 'no rendered consumer', reason: 'isolated batch' }
        ]
    };
    const candidate = {
        authority: 'team',
        repository: 'repo',
        sourceRepository: 'fork',
        provider,
        target: 'trunk',
        source: 'topic',
        head: 'opaque#2',
        base: 'opaque#1',
        baseline: 'ancestor',
        content: 'tree',
        complete: true,
        paths,
        proposal: 'proposal'
    };
    const manifest = manifestFor(policy, candidate);
    const ctx = {
        policy,
        candidate,
        manifest,
        records: {},
        approvals: {},
        generation: 10,
        action: 'create',
        now: 100,
        active: () => true,
        native: true,
        artifact: ref => Buffer.from(ref),
        scope: scopeOf(policy, candidate, manifest)
    };
    const body = (actor, gate, data = {}) => ({
        version: 1,
        actor,
        scope: ctx.scope,
        gate,
        at: 90,
        run: gate + '-1',
        generation: 0,
        supersedes: null,
        ...data
    });
    ctx.impact = sign(body('impact', 'impact', { reviewed: true, reason: 'all consumers traced' }));
    ctx.make = (gate, data = {}) => {
        const cases = (ctx.manifest[gate] || []).map(id => ({
            id,
            status: 'PASS',
            assertions: 1,
            expected: 10,
            actual: 10,
            real: true,
            errors: [],
            artifacts: ['image', 'log'].map(kind => ({ kind, ref: id + kind, hash: hashBytes(Buffer.from(id + kind)) }))
        }));
        const record = sign(
            body(coverage[gate] ? gate : 'runner', gate, {
                status: 'PASS',
                findings: [],
                whole: true,
                checked: coverage[gate] || [],
                summary: 'inspected',
                closed: true,
                cases,
                count: cases.length,
                ...data
            })
        );
        if (gate === 'ui')
            record.inspection = sign(
                body('inspector', gate, {
                    execution: digest(record.body),
                    design: true,
                    observations: record.body.cases.flatMap(c =>
                        c.artifacts.map(a => ({ hash: a.hash, ref: a.ref, observation: 'opened and checked', clean: true }))
                    )
                })
            );
        ctx.records[gate] = record;
        return record;
    };
    for (const gate of gates) if (coverage[gate] || manifest[gate].length) ctx.make(gate);
    ctx.waive = (gate, actions = ['create']) => {
        const row = evaluate(ctx).results.find(r => r.gate === gate);
        ctx.approvals[gate] = sign(
            body('approver', gate, {
                reason: 'release window',
                risk: 'unverified result',
                kind: row.observed === 'FAILED' ? 'accept-risk' : 'waive',
                subject: digest(challenge(ctx, row)),
                expires: 120,
                actions
            })
        );
    };
    return ctx;
}
const row = (c, g) => evaluate(c).results.find(r => r.gate === g);
test(6, 'UI consent cannot authorize another obligation or action', () => {
    const c = fixture();
    delete c.records.ui;
    c.waive('ui');
    assert.equal(evaluate(c).decision, 'ALLOW');
    c.action = 'ready';
    assert.equal(evaluate(c).decision, 'PENDING');
    c.action = 'create';
    delete c.records.security;
    delete c.records.tests;
    assert.equal(evaluate(c).decision, 'PENDING');
    c.approvals.ui = sign({ ...c.approvals.ui.body, actor: 'runner' });
    assert.throws(() => evaluate(c));
    c.approvals.ui.body.actor = 'agent';
    assert.throws(() => evaluate(c));
});
test(7, 'compare-and-append rejects late success and deduplicates callbacks', root => {
    const c = fixture(),
        j = journal(root, c.candidate);
    const start = { type: 'assess', scope: c.scope, epoch: 1 };
    j.append(0, start);
    const event = { type: 'record', scope: c.scope, envelope: sign({ ...c.records.tests.body, status: 'FAILED', generation: 1 }) };
    j.append(1, event);
    assert.equal(j.append(1, event).generation, 2);
    assert.throws(() => j.append(1, { ...event, envelope: c.records.tests }));
    assert.equal(j.read().records.tests.body.status, 'FAILED');
    c.candidate.base = 'moved';
    assert.throws(() => evaluate(c));
});
test(10, 'foreign receipts, changed settings and private evidence', () => {
    const c = fixture();
    assert.ok(!JSON.stringify(evaluate(c)).includes('correct/phone'));
    c.policy.mode = 'unknown';
    assert.throws(() => evaluate(c));
    c.policy.mode = 'enforce';
    c.candidate.repository = 'foreign';
    assert.throws(() => evaluate(c));
});
test(12, 'missing waiver never masks a failed or superseding run', () => {
    const c = fixture();
    delete c.records.tests;
    c.waive('tests');
    c.make('tests', { status: 'FAILED', findings: ['f1'] });
    assert.throws(() => evaluate(c));
    c.approvals = {};
    c.waive('tests');
    assert.equal(row(c, 'tests').observed, 'FAILED');
    assert.equal(row(c, 'tests').disposition, 'BYPASSED');
    c.make('tests', { status: 'FAILED', findings: ['f1', 'f2'] });
    assert.throws(() => evaluate(c));
    c.make('tests', { status: 'FAILED', findings: ['f1'], run: 'next' });
    assert.throws(() => evaluate(c));
    c.make('tests');
    assert.equal(row(c, 'tests').disposition, 'SATISFIED');
});
module.exports = { name: 'pr-validation', tests };
test(2, 'worker rounding and durable business outcomes are independent of test success', () => {
    const c = fixture(['worker/invoice']);
    const a = recording(c);
    coordinate('run', a);
    assert.deepEqual(a.launched, []);
    assert.equal(row(c, 'ui').observed, 'NOT_APPLICABLE');
    const stored = new Map();
    const execute = cents => stored.set('invoice', Math.round(cents / 10));
    execute(95);
    assert.equal(stored.get('invoice'), 10);
    const cases = c.records.business.body.cases;
    cases[0].actual = stored.get('invoice');
    c.make('business', { cases });
    assert.equal(evaluate(c).decision, 'ALLOW');
    cases[0].actual = 9;
    c.make('business', { cases });
    assert.equal(evaluate(c).decision, 'BLOCK');
});
test(3, 'negative suggestions cannot suppress indirect or renamed consumers', () => {
    for (const p of ['api/label', 'permissions/edit', 'locale/old', 'screen/new']) {
        const c = fixture([p, 'docs/note']);
        assert.deepEqual(manifestFor(c.policy, c.candidate, {}, [{ ui: [] }]).ui, ids.ui);
    }
    const c = fixture(['unknown']);
    assert.throws(() => evaluate(c));
    assert.equal(manifestFor(c.policy, c.candidate, { unknown: { ...ids, reason: 'traced to form' } }).complete, true);
});
test(4, 'inspect intermediate and reload images and logs, reject clipping or runtime errors', () => {
    const c = fixture();
    assert.equal(row(c, 'ui').observed, 'PASS');
    const report = c.records.ui.inspection.body;
    report.observations[0].clean = false;
    c.records.ui.inspection = sign(report);
    assert.equal(row(c, 'ui').observed, 'FAILED');
    report.observations.shift();
    c.records.ui.inspection = sign(report);
    assert.equal(row(c, 'ui').observed, 'UNVERIFIED');
    const cases = c.records.ui.body.cases;
    cases[0].errors = ['console'];
    c.make('ui', { cases });
    assert.equal(row(c, 'ui').observed, 'FAILED');
    delete c.records.ui.inspection;
    assert.equal(row(c, 'ui').observed, 'FAILED');
    c.make('ui');
    c.artifact = () => Buffer.from('stale');
    assert.equal(row(c, 'ui').observed, 'UNVERIFIED');
    c.artifact = ref => Buffer.from(ref);
    assert.equal(row(c, 'ui').observed, 'PASS');
});
test(5, 'documentation still requires review and security', () => {
    const c = fixture(['docs/readme']);
    assert.equal(evaluate(c).results.filter(r => r.observed === 'NOT_APPLICABLE').length, 3);
    delete c.records.security;
    assert.equal(evaluate(c).decision, 'PENDING');
    delete c.impact;
    assert.throws(() => evaluate(c));
});
test(11, 'tenfold path growth retains one selection per case and profile', () => {
    for (const size of [10, 100]) {
        const c = fixture(Array.from({ length: size }, (_, i) => 'screen/' + i));
        assert.equal(c.manifest.classification.length, size);
        assert.deepEqual(c.manifest.tests, ['round']);
        assert.deepEqual(c.manifest.ui, ids.ui);
        const a = recording(c);
        let runs = 0;
        let scans = 0;
        delete c.records.ui;
        a.snapshot = () => {
            scans++;
            return c;
        };
        a.launch = job => {
            runs += job.cases.length;
        };
        coordinate('run', a);
        assert.equal(scans, 1);
        assert.equal(runs, ids.ui.length);
    }
});
test(16, 'zero, skipped, filtered and partial runs cannot establish coverage', () => {
    for (const cases of [[], [{ id: 'round', status: 'SKIP', assertions: 1 }], [{ id: 'other', status: 'PASS', assertions: 1 }]]) {
        const c = fixture();
        c.make('tests', { cases, count: cases.length });
        assert.equal(evaluate(c).decision, 'PENDING');
    }
    const c = fixture();
    const mixed = [
        { id: 'missing', status: 'SKIP' },
        { id: 'round', status: 'FAILED' }
    ];
    for (const cases of [mixed, [...mixed].reverse()]) {
        c.make('tests', { cases, count: 2 });
        assert.equal(row(c, 'tests').observed, 'FAILED');
    }
    c.make('tests');
    c.make('ui', { cases: c.records.ui.body.cases.slice(1), count: 1 });
    assert.equal(evaluate(c).decision, 'PENDING');
});
test(17, 'one-line changes and nested corrections retain a shared bounded budget', root => {
    for (const cap of [5, 10]) {
        const c = fixture(['worker/round']);
        delete c.records.tests;
        assert.equal(evaluate(c).decision, 'PENDING');
        c.candidate.proposal = 'change' + cap;
        const open = () => journal(root, c.candidate);
        open().append(0, { type: 'assess', scope: c.scope, epoch: 1 });
        for (let i = 1; i <= cap; i++) {
            const event = { type: 'repair', scope: c.scope, batch: 'batch' + i };
            open().append(i, event, cap === 5 ? 5 : undefined);
            c.candidate.head += 'x';
            assert.equal(open().append(i, event).repairs.length, i);
        }
        assert.throws(() => open().append(cap + 1, { type: 'repair', scope: c.scope, batch: 'over' }, cap === 5 ? 5 : undefined));
    }
});
test(23, 'explicit whole-diff performance verdict on every proposal', () => {
    for (const paths of [['docs/readme'], ['worker/invoice'], ['screen/form']]) {
        const c = fixture(paths);
        delete c.records.performance;
        assert.equal(evaluate(c).decision, 'PENDING');
        c.make('performance', { checked: ['latency'] });
        assert.equal(evaluate(c).decision, 'PENDING');
        c.make('performance', { findings: ['unbounded'] });
        assert.equal(evaluate(c).decision, 'BLOCK');
        c.make('performance');
        assert.equal(evaluate(c).decision, 'ALLOW');
    }
});
function rescope(c, changes = {}, patch = {}) {
    Object.assign(c.candidate, changes);
    Object.assign(c.policy, patch);
    c.scope = scopeOf(c.policy, c.candidate, c.manifest);
    c.impact = sign({ ...c.impact.body, scope: c.scope });
    for (const gate of Object.keys(c.records)) c.make(gate);
    return c;
}
function recording(c) {
    rescope(c, c.action === 'merge' ? { request: '123' } : {}, { issuer: 'app' });
    const proof = {
        issuer: 'app',
        authority: 'team',
        repository: 'repo',
        target: 'trunk',
        action: c.action,
        provider: c.policy.provider,
        edition: 'fixture',
        route: 'exclusive',
        required: true,
        exclusive: true,
        current: true,
        rejectMissing: true,
        failClosed: true,
        allWriters: true,
        ordinary: true,
        exceptions: true,
        firstStatus: true,
        iterations: true,
        appBound: true
    };
    const a = {
        proof,
        writes: 0,
        mutations: 0,
        launched: [],
        items: [],
        snapshot: () => c,
        exclusive: fn => fn(),
        authorized: () => true,
        capabilities: () => proof,
        lookup: () => a.response,
        mutate: () => {
            a.mutations++;
            return (a.response = { scope: c.scope, request: '123', action: c.action });
        },
        bind: () => {},
        publishAllowed: () => true,
        publish: (candidate, payload) => {
            a.items = [{ ...payload, issuer: 'app', repository: 'repo', request: candidate.request }];
            return true;
        },
        read: () => a.items,
        launch: x => a.launched.push(x.producer),
        write: () => {
            a.writes++;
            return true;
        }
    };
    return a;
}
test(1, 'create dispatches missing security before mutation, then resumes once', () => {
    const c = fixture(),
        a = recording(c);
    delete c.records.security;
    assert.equal(coordinate('manage', a).decision, 'PENDING');
    assert.equal(a.mutations, 0);
    assert.deepEqual(a.launched, ['security-audit']);
    c.make('security');
    assert.equal(coordinate('manage', a).decision, 'ALLOW');
    coordinate('manage', a);
    assert.equal(a.mutations, 1);
});
test(8, 'timeout reconciliation and lost private artifacts', () => {
    const c = fixture(),
        a = recording(c);
    const mutate = a.mutate;
    a.mutate = () => {
        mutate();
        throw new Error('timeout');
    };
    assert.equal(coordinate('manage', a).decision, 'ALLOW');
    assert.equal(a.mutations, 1);
    c.artifact = () => null;
    assert.equal(coordinate('check', a).decision, 'PENDING');
    c.make('tests', { status: 'UNVERIFIED' });
    assert.equal(row(c, 'tests').observed, 'UNVERIFIED');
});
test(9, 'native draft, create and ready hooks and broken active settings', root => {
    const hook = require('../../review-commit-gate.cjs');
    const file = path.join(root, 'settings.json');
    const run = command => hook.evaluate({ tool_name: 'Bash', tool_input: { command }, cwd: root }, { validationSettings: file });
    assert.equal(run('gh pr create --draft').code, 2);
    for (const mode of ['enforce', 'off']) {
        fs.writeFileSync(file, JSON.stringify({ version: 1, mode }));
        for (const command of ['gh pr create --draft', 'gh pr ready', 'az repos pr create', 'az repos pr update --draft false']) {
            assert.equal(run(command)?.code, mode === 'enforce' ? 2 : undefined);
        }
    }
    const c = fixture();
    c.action = 'ready';
    const a = recording(c);
    assert.equal(coordinate('manage', a).decision, 'BLOCK');
});
test(13, 'alternate client still owes an aggregate and current evidence', () => {
    const c = fixture();
    c.action = 'merge';
    const a = recording(c);
    assert.equal(coordinate('admit', a).decision, 'BLOCK');
    assert.equal(a.writes, 0);
    delete c.records.review;
    coordinate('publish', a);
    assert.equal(coordinate('admit', a).decision, 'PENDING');
    c.make('review');
    coordinate('publish', a);
    assert.equal(coordinate('admit', a).decision, 'ALLOW');
    assert.equal(a.writes, 1);
});
test(14, 'poll preserves failed details and never repairs an accepted failure', () => {
    const c = fixture();
    c.action = 'merge';
    const a = recording(c);
    c.make('tests', { status: 'FAILED', findings: ['round'] });
    c.waive('tests', ['merge']);
    coordinate('publish', a);
    assert.equal(coordinate('poll', a).decision, 'ALLOW');
    assert.deepEqual(coordinate('run', a).launched, []);
    assert.equal(row(c, 'tests').observed, 'FAILED');
    c.native = false;
    assert.equal(coordinate('poll', a).decision, 'BLOCK');
    c.native = true;
    const valid = a.items;
    a.items = [];
    assert.equal(coordinate('poll', a).decision, 'BLOCK');
    a.items = valid;
    c.make('tests', { status: 'FAILED', run: 'second' });
    assert.equal(coordinate('poll', a).decision, 'BLOCK');
});
test(15, 'same head freshness is mandatory inside the protected transition', () => {
    for (const waived of [false, true])
        for (const invalidate of [
            c => (c.now = waived ? 121 : 601),
            c => (c.active = () => false),
            c => (c.policy.limit = 3),
            c => (c.candidate.base = 'new'),
            c => c.generation++,
            c => c.make('tests', { status: 'FAILED' }),
            c =>
                (c.active = () => {
                    throw new Error('offline');
                })
        ]) {
            const c = fixture();
            c.action = 'merge';
            const a = recording(c);
            if (waived) {
                delete c.records.ui;
                c.waive('ui', ['merge']);
            }
            coordinate('publish', a);
            assert.equal(coordinate('poll', a).decision, 'ALLOW');
            const read = a.read;
            a.read = () => {
                invalidate(c);
                return read();
            };
            assert.equal(coordinate('admit', a).decision, 'BLOCK');
            assert.equal(a.writes, 0);
        }
});
test(18, 'opaque IDs and local Git use the same decision without vendor commands', root => {
    for (const provider of ['opaque', 'github', 'azure']) {
        const c = fixture(undefined, provider);
        c.make('tests', { status: 'FAILED' });
        assert.equal(evaluate(c).decision, 'BLOCK');
        c.make('tests');
        assert.equal(evaluate(c).decision, 'ALLOW');
        delete c.records.ui;
        assert.equal(evaluate(c).decision, 'PENDING');
        c.waive('ui');
        assert.equal(evaluate(c).decision, 'ALLOW');
        c.active = id => id !== 'approver';
        assert.throws(() => evaluate(c));
        c.active = () => true;
        c.candidate.request = 'different';
        assert.throws(() => evaluate(c));
    }
    const { fixtureGitEnvironment } = require('../lib/git-fixture.cjs');
    const git = (...args) => execFileSync('git', args, { cwd: root, env: fixtureGitEnvironment(root), stdio: 'pipe' });
    git('init', '-b', 'trunk');
    git('remote', 'add', 'up', 'synthetic');
    git('config', 'user.email', 'test@example.invalid');
    git('config', 'user.name', 'Fixture');
    fs.writeFileSync(path.join(root, 'before'), 'x');
    git('add', 'before');
    git('commit', '-m', 'base');
    git('checkout', '-b', 'topic');
    git('mv', 'before', 'after');
    git('commit', '-m', 'rename');
    const binding = { source: 'refs/heads/topic', target: 'refs/heads/trunk', remote: 'up', url: 'synthetic' };
    assert.deepEqual(gitCandidate(root, binding).paths, ['after', 'before']);
    git('remote', 'set-url', '--add', 'up', 'second');
    assert.throws(() => gitCandidate(root, binding));
});
test(19, 'Azure enforces current iteration, required first status and issuer', () => {
    const proposal = fixture(undefined, 'azure');
    const preflight = recording(proposal);
    assert.equal(coordinate('manage', preflight).decision, 'ALLOW');
    const c = fixture(undefined, 'azure');
    c.candidate.iteration = 3;
    c.action = 'merge';
    const a = recording(c);
    coordinate('publish', a);
    assert.equal(coordinate('poll', a).decision, 'ALLOW');
    for (const patch of [{ iterationId: 2 }, { issuer: 'other' }, { state: 'notApplicable' }]) {
        const item = a.items[0];
        a.items = [{ ...item, ...patch }];
        assert.equal(coordinate('poll', a).decision, 'BLOCK');
        a.items = [item];
    }
    a.proof.firstStatus = false;
    assert.equal(coordinate('admit', a).decision, 'BLOCK');
});
test(20, 'GitHub check is unique and successful for the actual queue group', () => {
    const c = fixture(undefined, 'github');
    c.action = 'merge';
    c.candidate.group = 'integrated';
    const a = recording(c);
    a.proof.queue = true;
    coordinate('publish', a);
    assert.equal(coordinate('poll', a).decision, 'ALLOW');
    const item = a.items[0];
    for (const patch of [{ issuer: 'other' }, { head_sha: c.candidate.head }, { conclusion: 'skipped' }, { conclusion: 'neutral' }]) {
        a.items = [{ ...item, ...patch }];
        assert.equal(coordinate('poll', a).decision, 'BLOCK');
    }
    a.items = [item, item];
    assert.equal(coordinate('poll', a).decision, 'BLOCK');
});
test(21, 'custom hosts cannot certify advisory or unavailable routes', () => {
    for (const provider of ['gitlab', 'bitbucket', 'custom']) {
        const c = fixture(undefined, provider);
        c.action = 'merge';
        const a = recording(c);
        coordinate('publish', a);
        for (const patch of [{ required: false }, { repository: 'foreign' }, { current: false }, { exclusive: false }]) {
            const proof = { ...a.proof, ...patch };
            a.capabilities = () => proof;
            assert.equal(coordinate('admit', a).decision, 'BLOCK');
        }
        a.capabilities = () => {
            throw new Error('timeout');
        };
        assert.equal(coordinate('admit', a).decision, 'BLOCK');
        assert.equal(a.writes, 0);
    }
});
test(22, 'mixed direct transaction refuses all refs on a denied deletion or alternate writer', () => {
    const updates = [
        { ref: 'trunk', old: 'a', new: 'b' },
        { ref: 'release', old: 'c', new: 'delete' }
    ];
    let allow = false,
        exclusive = true,
        writes = 0;
    const a = {
        exclusive: f => f(),
        resolve: (u, tx) => {
            const c = fixture();
            c.action = 'update';
            rescope(c, { target: u.ref, head: u.new, base: u.old, transaction: tx }, { target: u.ref, issuer: 'app' });
            if (!allow && u.new === 'delete') delete c.records.review;
            return c;
        },
        authorized: () => true,
        capabilities: c => ({ ...recording(fixture()).proof, action: 'update', target: c.policy.target, allWriters: exclusive }),
        writeAll: () => {
            writes++;
            return true;
        }
    };
    assert.equal(protectedUpdate(updates, a), false);
    allow = true;
    exclusive = false;
    assert.equal(protectedUpdate(updates, a), false);
    assert.equal(writes, 0);
    exclusive = true;
    assert.equal(protectedUpdate(updates, a), true);
    assert.equal(writes, 1);
});
test(24, 'trusted service checks signed records, bindings and active CLI failures', root => {
    const { service } = require('../../lib/pr-validation/service.cjs');
    const c = fixture(),
        a = recording(c);
    Object.assign(a, { root, resolve: () => ({ ...c, epoch: '1' }), impact: () => c.impact });
    const call = (operation, extra = {}) => service(a, { operation, action: 'create', ...extra });
    rescope(c, {}, { exceptions: ['performance', 'ui'] });
    assert.equal(call('plan').scope, c.scope);
    assert.equal(call('run').decision, 'PENDING');
    assert.deepEqual(a.launched, ['workflow-review-changes', 'security-audit', 'performance-review']);
    a.approve = ({ subject, action, generation }) =>
        sign({
            version: 1,
            actor: 'approver',
            scope: c.scope,
            gate: subject.gate,
            at: c.now,
            run: 'approval-' + generation,
            generation,
            reason: 'window',
            risk: 'unreviewed',
            expires: c.now + 20,
            actions: [action],
            kind: 'waive',
            subject: digest(subject)
        });
    assert.equal(call('request-bypass', { gate: 'security' }).decision, 'BLOCK');
    assert.equal(call('request-bypass', { gate: 'performance' }).decision, 'RECORDED');
    assert.equal(call('request-bypass', { gate: 'ui' }).decision, 'RECORDED');
    c.now += 21;
    assert.equal(call('check').decision, 'BLOCK');
    assert.equal(call('request-bypass', { gate: 'performance' }).decision, 'RECORDED');
    assert.equal(call('check').decision, 'BLOCK');
    assert.equal(call('request-bypass', { gate: 'ui' }).decision, 'RECORDED');
    assert.equal(call('check').results.find(r => r.gate === 'performance').disposition, 'BYPASSED');
    for (const gate of gates) {
        const generation = call('plan').generation;
        const envelope = { ...c.records[gate], ...sign({ ...c.records[gate].body, generation }) };
        if (gate === 'ui') envelope.inspection = sign({ ...envelope.inspection.body, execution: digest(envelope.body) });
        assert.equal(call('record', { envelope }).decision, 'RECORDED');
    }
    assert.equal(call('admit').decision, 'BLOCK');
    assert.equal(call('publish').decision, 'BLOCK');
    assert.equal(call('manage').decision, 'ALLOW');
    assert.equal(a.mutations, 1);
    const dir = path.join(root, digest({ authority: 'team', repository: 'repo', proposal: 'proposal' }));
    const last = journal(root, c.candidate).read();
    fs.writeFileSync(path.join(dir, '1024.json'), JSON.stringify({ ...last, request: null, generation: 1024 }));
    a.response = null;
    assert.equal(call('manage').decision, 'BLOCK');
    assert.equal(a.mutations, 1);
    const { admission } = require('../../lib/pr-validation/service.cjs');
    const m = fixture(['docs/readme']);
    m.action = 'merge';
    m.candidate.proposal = 'alternate';
    const owner = recording(m);
    Object.assign(owner, { root, resolve: () => ({ ...m, epoch: '1' }), impact: () => m.impact, discover: () => ({ target: m.candidate.target }) });
    assert.equal(service(owner, { operation: 'discover' }).binding.target, 'trunk');
    const submit = operation => service(owner, { operation, action: 'merge' });
    for (const [gate, record] of Object.entries(m.records)) {
        const generation = submit('plan').generation;
        const envelope = sign({ ...record.body, generation, at: gate === 'security' ? 90 : 100 });
        assert.equal(service(owner, { operation: 'record', action: 'merge', envelope }).decision, 'RECORDED');
    }
    assert.equal(submit('publish').decision, 'BLOCK');
    assert.equal(owner.items.length, 0);
    assert.equal(admission(owner, { operation: 'publish', action: 'merge' }).decision, 'ALLOW');
    assert.equal(submit('admit').decision, 'BLOCK');
    assert.equal(owner.writes, 0);
    assert.equal(admission(owner, { operation: 'admit', action: 'merge' }).decision, 'ALLOW');
    assert.equal(owner.writes, 1);
    m.now = 590;
    const refreshed = [];
    owner.launch = job => refreshed.push(job.gate);
    assert.equal(submit('run').decision, 'PENDING');
    assert.deepEqual(refreshed, ['security']);
    assert.equal(owner.writes, 1);
    const result = spawnSync(process.execPath, [require.resolve('../../lib/pr-validation/client.cjs'), 'check', 'create'], {
        encoding: 'utf8',
        env: require('../lib/git-fixture.cjs').fixtureEnvironment(root, { CK_PR_VALIDATION: path.join(root, 'missing') })
    });
    assert.equal(result.status, 2);
    assert.equal(JSON.parse(result.stdout).decision, 'BLOCK');
});
test(25, 'provider wire mappings preserve draft and readiness intent', root => {
    const { hosted } = require('../../lib/pr-validation/providers.cjs');
    for (const provider of ['azure', 'github']) {
        const calls = [];
        const transport = hosted(provider, {
            prefix: '/repo',
            http: req => calls.push(req),
            details: () => ({ head: 'topic', base: 'trunk', title: 'proposal', draft: true }),
            verifyResponse: () => true,
            graphql: () => calls.push('graphql'),
            nodeId: () => 'node'
        });
        const c = fixture(undefined, provider);
        c.candidate.proposal = provider;
        transport.mutate(c, 'key');
        assert.equal(calls[0].body.draft ?? calls[0].body.isDraft, true);
        c.action = 'ready';
        c.candidate.request = '1';
        transport.mutate(c, 'key');
        assert.equal(provider === 'azure' ? calls[1].body.isDraft === false : calls[1] === 'graphql', true);
        const { service } = require('../../lib/pr-validation/service.cjs');
        const owner = {
            root,
            exclusive: f => f(),
            resolve: () => ({ policy: c.policy, candidate: c.candidate, action: 'retarget', newTarget: 'next' }),
            authorized: () => false,
            retarget: (...args) => transport.retarget(...args) === 3
        };
        assert.equal(service(owner, { operation: 'retarget' }).decision, 'BLOCK');
        assert.equal(calls.length, 2);
        owner.authorized = () => true;
        assert.equal(service(owner, { operation: 'retarget' }).decision, 'PENDING');
        assert.equal(calls[2].body.base ?? calls[2].body.targetRefName, 'next');
        const dir = path.join(root, digest({ authority: 'team', repository: 'repo', proposal: provider }));
        fs.writeFileSync(path.join(dir, '1024.json'), JSON.stringify({ generation: 1024 }));
        assert.equal(service(owner, { operation: 'retarget' }).decision, 'BLOCK');
        assert.equal(calls.length, 3);
    }
});
test(26, 'resume a lost repair dispatch once without resetting the proposal budget', root => {
    const c = fixture(),
        a = recording(c);
    c.make('performance', { status: 'FAILED' });
    a.store = journal(root, c.candidate);
    a.store.append(0, { type: 'assess', scope: c.scope, epoch: 1 });
    a.snapshot = () => ({ ...c, generation: a.store.read().generation });
    const deliveries = [];
    a.repair = ({ batch }) => {
        deliveries.push(batch);
        if (deliveries.length === 1) throw new Error('queue unavailable');
        return true;
    };
    assert.equal(coordinate('run', a).decision, 'BLOCK');
    assert.deepEqual(coordinate('run', a).launched, ['repair']);
    assert.deepEqual(coordinate('run', a).launched, []);
    assert.equal(deliveries.length, 2);
    assert.equal(deliveries[0], deliveries[1]);
    rescope(c, { head: 'correction' });
    assert.equal(a.store.append(a.store.read().generation, { type: 'assess', scope: c.scope, epoch: 2 }).repairs.length, 1);
    const dir = path.join(root, digest({ authority: 'team', repository: 'repo', proposal: 'proposal' }));
    fs.writeFileSync(path.join(dir, '1023.json'), JSON.stringify({ ...a.store.read(), generation: 1023 }));
    c.make('performance', { status: 'FAILED', run: 'second' });
    assert.equal(coordinate('run', a).decision, 'BLOCK');
    assert.equal(deliveries.length, 2);
    assert.equal(a.store.read().generation, 1023);
    for (const mode of ['observe', 'off']) {
        c.policy.mode = mode;
        if (mode === 'observe') rescope(c);
        const result = coordinate('manage', a);
        assert.equal(mode === 'observe' ? result.advisory : result.decision, mode === 'observe' ? true : 'LEGACY');
        assert.equal(a.mutations, 0);
    }
});
tests.push({
    name: 'TC-PRV-027 client checks real local service and cannot call protected writer',
    fn: async () => {
        const net = require('node:net');
        const { service } = require('../../lib/pr-validation/service.cjs');
        const root = fs.mkdtempSync(path.join(os.tmpdir(), 'prv-'));
        const socket = process.platform === 'win32' ? '\\\\.\\pipe\\prv-' + crypto.randomUUID() : path.join(root, 's');
        const file = path.join(root, 'config.json');
        const c = fixture(),
            a = recording(c);
        Object.assign(a, { root, resolve: () => ({ ...c, epoch: '1' }), impact: () => c.impact });
        const server = net.createServer(stream => {
            let input = '';
            stream.setEncoding('utf8');
            stream.on('data', part => {
                input += part;
                if (input.includes('\n')) stream.end(JSON.stringify(service(a, JSON.parse(input))) + '\n');
            });
        });
        try {
            await new Promise((resolve, reject) => server.once('error', reject).listen(socket, resolve));
            fs.writeFileSync(file, JSON.stringify({ version: 1, mode: 'enforce', socket }));
            const run = op =>
                new Promise(resolve =>
                    require('node:child_process').execFile(
                        process.execPath,
                        [require.resolve('../../lib/pr-validation/client.cjs'), op, 'create'],
                        { env: require('../lib/git-fixture.cjs').fixtureEnvironment(root, { CK_PR_VALIDATION: file }), timeout: 10000 },
                        (error, out) => resolve({ error, out })
                    )
                );
            const result = await run('check');
            assert.equal(result.error.code, 2);
            assert.equal(JSON.parse(result.out).results.length, 6);
            assert.equal(JSON.parse((await run('admit')).out).decision, 'BLOCK');
            assert.equal(a.writes, 0);
        } finally {
            server.close();
            fs.rmSync(root, { recursive: true, force: true });
        }
    }
});

function twelve() {
    const c = fixture();
    c.policy.version = 2;
    for (const id of ['docs', 'spec', 'context']) c.policy.issuers.push({ ...c.policy.issuers[0], id, roles: [id] });
    for (const rule of c.policy.mappings) Object.assign(rule, { affected: ['caller'], local: ['build'] });
    c.manifest = manifestFor(c.policy, c.candidate);
    rescope(c, {}, { issuer: 'app' });
    for (const gate of ['docs', 'spec', 'context', 'affected', 'local']) c.make(gate, { change: 'verified' });
    return c;
}
test(28, 'twelve decisions cover all signed assessments and project lanes without silently changing v1', () => {
    const c = twelve();
    assert.equal(evaluate(fixture()).results.length, 6);
    const report = evaluate(c);
    assert.equal(report.decision, 'ALLOW');
    assert.deepEqual(
        report.results.map(r => r.gate),
        ['review', 'security', 'performance', 'impact', 'docs', 'spec', 'context', 'business', 'ui', 'tests', 'affected', 'local']
    );
    for (const id of ['docs', 'context', 'spec', 'local', 'affected']) {
        const saved = c.records[id];
        delete c.records[id];
        assert.equal(evaluate(c).decision, 'PENDING');
        c.records[id] = saved;
    }
    c.make('spec', { change: 'verified', checked: ['behavior', 'tests'] });
    assert.equal(row(c, 'spec').observed, 'UNVERIFIED');
    c.make('docs', { change: 'unchanged' });
    assert.equal(row(c, 'docs').observed, 'UNVERIFIED');
    c.make('local', { cases: [], count: 0 });
    assert.equal(row(c, 'local').observed, 'UNVERIFIED');
    c.make('affected', { status: 'FAILED' });
    assert.equal(evaluate(c).decision, 'BLOCK');
    c.waive('affected');
    assert.equal(evaluate(c).decision, 'BLOCK');
    delete c.policy.mappings[1].affected;
    assert.equal(manifestFor(c.policy, c.candidate).complete, false);
});
test(29, 'managed advisory dispatch respects project lane barriers and never publishes', () => {
    const c = twelve();
    c.policy.mode = 'observe';
    const a = recording(c);
    for (const gate of ['docs', 'spec', 'context']) c.make(gate, { change: 'verified' });
    for (const gate of ['docs', 'business', 'affected', 'tests', 'local']) delete c.records[gate];
    const run = () => coordinate('run', a).launched;
    assert.deepEqual(run(), ['docs-manager']);
    c.make('docs', { change: 'updated' });
    assert.deepEqual(run(), ['integration-test']);
    c.make('business');
    assert.deepEqual(run(), ['test', 'test']);
    c.make('tests');
    c.make('affected', { status: 'RUNNING' });
    assert.deepEqual(run(), []);
    c.make('affected');
    assert.deepEqual(run(), ['local']);
    c.make('local');
    assert.equal(coordinate('manage', a).advisory, true);
    assert.equal(a.mutations, 0);
});
test(30, 'trusted service records eleven signed results plus independent impact and enforces native policy', root => {
    const { service } = require('../../lib/pr-validation/service.cjs');
    const c = twelve();
    c.policy.exceptions.push('docs');
    const a = recording(c);
    Object.assign(a, { root, resolve: () => ({ ...c, epoch: 'v2' }), impact: () => c.impact });
    const call = (operation, envelope) => service(a, { operation, action: c.action, envelope });
    assert.equal(call('plan').gates.length, 11);
    for (const id of ['docs', 'spec', 'context']) c.make(id, { change: 'verified' });
    for (const record of Object.values(c.records)) {
        const envelope = sign({ ...record.body, at: ['docs', 'local'].includes(record.body.gate) ? 90 : 100, generation: call('plan').generation });
        if (record.inspection) envelope.inspection = sign({ ...record.inspection.body, at: 100, execution: digest(envelope.body) });
        assert.equal(call('record', envelope).decision, 'RECORDED');
    }
    assert.equal(call('check').decision, 'ALLOW');
    c.native = false;
    assert.equal(call('manage').decision, 'BLOCK');
    c.native = true;
    c.now = 590;
    c.impact = sign({ ...c.impact.body, at: 590 });
    let prompts = 0;
    a.approve = () => prompts++;
    assert.equal(service(a, { operation: 'request-bypass', gate: 'docs', action: c.action }).decision, 'BLOCK');
    assert.equal(prompts, 0);
    const launches = [];
    a.launch = job => launches.push([job.producer, job.gate]);
    assert.equal(call('run').decision, 'PENDING');
    assert.deepEqual(launches, [['refresh', 'docs']]);

    const replaceRecord = (id, status) => {
        const body = c.records[id].body;
        const old = journal(root, c.candidate).read().records[id];
        const updated = sign({ ...body, at: 590, generation: call('plan').generation, supersedes: digest(old), status });
        assert.equal(call('record', updated).decision, 'RECORDED');
    };
    replaceRecord('affected', 'RUNNING');
    replaceRecord('docs', 'PASS');
    assert.deepEqual(call('run').launched, []);
    replaceRecord('affected', 'PASS');
    assert.deepEqual(call('run').launched, ['refresh']);
    assert.deepEqual(launches, [
        ['refresh', 'docs'],
        ['refresh', 'local']
    ]);
    replaceRecord('local', 'PASS');
    assert.equal(call('check').decision, 'ALLOW');
    assert.equal(a.mutations, 0);
});

function strictContext() {
    const c = twelve();
    const tasks = [{ id: 'loader', kind: 'shared', expected: 'readConfig' }];
    const guidance = {
        paths: c.candidate.paths.slice(),
        checked: ['reuse', 'references', 'discovery', 'lessons', 'root'],
        reason: 'Traced the shared reader through both consumers',
        decisions: [
            {
                id: 'loader',
                owner: 'lib/reader.cjs:10',
                caller: 'lib/config.cjs:20',
                example: 'guide.md:4',
                action: 'verify',
                outcome: 'verified',
                limits: 'Reads the current project only',
                reason: 'Current example matches',
                lookup: { query: 'Load the configuration', source: 'guide.md:4', observation: 'Uses the shared reader', selected: 'readConfig' }
            }
        ]
    };
    c.policy.contextRevision = 1;
    c.impact = sign({ ...c.impact.body, contextTasks: tasks });
    const a = recording(c);
    a.proof.contextRevision = 1;
    const complete = () => {
        for (const id of ['docs', 'spec']) c.make(id, { change: 'verified' });
        c.make('context', { change: 'verified', guidance: { ...guidance, scope: c.scope } });
    };
    complete();
    return { c, a, complete };
}

test(31, 'strict context binds independent tasks and paths and refuses legacy evidence or bypass', () => {
    const { c, a, complete } = strictContext();
    assert.equal(evaluate(c).decision, 'ALLOW');
    const { guidance } = c.records.context.body;
    for (const invalid of [
        undefined,
        { ...guidance, scope: 'old' },
        { ...guidance, paths: ['another'] },
        { ...guidance, decisions: [] },
        { ...guidance, decisions: [{ ...guidance.decisions[0], id: 'other' }] }
    ]) {
        c.make('context', { change: 'verified', ...(invalid ? { guidance: invalid } : {}) });
        assert.equal(row(c, 'context').observed, 'UNVERIFIED');
        assert.equal(coordinate('manage', a).decision, 'PENDING');
        assert.equal(a.mutations, 0);
    }
    assert.equal(a.launched.at(-1), 'pr-context');
    complete();
    delete a.proof.contextRevision;
    assert.equal(coordinate('manage', a).decision, 'BLOCK');
    assert.equal(a.mutations, 0);
    c.policy.exceptions.push('context');
    assert.throws(() => scopeOf(c.policy, c.candidate, c.manifest));
    c.policy.exceptions.pop();
    c.policy.version = 1;
    assert.throws(() => scopeOf(c.policy, c.candidate, c.manifest));
});

test(32, 'provider inventory covers manual and bot requests, rechecks changed revisions and never writes', root => {
    const { service, reconcile } = require('../../lib/pr-validation/service.cjs');
    const { c, a } = strictContext();
    c.action = 'merge';
    a.proof.action = 'merge';
    const launches = new Set();
    const installation = {
        authority: c.candidate.authority,
        repository: c.candidate.repository,
        provider: c.candidate.provider,
        target: c.candidate.target,
        forRequest: request => ({
            ...a,
            root,
            resolve: action => ({ ...c, action, candidate: { ...c.candidate, request, proposal: request }, epoch: 'current' }),
            impact: scope => sign({ ...c.impact.body, scope }),
            launch: job => launches.add(job.key)
        })
    };
    const inventory = { complete: true, requests: ['manual', 'bot'] };
    assert.equal(reconcile(installation, { ...inventory, complete: false }).complete, false);
    assert.equal(reconcile(installation, { ...inventory, requests: ['bot', 'bot'] }).complete, false);
    assert.equal(launches.size, 0);
    const first = reconcile(installation, inventory);
    assert.equal(first.complete, true);
    assert.deepEqual(
        first.results.map(r => r.decision),
        ['PENDING', 'PENDING']
    );
    assert.notEqual(first.results[0].scope, first.results[1].scope);
    const count = launches.size;
    assert.ok(count > 0);
    assert.deepEqual(reconcile(installation, inventory), first);
    assert.equal(launches.size, count);
    c.candidate.base = 'advanced';
    const next = reconcile(installation, { complete: true, requests: ['bot'] });
    assert.notEqual(next.results[0].scope, first.results[1].scope);
    assert.ok(launches.size > count);
    assert.equal(reconcile({ ...installation, repository: 'foreign' }, inventory).complete, false);
    assert.equal(service(a, { operation: 'reconcile' }).decision, 'BLOCK');
    assert.equal(service(a, { operation: 'assess' }).decision, 'BLOCK');
    assert.equal(a.mutations, 0);
    assert.equal(a.writes, 0);

    // A failed context check can arrive before other readers. Neither a sweep
    // nor normal dispatch may reserve a repair until those readers return.
    const owner = installation.forRequest('bot');
    let repairs = 0;
    owner.repair = () => {
        repairs++;
        return true;
    };
    const call = (operation, envelope) => service(owner, { operation, action: 'merge', envelope });
    const submit = (gate, fields) => {
        const plan = call('plan');
        const body = { ...c.records[gate].body, scope: plan.scope, generation: plan.generation, ...fields };
        assert.equal(call('record', sign(body)).decision, 'RECORDED');
    };
    submit('context', { status: 'FAILED', findings: ['obsolete example'] });
    const store = journal(root, owner.resolve('merge').candidate);
    const sweep = () => reconcile({ ...installation, forRequest: () => owner }, { complete: true, requests: ['bot'] });
    assert.equal(sweep().results[0].decision, 'BLOCK');
    assert.ok(call('run').launched.includes('docs-manager'));
    assert.equal(store.read().repairs.length, 0);
    for (const gate of ['review', 'security', 'performance', 'docs', 'spec']) submit(gate, {});
    assert.equal(sweep().results[0].decision, 'BLOCK');
    assert.equal(repairs, 0);
    assert.equal(store.read().repairs.length, 0);
    assert.deepEqual(call('run').launched, ['repair']);
    assert.equal(repairs, 1);
    assert.equal(store.read().repairs.length, 1);
});

test(33, 'the managed service rejects a signed summary without guidance before recording it', root => {
    const { service } = require('../../lib/pr-validation/service.cjs');
    const { c, a } = strictContext();
    Object.assign(a, { root, resolve: () => ({ ...c, epoch: 'current' }), impact: () => c.impact });
    const call = (operation, envelope) => service(a, { operation, action: c.action, envelope });
    const plan = call('plan');
    assert.equal(plan.contextRevision, 1);
    assert.deepEqual(plan.paths, c.candidate.paths);
    const body = { ...c.records.context.body, generation: plan.generation };
    const missing = { ...body };
    delete missing.guidance;
    assert.equal(call('record', sign(missing)).decision, 'BLOCK');
    assert.equal(call('plan').generation, plan.generation);
    assert.equal(call('record', sign(body)).decision, 'RECORDED');
    assert.equal(journal(root, c.candidate).read().records.context.body.guidance.scope, plan.scope);
});
