'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { execFileSync, spawnSync } = require('node:child_process');
const { next, run } = require('../pr-validation.cjs');
const { fixtureEnvironment, fixtureGitEnvironment } = require('../../hooks/tests/lib/git-fixture.cjs');
const snapshot = { scope: 's' };
const parallel = ['review', 'security', 'performance', 'impact', 'docs', 'spec', 'context'];
const runtime = ['business', 'ui'];
const execution = ['tests', 'affected', 'local'];
function proof(id, overrides = {}) {
    return {
        id,
        scope: 's',
        status: 'PASS',
        evidence: 'observations in report',
        count: 1,
        expected: 'saved',
        actual: 'saved',
        journey: 'submit',
        screenshots: 'saved state visible',
        logs: 'no error',
        change: 'verified',
        executable: true,
        uiRequired: true,
        ...overrides
    };
}
const rows = () => [...parallel, ...runtime, ...execution].map(id => proof(id));

test('TC-PRD-001 all readers start together and finish before parallel tests and final local validation', async () => {
    const started = [],
        finished = [];
    let release;
    const barrier = new Promise(resolve => {
        release = resolve;
    });
    const job = run(
        () => snapshot,
        async id => {
            started.push(id);
            if (parallel.includes(id)) await barrier;
            else if (id === 'local') assert.deepEqual(finished, [...parallel, ...runtime, 'tests', 'affected']);
            else if (runtime.includes(id)) assert.deepEqual(finished, parallel);
            else assert.deepEqual(finished, [...parallel, ...runtime]);
            await Promise.resolve();
            finished.push(id);
            return proof(id);
        }
    );
    assert.deepEqual(started, parallel);
    release();
    assert.equal((await job).phase, 'complete');
    assert.deepEqual(finished, [...parallel, ...runtime, ...execution]);
});
test('TC-PRD-002 a rejected worker still joins siblings and never launches tests', async () => {
    let joined = false;
    const calls = [];
    await assert.rejects(
        run(
            () => snapshot,
            async id => {
                calls.push(id);
                if (id === 'security') throw new Error('unavailable');
                await new Promise(resolve => setImmediate(resolve));
                if (id === 'context') joined = true;
                return proof(id);
            }
        ),
        /unavailable/
    );
    assert.equal(joined, true);
    assert.deepEqual(calls, parallel);
    for (const mixed of [false, true]) {
        const seen = [];
        const result = await run(
            () => snapshot,
            async id => {
                seen.push(id);
                return proof(id, { status: id === 'context' ? 'BLOCKED' : mixed && id === 'security' ? 'FAIL' : 'PASS' });
            }
        );
        assert.equal(result.phase, 'blocked');
        assert.deepEqual(seen, parallel);
        assert.deepEqual(result.repairs, mixed ? [['security']] : []);
    }
});
test('TC-PRD-003 a missing specialist, stale scope, duplicate, early test or empty run cannot finish', () => {
    for (const id of [...parallel, ...runtime, ...execution]) {
        const incomplete = rows().filter(r => r.id !== id);
        if (id === 'local') assert.deepEqual(next(snapshot, incomplete).dispatch, ['local']);
        else assert.throws(() => next(snapshot, incomplete));
    }
    for (const row of [proof('security', { scope: 'old' }), proof('review'), proof('tests'), proof('performance', { status: 'N/A', reason: 'small' })])
        assert.throws(() => next(snapshot, [proof('review'), row]));
    for (const id of execution)
        assert.throws(() =>
            next(
                snapshot,
                rows().map(r => (r.id === id ? proof(id, { count: 0 }) : r))
            )
        );
    for (const id of execution) {
        const records = rows().filter(r => r.id !== id && r.id !== 'local');
        const failure = proof(id, { status: 'FAIL' });
        assert.equal(next(snapshot, [...records, failure]).phase, 'blocked');
        assert.throws(() => next(snapshot, [...records, failure, proof('local')]));
    }
});
test('TC-PRD-004 documentation judgments, business outcomes and inspected UI need evidence even when other tests pass', () => {
    for (const [id, invalid] of [
        ['docs', { change: '' }],
        ['context', { evidence: ' ' }],
        ['spec', { executable: null }],
        ['business', { actual: 'lost' }],
        ['ui', { screenshots: '' }],
        ['ui', { logs: '' }],
        ['ui', { journey: '' }]
    ]) {
        assert.throws(() =>
            next(
                snapshot,
                rows().map(r => (r.id === id ? proof(id, invalid) : r))
            )
        );
    }
    const docs = rows().map(r => (['business', 'tests', 'ui'].includes(r.id) ? proof(r.id, { status: 'N/A', reason: 'isolated prose' }) : r));
    assert.throws(() => next(snapshot, docs), /UI evidence/);
    docs.find(r => r.id === 'impact').uiRequired = false;
    assert.throws(() => next(snapshot, docs), /Executable/);
    docs.find(r => r.id === 'spec').executable = false;
    assert.equal(next(snapshot, docs).phase, 'complete');
    docs[1] = proof('security', { status: 'BYPASSED', reason: 'approved exception' });
    assert.throws(() => next(snapshot, docs));
    docs[1].authorization = 'user message 3';
    assert.deepEqual(next(snapshot, docs).exceptions, ['security']);
    Object.assign(
        docs.find(r => r.id === 'spec'),
        { status: 'BYPASSED', reason: 'scope only', authorization: 'message 4' }
    );
    assert.throws(() => next(snapshot, docs), /Executable/);
});
test('TC-PRD-005 repairs join readers, separate shared writes and serialize unknown ownership', () => {
    const batch = parallel.map(id => proof(id));
    for (const [i, file] of ['lib/A', 'lib/B', './LIB\\a'].entries()) batch[i] = proof(parallel[i], { status: 'FAIL', writes: [file] });
    assert.equal(next(snapshot, batch.slice(0, -1)).repairs, undefined);
    assert.deepEqual(next(snapshot, batch).repairs, [['review', 'security'], ['performance']]);
    delete batch[1].writes;
    assert.deepEqual(next(snapshot, batch).repairs, [['review'], ['security'], ['performance']]);
});
test('TC-PRD-006 CLI needs no config, checks staged and committed trees and invalidates a moved target', t => {
    const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'pr-default-'));
    t.after(() => fs.rmSync(cwd, { force: true, recursive: true }));
    const env = fixtureEnvironment(cwd);
    const git = (...args) => execFileSync('git', args, { cwd, env: fixtureGitEnvironment(cwd, env), stdio: 'pipe' });
    const cli = (action, input = []) =>
        spawnSync(process.execPath, [require.resolve('../pr-validation.cjs'), action, 'base'], {
            cwd,
            env,
            input: typeof input === 'string' ? input : JSON.stringify(input),
            encoding: 'utf8'
        });
    git('init', '-b', 'base');
    git('config', 'user.email', 'fixture@example.invalid');
    git('config', 'user.name', 'Fixture');
    git('commit', '--allow-empty', '-m', 'initial');
    git('switch', '-c', 'topic');
    assert.equal(cli('plan').status, 1);
    fs.writeFileSync(path.join(cwd, 'feature'), 'new');
    git('add', 'feature');
    const plan = cli('plan');
    assert.equal(plan.status, 0, plan.stderr);
    const { scope, dispatch } = JSON.parse(plan.stdout);
    assert.deepEqual(dispatch, parallel);
    const evidence = rows().map(r => ({ ...r, scope }));
    assert.equal(cli('next', '{').status, 1);
    assert.equal(cli('next', ' '.repeat(262145) + '[]').status, 1);
    assert.deepEqual(JSON.parse(cli('next', evidence.slice(0, -3)).stdout).dispatch, ['tests', 'affected']);
    assert.equal(cli('check', evidence).status, 1);
    git('commit', '-m', 'feature');
    assert.equal(cli('check', evidence.slice(0, -1)).status, 2);
    assert.equal(cli('check', evidence).status, 0);
    fs.writeFileSync(path.join(cwd, 'feature'), 'different');
    git('add', 'feature');
    assert.equal(cli('check', evidence).status, 1);
    const changed = JSON.parse(cli('plan').stdout);
    assert.equal(
        cli(
            'check',
            evidence.map(r => ({ ...r, scope: changed.scope }))
        ).status,
        1
    );
    git('restore', '--staged', 'feature');
    const tip = git('commit-tree', 'base^{tree}', '-p', 'base', '-m', 'advance').toString().trim();
    git('update-ref', 'refs/heads/base', tip);
    assert.equal(cli('check', evidence).status, 1);
});
