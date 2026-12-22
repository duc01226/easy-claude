'use strict';

const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const { test } = require('node:test');
const { reconcileAudit, exportSarif } = require('../security-audit-evidence.cjs');

const FRAMEWORK = path.resolve(__dirname, '..', '..');
const SCRIPT = path.join(FRAMEWORK, 'scripts', 'security-audit-evidence.cjs');
const identity = { target: 'target-one', policy: 'policy-one' };
const scopeKey = 'repository/full';
const secretUnit = { id: 'secret-scan', domain: 'D2', scope: 'Introduced commits', evidenceKind: 'scanner' };
const sourceUnit = { id: 'auth', domain: 'D1', scope: 'API auth policy', evidenceKind: 'review' };
const scanner = { name: 'scanner', version: '1.2.3+release', outcome: 'no-findings', exitCode: 0 };
const finding = {
    rule: 'A01.object-scope',
    anchor: 'service.fetchAccount',
    severity: 'medium',
    disposition: 'confirmed',
    validationRef: 'validation/report-1',
    path: 'src/customer records #1.js',
    line: 9
};

function evidence(patch = {}) {
    const unit = patch.id === secretUnit.id ? secretUnit : sourceUnit;
    const scannerEvidence = unit.evidenceKind === 'scanner' ? scanner : undefined;
    return { ...unit, scopeKey, ...identity, status: 'reviewed', evidenceRef: 'report/check-1', findings: [], scanner: scannerEvidence, ...patch };
}

function input(patch = {}) {
    return {
        schemaVersion: 1,
        plan: { scopeKey, ...identity, units: [secretUnit, sourceUnit] },
        current: identity,
        results: [evidence({ id: secretUnit.id, scanner }), evidence()],
        ...patch
    };
}

function run(request, ...args) {
    return spawnSync(process.execPath, [SCRIPT, ...args], {
        input: typeof request === 'string' || Buffer.isBuffer(request) ? request : JSON.stringify(request),
        encoding: 'utf8',
        maxBuffer: 4 * 1024 * 1024,
        timeout: 10000
    });
}

test('coverage is complete when all planned work has usable evidence even with validated findings', () => {
    const request = input({
        plan: { ...input().plan, units: [{ ...secretUnit, rawToolOutput: 'do not retain raw output' }, sourceUnit] },
        results: [evidence({ id: secretUnit.id, scanner }), evidence({ findings: [finding] })]
    });
    const result = run(request);
    assert.equal(result.status, 0, result.stderr);
    assert.doesNotMatch(result.stdout, /rawToolOutput|do not retain raw output/);
    const report = JSON.parse(result.stdout);
    assert.equal(report.status, 'complete');
    assert.deepEqual(
        report.coverage.map(unit => unit.status),
        ['reviewed', 'reviewed']
    );
    assert.equal(report.findings.length, 1);
    assert.equal(report.findings[0].disposition, 'confirmed');
});

test('a missing result leaves its planned scope visible and incomplete', () => {
    const result = run(input({ results: [evidence({ id: secretUnit.id })] }));
    assert.equal(result.status, 1, result.stderr);
    const report = JSON.parse(result.stdout);
    assert.equal(report.status, 'incomplete');
    assert.deepEqual(
        report.coverage.map(unit => unit.reason),
        [undefined, 'missing-result']
    );
    const empty = reconcileAudit(input({ results: [] }));
    assert.equal(empty.status, 'incomplete');
    assert.ok(empty.coverage.every(unit => unit.reason === 'missing-result'));
});

test('stale plan or results never establish coverage for a new revision or new policy', () => {
    for (const key of ['policy', 'target']) {
        const report = reconcileAudit(input({ current: { ...identity, [key]: 'different' } }));
        assert.equal(report.status, 'incomplete');
        assert.deepEqual(
            report.coverage.map(unit => unit.reason),
            ['stale-plan', 'stale-plan']
        );
    }
    for (const key of ['policy', 'target']) {
        const report = reconcileAudit(input({ results: [evidence({ id: secretUnit.id }), evidence({ [key]: 'different' })] }));
        assert.equal(report.status, 'incomplete');
        assert.equal(report.coverage[1].reason, 'stale-result');
    }
});

