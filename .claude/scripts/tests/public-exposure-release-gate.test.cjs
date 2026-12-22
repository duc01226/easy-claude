'use strict';

const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { once } = require('node:events');
const fs = require('node:fs/promises');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { test } = require('node:test');
const { verifyPublicExposureRelease } = require('../public-exposure-release-gate.cjs');

const SCRIPT = path.join(__dirname, '..', 'public-exposure-release-gate.cjs');
const CANDIDATE = { artifact: 'fixture-artifact-v1', policy: 'fixture-policy-v1', deployment: 'fixture-routes-v1', scope: 'fixture-staging' };
const PRIVATE_MARKER = 'synthetic private fixture marker';
const PUBLIC_BODY = 'synthetic public page';
const APPROVED_METADATA = '{"state":"ready"}';
const FIXTURE_GRANT = 'fixture-reader';
const LOOPBACK = '127.0.0.1';
const passFail = result => (result ? 'PASS' : 'FAIL');

async function makeWorkspace(t) {
    const workspace = await fs.mkdtemp(path.join(os.tmpdir(), 'public-release-fixture-'));
    t.after(() => fs.rm(workspace, { recursive: true, force: true }));
    return workspace;
}

async function observeFixtureArtifact(t, files) {
    const workspace = await makeWorkspace(t);
    const root = path.join(workspace, 'publish');
    await fs.mkdir(root);
    await fs.writeFile(path.join(workspace, '.private-source'), PRIVATE_MARKER);
    for (const [name, body] of Object.entries(files)) await fs.writeFile(path.join(root, name), body);

    // The fixture policy is independent of the published output.
    const inventory = (await fs.readdir(root)).sort();
    const contents = await Promise.all(inventory.map(name => fs.readFile(path.join(root, name), 'utf8')));
    return {
        artifact: CANDIDATE.artifact,
        policy: CANDIDATE.policy,
        checks: {
            inventory: passFail(inventory.length === 1 && inventory[0] === 'index.html'),
            sensitiveContent: passFail(contents.every(body => !body.includes(PRIVATE_MARKER)))
        }
    };
}

async function observeFixtureDeployment(t, mode = 'safe') {
    const server = http.createServer((request, response) => {
        if (request.url === '/public' && mode === 'missing-public-control') {
            response.writeHead(503).end();
        } else if (request.url === '/public' || mode === 'fallback') {
            response.writeHead(200, { 'Content-Type': 'text/html' }).end(PUBLIC_BODY);
        } else if (request.headers.authorization === FIXTURE_GRANT) {
            const body = mode === 'extra-fields' ? JSON.stringify({ state: 'ready', private: PRIVATE_MARKER }) : APPROVED_METADATA;
            response.writeHead(200, { 'Content-Type': 'application/json' }).end(body);
        } else if (mode === 'public-metadata') {
            response.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify({ private: PRIVATE_MARKER }));
        } else {
            const status = mode === 'wrong-audience-status' ? 200 : 403;
            response.writeHead(status, { 'Content-Type': 'text/plain' }).end(mode === 'denial-leak' ? PRIVATE_MARKER : 'denied');
        }
    });
    server.listen(0, LOOPBACK);
    t.after(() => new Promise(resolve => server.close(resolve)));
    await once(server, 'listening');

    async function observe(route, headers) {
        const options = { hostname: LOOPBACK, port: server.address().port, path: route, headers, agent: false, signal: AbortSignal.timeout(4000) };
        const response = await new Promise((resolve, reject) => http.get(options, resolve).once('error', reject));
        const chunks = [];
        for await (const chunk of response) chunks.push(chunk);
        return { status: response.statusCode, type: response.headers['content-type'], body: Buffer.concat(chunks).toString('utf8') };
    }
    const publicPage = await observe('/public');
    const anonymous = await observe('/metadata');
    const authorized = await observe('/metadata', { authorization: FIXTURE_GRANT });
    return {
        ...CANDIDATE,
        checks: {
            publicControl: passFail(publicPage.status === 200 && publicPage.type === 'text/html' && publicPage.body === PUBLIC_BODY),
            audience: passFail(anonymous.status === 403 && authorized.status === 200),
            responseContent: passFail(
                anonymous.type === 'text/plain' &&
                    anonymous.body === 'denied' &&
                    authorized.type === 'application/json' &&
                    authorized.body === APPROVED_METADATA
            )
        }
    };
}

async function run(t, input) {
    const root = await makeWorkspace(t);
    const env = { HOME: root, USERPROFILE: root, TMPDIR: root, TEMP: root, TMP: root };
    if (process.env.SystemRoot) env.SystemRoot = process.env.SystemRoot;
    return spawnSync(process.execPath, [SCRIPT], { cwd: root, env, input, encoding: 'utf8', timeout: 10000 });
}

test('safe public artifact and correctly served deployment qualify the exact candidate', async t => {
    const artifact = await observeFixtureArtifact(t, { 'index.html': PUBLIC_BODY });
    const deployment = await observeFixtureDeployment(t);
    const input = JSON.stringify({ candidate: CANDIDATE, artifact, deployment });
    const result = await run(t, input.padEnd(64 * 1024, ' '));

    assert.ifError(result.error);
    assert.equal(result.status, 0);
    assert.deepEqual(JSON.parse(result.stdout), { result: 'PASS', artifact: 'PASS', deployment: 'PASS' });
});