test('same-revision evidence must match the owning audit scope, domain and assigned area', () => {
    for (const patch of [
        { scopeKey: 'repository/other' },
        { domain: 'D7' },
        { scope: 'Different controls' },
        { scope: undefined },
        { evidenceKind: 'scanner' }
    ]) {
        const request = input({ results: [evidence({ id: secretUnit.id }), evidence({ ...patch, findings: [finding] })] });
        const result = run(request);
        assert.equal(result.status, 1, result.stderr);
        const report = JSON.parse(result.stdout);
        assert.equal(report.coverage[1].reason, 'scope-mismatch');
        assert.deepEqual(report.findings, []);
        const sarif = run(request, '--sarif');
        assert.equal(sarif.status, 2, sarif.stderr);
        assert.equal(sarif.stdout, '');
    }
});

test('unexpected or repeated results cannot disguise which planned units were reviewed', () => {
    const duplicate = reconcileAudit(input({ results: [evidence({ id: secretUnit.id }), evidence(), evidence()] }));
    assert.equal(duplicate.status, 'incomplete');
    assert.equal(duplicate.coverage[1].reason, 'duplicate-results');
    const mixed = reconcileAudit(input({ results: [...input().results, evidence({ id: 'outside-scope' }), null] }));
    assert.equal(mixed.status, 'incomplete');
    assert.deepEqual(mixed.errors, ['Result has no expected unit.']);
    assert.equal(mixed.coverage.length, 2);
});

test('scanner failures and unsupported environments stay incomplete while native finding codes retain coverage', () => {
    for (const outcome of ['failed', 'unsupported', 'not-run']) {
        const submitted = { ...scanner, outcome, exitCode: 23, rawOutput: 'must not be copied' };
        const report = reconcileAudit(input({ results: [evidence({ id: secretUnit.id, scanner: submitted }), evidence()] }));
        assert.equal(report.status, 'incomplete');
        assert.equal(report.coverage[0].reason, 'scanner-incomplete');
        assert.equal(report.coverage[0].scanner.outcome, outcome);
        assert.equal(Object.hasOwn(report.coverage[0].scanner, 'rawOutput'), false);
    }

    const findingsScanner = { ...scanner, outcome: 'findings', exitCode: 1 };
    const scanResult = evidence({ id: secretUnit.id, scanner: findingsScanner });
    const missing = run(input({ results: [scanResult, evidence()] }));
    assert.equal(missing.status, 1, missing.stderr);
    assert.equal(JSON.parse(missing.stdout).coverage[0].reason, 'missing-scanner-findings');
    assert.equal(run(input({ results: [scanResult, evidence()] }), '--sarif').stdout, '');

    const rejected = { ...finding, rule: 'D2.scanner-candidate', disposition: 'rejected' };
    const report = reconcileAudit(input({ results: [{ ...scanResult, findings: [rejected] }, evidence()] }));
    assert.equal(report.status, 'complete');
    assert.equal(report.coverage[0].scanner.exitCode, 1);
    assert.equal(report.findings[0].disposition, 'rejected');
    assert.equal(exportSarif(report).runs[0].properties.omittedFindings, 1);

    const invalid = reconcileAudit(input({ results: [evidence({ id: secretUnit.id, scanner: { outcome: 'unknown' } }), evidence()] }));
    assert.equal(invalid.coverage[0].reason, 'invalid-scanner-metadata');
});

test('planned scanner evidence cannot be substituted with a manual result', () => {
    const noScanner = input({ results: [evidence({ id: secretUnit.id, scanner: undefined }), evidence()] });
    const result = run(noScanner);
    assert.equal(result.status, 1, result.stderr);
    assert.equal(JSON.parse(result.stdout).coverage[0].reason, 'missing-scanner-metadata');
    const noExport = run(noScanner, '--sarif');
    assert.equal(noExport.status, 2, noExport.stderr);
    assert.equal(noExport.stdout, '');

    const manualUnit = { ...secretUnit, evidenceKind: 'review', scope: 'Bounded filenames-only review' };
    const manual = input({
        plan: { ...input().plan, units: [manualUnit, sourceUnit] },
        results: [evidence({ ...manualUnit, scanner: undefined }), evidence()]
    });
    assert.equal(reconcileAudit(manual).status, 'complete');
});

test('only incomplete scanner observations can preserve metadata without a native exit code', () => {
    for (const outcome of ['failed', 'unsupported', 'not-run', 'findings', 'no-findings']) {
        for (const exitCode of [undefined, null, '0']) {
            const submitted = { ...scanner, outcome, exitCode };
            const request = input({ results: [evidence({ id: secretUnit.id, scanner: submitted }), evidence()] });
            const result = run(request);
            assert.equal(result.status, 1, result.stderr);
            const [coverage] = JSON.parse(result.stdout).coverage;
            const isIncompleteOutcome = ['failed', 'unsupported', 'not-run'].includes(outcome);
            if (isIncompleteOutcome && exitCode !== '0') {
                assert.equal(coverage.reason, 'scanner-incomplete');
                const expected = exitCode === undefined ? { name: scanner.name, version: scanner.version, outcome } : submitted;
                assert.deepEqual(coverage.scanner, expected);
            } else {
                assert.equal(coverage.reason, 'invalid-scanner-metadata');
                assert.equal(coverage.scanner, undefined);
            }
        }
    }
});

test('a scanner that never started can report missing version and exit status without claiming coverage', () => {
    const submitted = { name: scanner.name, outcome: 'not-run' };
    const request = input({ results: [evidence({ id: secretUnit.id, scanner: submitted }), evidence()] });
    const result = run(request);
    assert.equal(result.status, 1, result.stderr);
    const [coverage] = JSON.parse(result.stdout).coverage;
    assert.equal(coverage.reason, 'scanner-incomplete');
    assert.deepEqual(coverage.scanner, submitted);

    const invalid = reconcileAudit(input({ results: [evidence({ id: secretUnit.id, scanner: { ...submitted, outcome: 'no-findings', exitCode: 0 } })] }));
    assert.equal(invalid.coverage[0].reason, 'invalid-scanner-metadata');
});

test('contradictory scanner claims keep valid candidates visible without establishing coverage', () => {
    const candidate = { ...finding, rule: 'D2.scanner-candidate' };
    const request = input({ results: [evidence({ id: secretUnit.id, findings: [candidate] }), evidence()] });
    const result = run(request);
    assert.equal(result.status, 1, result.stderr);
    const report = JSON.parse(result.stdout);
    assert.equal(report.coverage[0].reason, 'contradictory-scanner-findings');
    assert.deepEqual(
        report.findings.map(record => record.rule),
        [candidate.rule]
    );
    const exportResult = run(request, '--sarif');
    assert.equal(exportResult.status, 2, exportResult.stderr);
    assert.equal(exportResult.stdout, '');

    const separateReview = input({ results: [evidence({ id: secretUnit.id }), evidence({ findings: [finding] })] });
    const control = run(separateReview, '--sarif');
    assert.equal(control.status, 0, control.stderr);
    assert.deepEqual(
        JSON.parse(control.stdout).runs[0].results.map(record => record.ruleId),
        [finding.rule]
    );
});

test('a reviewed result requires an evidence reference and validated dispositions require a verdict reference', () => {
    const cases = [
        [{ evidenceRef: undefined }, 'invalid-evidence'],
        [{ evidenceRef: 'not a reference' }, 'invalid-evidence'],
        [{ findings: undefined }, 'invalid-evidence'],
        [{ findings: [{ ...finding, validationRef: undefined }] }, 'invalid-evidence'],
        [{ target: '' }, 'invalid-identity'],
        [{ status: 'unreviewed' }, 'reported-unreviewed']
    ];
    for (const [patch, reason] of cases) {
        const report = reconcileAudit(input({ results: [evidence({ id: secretUnit.id }), evidence(patch)] }));
        assert.equal(report.status, 'incomplete');
        assert.equal(report.coverage[1].reason, reason);
    }
});

test('incomplete review retains well-formed findings from the same current result', () => {
    const request = input({ results: [evidence({ id: secretUnit.id }), evidence({ findings: [finding, { rule: 'incomplete' }] })] });
    const result = run(request);
    assert.equal(result.status, 1, result.stderr);
    const report = JSON.parse(result.stdout);
    assert.equal(report.coverage[1].reason, 'invalid-evidence');
    assert.deepEqual(
        report.findings.map(record => [record.rule, record.disposition]),
        [[finding.rule, 'confirmed']]
    );
    assert.equal(run(request, '--sarif').stdout, '');
});