test('unexpected private publish file blocks promotion with a clean deployment', async t => {
    const artifact = await observeFixtureArtifact(t, { 'index.html': PUBLIC_BODY, '.private-config': 'synthetic setting' });
    const deployment = await observeFixtureDeployment(t);
    assert.deepEqual(artifact.checks, { inventory: 'FAIL', sensitiveContent: 'PASS' });
    assert.deepEqual(verifyPublicExposureRelease({ candidate: CANDIDATE, artifact, deployment }), { result: 'FAIL', artifact: 'FAIL', deployment: 'PASS' });
});

test('sensitive content inside an approved file blocks promotion with a clean deployment', async t => {
    const artifact = await observeFixtureArtifact(t, { 'index.html': PRIVATE_MARKER });
    const deployment = await observeFixtureDeployment(t);
    assert.deepEqual(artifact.checks, { inventory: 'PASS', sensitiveContent: 'FAIL' });
    assert.deepEqual(verifyPublicExposureRelease({ candidate: CANDIDATE, artifact, deployment }), { result: 'FAIL', artifact: 'FAIL', deployment: 'PASS' });
});

for (const mode of ['public-metadata', 'fallback', 'extra-fields', 'denial-leak', 'wrong-audience-status', 'missing-public-control']) {
    test(`served ${mode} blocks promotion with a clean artifact`, async t => {
        const artifact = await observeFixtureArtifact(t, { 'index.html': PUBLIC_BODY });
        const deployment = await observeFixtureDeployment(t, mode);
        assert.equal(deployment.checks.publicControl, mode === 'missing-public-control' ? 'FAIL' : 'PASS');
        if (mode === 'missing-public-control') {
            assert.equal(deployment.checks.audience, 'PASS');
            assert.equal(deployment.checks.responseContent, 'PASS');
        }
        if (mode === 'wrong-audience-status') {
            assert.equal(deployment.checks.audience, 'FAIL');
            assert.equal(deployment.checks.responseContent, 'PASS');
        }
        if (mode === 'extra-fields' || mode === 'denial-leak') {
            assert.equal(deployment.checks.audience, 'PASS');
            assert.equal(deployment.checks.responseContent, 'FAIL');
        }

        const result = await run(t, JSON.stringify({ candidate: CANDIDATE, artifact, deployment, diagnostic: PRIVATE_MARKER }));
        assert.ifError(result.error);
        assert.equal(result.status, 1);
        assert.deepEqual(JSON.parse(result.stdout), { result: 'FAIL', artifact: 'PASS', deployment: 'FAIL' });
        assert.equal((result.stdout + result.stderr).includes(PRIVATE_MARKER), false);
    });
}

test('missing, skipped or stale proof cannot qualify a candidate', async t => {
    const artifact = await observeFixtureArtifact(t, { 'index.html': PUBLIC_BODY });
    const deployment = await observeFixtureDeployment(t);
    const base = { candidate: CANDIDATE, artifact, deployment };
    const unavailable = (artifact, deployment) => ({ result: 'UNVERIFIED', artifact, deployment });
    assert.deepEqual(verifyPublicExposureRelease({ ...base, artifact: undefined }), unavailable('UNVERIFIED', 'PASS'));
    assert.deepEqual(verifyPublicExposureRelease({ ...base, deployment: undefined }), unavailable('PASS', 'UNVERIFIED'));
    assert.deepEqual(verifyPublicExposureRelease({ ...base, deployment: { ...deployment, scope: 'different' } }), unavailable('PASS', 'UNVERIFIED'));
    assert.deepEqual(
        verifyPublicExposureRelease({ ...base, deployment: { ...deployment, deployment: 'old-route-config' } }),
        unavailable('PASS', 'UNVERIFIED')
    );
    assert.deepEqual(
        verifyPublicExposureRelease({ ...base, deployment: { ...deployment, checks: { ...deployment.checks, publicControl: 'SKIPPED' } } }),
        unavailable('PASS', 'UNVERIFIED')
    );
    assert.deepEqual(verifyPublicExposureRelease({ ...base, artifact: { ...artifact, artifact: 'old-digest' } }), unavailable('UNVERIFIED', 'PASS'));
    assert.deepEqual(verifyPublicExposureRelease({ ...base, artifact: { ...artifact, policy: 'old-policy' } }), unavailable('UNVERIFIED', 'PASS'));
    assert.deepEqual(verifyPublicExposureRelease({ ...base, candidate: {} }), unavailable('UNVERIFIED', 'UNVERIFIED'));

    const result = await run(t, JSON.stringify({ ...base, deployment: undefined }));
    assert.ifError(result.error);
    assert.equal(result.status, 1);
    assert.deepEqual(JSON.parse(result.stdout), unavailable('PASS', 'UNVERIFIED'));
});

test('malformed, oversized and invalid UTF-8 evidence fail without echoing input', async t => {
    const invalidEncoding = Buffer.concat([Buffer.from(`{"diagnostic":"${PRIVATE_MARKER}`), Buffer.from([0xff]), Buffer.from('"}')]);
    for (const input of [`! ${PRIVATE_MARKER}`, '{}'.padEnd(64 * 1024 + 1, ' '), invalidEncoding]) {
        const result = await run(t, input);
        assert.ifError(result.error);
        assert.equal(result.status, 2);
        assert.equal(result.stdout, '');
        assert.equal(result.stderr, 'Public exposure evidence is invalid or unreadable.\n');
    }
});