test('malformed UTF-8 cannot silently change a finding location', () => {
    const source = { ...finding, path: 'fixtures/café.js' };
    const request = input({ results: [evidence({ id: secretUnit.id }), evidence({ findings: [source] })] });
    const original = run(request, '--sarif');
    assert.equal(original.status, 0, original.stderr);
    assert.match(original.stdout, /caf%C3%A9\.js/);

    const bytes = Buffer.from(JSON.stringify(request));
    const start = bytes.indexOf(Buffer.from('é'));
    assert.ok(start > 0);
    bytes[start] = 255;
    for (const args of [[], ['--sarif']]) {
        const result = run(bytes, ...args);
        assert.equal(result.status, 2, result.stderr);
        assert.equal(result.stdout, '');
        assert.match(result.stderr, /Invalid audit evidence JSON/);
    }
});

test('advisory history keeps current severity and follows a finding when its line changes', () => {
    const withFinding = (record, prior) => input({ results: [evidence({ id: secretUnit.id }), evidence({ findings: [record] })], prior });
    const prior = reconcileAudit(withFinding(finding));
    const report = reconcileAudit(withFinding({ ...finding, line: 27, severity: 'high' }, prior));
    const current = report.findings[0];
    assert.equal(report.history, 'compared');
    assert.equal(current.id, prior.findings[0].id);
    assert.equal(current.history, 'previously-reported');
    assert.equal(current.previousSeverity, 'medium');
    assert.equal(current.severity, 'high');
    assert.equal(current.line, 27);
    const different = reconcileAudit(withFinding({ ...finding, anchor: 'otherSymbol' }, prior));
    assert.equal(different.findings[0].history, 'new');
});

test('partial, wrong-scope, stale-policy and invalid history never changes a current finding', () => {
    const request = input({ results: [evidence({ id: secretUnit.id }), evidence({ findings: [finding] })] });
    const prior = reconcileAudit(request);
    const variants = [
        { status: 'incomplete' },
        { scopeKey: 'other/full' },
        { policy: 'other-policy' },
        { coverage: [{ ...prior.coverage[0], status: 'unreviewed' }, prior.coverage[1]] },
        { errors: ['Invalid evidence'] },
        { findings: [{ id: 'broken' }] },
        { findings: [prior.findings[0], prior.findings[0]] }
    ];
    for (const patch of variants) {
        const current = reconcileAudit({ ...request, prior: { ...prior, ...patch } });
        assert.equal(current.history, 'unavailable');
        assert.deepEqual(current.findings, prior.findings);
        assert.equal(current.status, 'complete');
    }
});

test('a large complete CLI report can round-trip through compact history without changing current findings', () => {
    const records = Array.from({ length: 2000 }, (_, index) => ({
        ...finding,
        path: `src/${'foldername/'.repeat(23)}entry.js`,
        anchor: `${'a'.repeat(72)}.${index}`
    }));
    records[1] = { ...records[1], disposition: 'rejected' };
    const previous = run(input({ results: [evidence({ id: secretUnit.id }), evidence({ findings: records })] }));
    assert.equal(previous.status, 0, previous.error?.message ?? previous.stderr);
    const report = JSON.parse(previous.stdout);
    assert.equal(report.findings.length, 2000);
    assert.ok(Buffer.byteLength(JSON.stringify(report)) > 1024 * 1024, 'Even compact full output exceeds the audit request limit');

    const projected = run(previous.stdout, '--history');
    assert.equal(projected.status, 0, projected.stderr);
    const prior = JSON.parse(projected.stdout);
    assert.equal(prior.findings.length, 1999);
    assert.deepEqual(prior.findings[0], { id: report.findings[0].id, severity: 'medium', disposition: 'confirmed' });
    assert.doesNotMatch(projected.stdout, /validation\/report-1|foldername|Introduced commits/);

    const currentFinding = { ...records[0], line: 27, severity: 'high' };
    const current = run(input({ results: [evidence({ id: secretUnit.id }), evidence({ findings: [currentFinding] })], prior }));
    assert.equal(current.status, 0, current.stderr);
    const currentReport = JSON.parse(current.stdout);
    assert.equal(currentReport.history, 'compared');
    assert.deepEqual(currentReport.findings, [
        { ...report.findings[0], line: 27, severity: 'high', previousSeverity: 'medium', history: 'previously-reported' }
    ]);
});

test('history projection rejects incomplete or malformed reports and keeps its input bounded', () => {
    const request = input({ results: [evidence({ id: secretUnit.id }), evidence({ findings: [finding] })] });
    const report = reconcileAudit(request);
    const rejected = [
        { request: { ...report, status: 'incomplete' }, reason: /valid complete evidence report/ },
        { request: { ...report, target: undefined }, reason: /valid complete evidence report/ },
        { request: { ...report, coverage: [report.coverage[1]] }, reason: /valid complete evidence report/ },
        { request: { ...report, coverage: [{ ...report.coverage[0], status: 'unreviewed' }, report.coverage[1]] }, reason: /valid complete evidence report/ },
        { request: { ...report, errors: ['Invalid evidence'] }, reason: /valid complete evidence report/ },
        { request: { ...report, policy: undefined }, reason: /valid complete evidence report/ },
        { request: { ...report, findings: [report.findings[0], report.findings[0]] }, reason: /valid complete evidence report/ },
        { request: 'x'.repeat(4 * 1024 * 1024 + 1), reason: /exceeds 4 MiB/ }
    ];
    for (const example of rejected) {
        const result = run(example.request, '--history');
        assert.equal(result.status, 2, result.error?.message ?? result.stderr);
        assert.equal(result.stdout, '');
        assert.match(result.stderr, example.reason);
    }
});

test('full audit history requires completed scanner evidence and valid findings for reviewed units', () => {
    const scanFinding = { ...finding, rule: 'D2.scanner-candidate', disposition: 'rejected' };
    const completedScan = { ...scanner, outcome: 'findings', exitCode: 1 };
    const request = input({ results: [evidence({ id: secretUnit.id, scanner: completedScan, findings: [scanFinding] }), evidence({ findings: [finding] })] });
    const report = reconcileAudit(request);
    assert.equal(run(report, '--history').status, 0);
    assert.equal(reconcileAudit({ ...request, prior: report }).history, 'compared');

    const [scanCoverage, sourceCoverage] = report.coverage;
    const scanVariants = [
        { scanner: undefined },
        { scanner: { name: scanner.name, outcome: 'not-run' } },
        { scanner: { ...completedScan, version: undefined } },
        { scanner: { ...completedScan, exitCode: undefined } },
        { scanner },
        { reason: 'scanner-incomplete' },
        { omittedFindings: 1 }
    ];
    const priorVariants = scanVariants.map(patch => ({ ...report, coverage: [{ ...scanCoverage, ...patch }, sourceCoverage] }));
    priorVariants.push(
        { ...report, findings: report.findings.filter(item => item.unitId !== secretUnit.id) },
        { ...report, findings: report.findings.map(item => ({ ...item, unitId: 'unplanned' })) },
        { ...report, findings: report.findings.map(item => ({ ...item, validationRef: undefined })) }
    );
    for (const prior of priorVariants) {
        const projected = run(prior, '--history');
        assert.ifError(projected.error);
        assert.equal(projected.status, 2);
        assert.equal(projected.stdout, '');
        assert.match(projected.stderr, /valid complete evidence report/);

        const current = reconcileAudit({ ...request, prior });
        assert.equal(current.history, 'unavailable');
        assert.equal(current.status, 'complete');
        assert.deepEqual(current.findings, report.findings);
    }
});

test('inconsistent duplicate finding identities remain visible and prevent SARIF export', () => {
    const report = reconcileAudit(input({ results: [evidence({ id: secretUnit.id }), evidence({ findings: [finding, { ...finding, severity: 'high' }] })] }));
    assert.equal(report.findings.length, 2);
    assert.equal(report.status, 'incomplete');
    assert.match(report.errors[0], /duplicate identity/);
    assert.throws(() => exportSarif(report), /requires a complete evidence report/);
});

test('single-unit and aggregate finding overflow preserve bounded findings and independent coverage', () => {
    const makeFindings = (prefix, count) =>
        Array.from({ length: count }, (_, index) => ({ rule: 'fixture-rule', anchor: `${prefix}.${index}`, severity: 'low', disposition: 'needs-validation' }));
    const otherUnit = { id: 'other', domain: 'D6', scope: 'Client controls', evidenceKind: 'review' };
    const buildRequest = (scanCount, reviewCount) =>
        input({
            plan: { ...input().plan, units: [secretUnit, sourceUnit, otherUnit] },
            results: [
                evidence({ ...otherUnit }),
                evidence({ findings: makeFindings('source', reviewCount) }),
                evidence({ id: secretUnit.id, scanner: { ...scanner, outcome: 'findings' }, findings: makeFindings('scan', scanCount) })
            ]
        });

    for (const { atLimit, overLimit, truncated } of [
        { atLimit: [1000, 1000], overLimit: [1000, 1001], truncated: sourceUnit.id },
        { atLimit: [2000, 0], overLimit: [2001, 0], truncated: secretUnit.id }
    ]) {
        const control = run(buildRequest(...atLimit));
        assert.equal(control.status, 0, control.stderr);
        assert.equal(JSON.parse(control.stdout).findings.length, 2000);

        const request = buildRequest(...overLimit);
        const result = run(request);
        assert.equal(result.status, 1, result.stderr);
        const report = JSON.parse(result.stdout);
        assert.equal(report.status, 'incomplete');
        assert.deepEqual(
            report.coverage.map(unit => [unit.id, unit.status]),
            [secretUnit, sourceUnit, otherUnit].map(unit => [unit.id, unit.id === truncated ? 'unreviewed' : 'reviewed'])
        );
        const unit = report.coverage.find(unit => unit.id === truncated);
        assert.equal(unit.reason, 'finding-limit');
        assert.equal(unit.omittedFindings, 1);
        assert.deepEqual(report.findings, JSON.parse(control.stdout).findings);
        const refused = run(request, '--sarif');
        assert.equal(refused.status, 2, refused.stderr);
        assert.equal(refused.stdout, '');
    }
});

test('SARIF exports only validated source metadata and uses stable relative URIs and fingerprints', () => {
    const records = [
        { ...finding, rawMessage: 'DO NOT COPY THIS' },
        { ...finding, anchor: 'conditional', disposition: 'needs-validation', validationRef: undefined },
        { ...finding, anchor: 'host', path: undefined, line: undefined },
        { ...finding, anchor: 'rejected', disposition: 'rejected' }
    ];
    const request = input({ results: [evidence({ id: secretUnit.id }), evidence({ findings: records })] });
    const result = run(request, '--sarif');
    assert.equal(result.status, 0, result.stderr);
    assert.doesNotMatch(result.stdout, /DO NOT COPY THIS|validation\/report-1|Introduced commits/);
    const sarif = JSON.parse(result.stdout);
    assert.equal(sarif.version, '2.1.0');
    const [exported] = sarif.runs[0].results;
    assert.equal(sarif.runs[0].results.length, 1);
    assert.equal(sarif.runs[0].properties.omittedFindings, 3);
    assert.deepEqual(exported.locations[0].physicalLocation, {
        artifactLocation: { uri: 'src/customer%20records%20%231.js' },
        region: { startLine: 9 }
    });
    const match = reconcileAudit(request).findings[0];
    assert.equal(exported.partialFingerprints['easyClaudeFinding/v1'], match.id);
});

test('unsafe source locations and incomplete reports never become SARIF alerts', () => {
    for (const unsafe of ['../file', '/root/file', 'C:\\file', 'example/../file', 'https://invalid/file', 'dir//file']) {
        const request = input({ results: [evidence({ id: secretUnit.id }), evidence({ findings: [{ ...finding, path: unsafe }] })] });
        assert.equal(reconcileAudit(request).coverage[1].reason, 'invalid-evidence', unsafe);
        const result = run(request, '--sarif');
        assert.equal(result.status, 2, unsafe);
        assert.equal(result.stdout, '', unsafe);
    }
});

test('CLI rejects invalid envelopes, absent secret coverage and oversize input without echoing it', () => {
    const invalidInputs = [
        { request: 'UNTRUSTED TEXT {', diagnostic: /Invalid audit evidence JSON/ },
        { request: 'x'.repeat(1024 * 1024 + 1), diagnostic: /exceeds 1 MiB/ },
        { request: input({ schemaVersion: 99 }), diagnostic: /Expected version 1/ },
        { request: input({ plan: { ...input().plan, units: [sourceUnit] } }), diagnostic: /applicable D2/ },
        { request: input({ plan: { ...input().plan, units: [secretUnit, secretUnit] } }), diagnostic: /unique units/ }
    ];
    for (const { request, diagnostic } of invalidInputs) {
        const result = run(request);
        assert.equal(result.status, 2, result.error?.message ?? result.stderr);
        assert.match(result.stderr, diagnostic);
        assert.doesNotMatch(result.stderr, /UNTRUSTED TEXT/);
        assert.equal(result.stdout, '');
    }
});
