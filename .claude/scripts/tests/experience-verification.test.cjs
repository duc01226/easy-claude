'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const {
    assessUiEvidence,
    UI_EVIDENCE_LIMITS,
    canPromoteBaseline,
    classifyBaselineComparison,
    deriveReviewStatus,
    hasExplicitAcceptance,
    validateEvidenceRecord
} = require('../lib/experience-verification.cjs');

function applicable(overrides = {}) {
    return {
        schemaVersion: 1,
        reviewId: 'review-001',
        surfaceId: 'checkout',
        mode: 'baseline',
        applicability: 'APPLICABLE',
        purpose: 'A buyer can complete checkout and see the resulting confirmation.',
        execution: { method: 'configured-runner', entryPoint: 'checkout journey', command: 'tool run checkout' },
        conditions: { platform: 'test-host', identity: 'run-001', fixture: 'valid-buyer' },
        observations: [{ id: 'obs-001', summary: 'The confirmation appeared after the final action.', evidenceRefs: ['evidence/obs-001'] }],
        judgments: [
            { id: 'j-001', result: 'PASS', summary: 'The observed journey served its stated purpose.', evidenceRefs: ['evidence/obs-001'], confidence: 87 }
        ],
        limitations: ['Only the configured happy path was exercised.'],
        ...overrides
    };
}

function accepted() {
    return applicable({
        acceptance: {
            status: 'HUMAN-ACCEPTED',
            acceptedBy: 'owner',
            acceptedAt: '2026-09-07T10:00:00Z',
            intentRef: 'spec/checkout',
            evidenceRefs: ['evidence/obs-001'],
            scope: 'Checkout'
        }
    });
}

test('TC-EXP-009: malformed acceptance never reports human acceptance', () => {
    for (const [field, values] of Object.entries({
        acceptedBy: ['', ' owner', null],
        intentRef: ['', 'spec\nref'],
        evidenceRefs: [[null], [''], []],
        scope: ['', 'scope '],
        acceptedAt: ['invalid'],
        status: ['APPROVED'],
        residualRisk: ['']
    })) {
        for (const value of values) {
            const record = accepted();
            record.acceptance[field] = value;
            assert.equal(hasExplicitAcceptance(record), false, field);
            assert.equal(deriveReviewStatus(record), 'ACCEPTANCE-PENDING', field);
            assert.equal(validateEvidenceRecord(record).valid, false, field);
            assert.equal(canPromoteBaseline(record).allowed, false, field);
        }
    }
    assert.equal(hasExplicitAcceptance(null), false);
    assert.equal(hasExplicitAcceptance(applicable()), false);
    assert.equal(hasExplicitAcceptance(accepted()), true);
    assert.equal(deriveReviewStatus(accepted()), 'HUMAN-ACCEPTED');
});

test('TC-EXP-010: each required evidence field has a sole-invalid rejection oracle', () => {
    const cases = [
        [
            'execution.method',
            record => {
                delete record.execution.method;
            },
            'execution.method must be a bounded printable string'
        ],
        [
            'judgments[0].evidenceRefs',
            record => {
                delete record.judgments[0].evidenceRefs;
            },
            'judgments[0].evidenceRefs must be a non-empty array with at most 32 items'
        ],
        [
            'acceptance.acceptedBy',
            record => {
                delete record.acceptance.acceptedBy;
            },
            'acceptance.acceptedBy must be a bounded printable string'
        ]
    ];
    for (const [field, invalidate, error] of cases) {
        const record = accepted();
        assert.deepEqual(validateEvidenceRecord(record), { valid: true, errors: [], status: 'HUMAN-ACCEPTED' });
        invalidate(record);
        assert.deepEqual(validateEvidenceRecord(record), { valid: false, errors: [error], status: 'INVALID-RECORD' }, field);
        assert.equal(canPromoteBaseline(record).allowed, false, field);
    }
});

test('TC-EXP-011: real CLI dispatch preserves evidence and reports structured outcomes', t => {
    const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'experience-cli-'));
    t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));
    const sentinel = path.join(cwd, 'accepted-baseline.json');
    const bytes = '{"accepted":"unchanged"}\n';
    fs.writeFileSync(sentinel, bytes);
    const run = (args, input) =>
        spawnSync(process.execPath, [path.resolve(__dirname, '../lib/experience-verification.cjs'), ...args], {
            cwd,
            input,
            encoding: 'utf8',
            timeout: 10000,
            windowsHide: true
        });
    for (const [command, input, expected] of [
        [
            'compare',
            { baselineExists: true, comparison: 'MATCH' },
            { decision: 'NO-REGRESSION', requiresAcceptance: false, action: 'retain the accepted baseline' }
        ],
        ['promote', accepted(), { allowed: true, reasons: [], status: 'HUMAN-ACCEPTED' }],
        ['promote', applicable(), { allowed: false, reasons: ['explicit HUMAN-ACCEPTED record is required'], status: 'ACCEPTANCE-PENDING' }],
        ['validate', accepted(), { valid: true, errors: [], status: 'HUMAN-ACCEPTED' }]
    ]) {
        const result = run([command], JSON.stringify(input));
        assert.ifError(result.error);
        assert.equal(result.status, 0, result.stderr);
        assert.equal(result.stderr, '');
        assert.deepEqual(JSON.parse(result.stdout), expected);
        assert.equal(result.stdout, `${JSON.stringify(expected)}\n`);
    }
    for (const [args, input, diagnostic] of [
        [['validate'], '{', /Experience verification failed:/],
        [['unknown'], '{}', /Use validate\|promote\|compare/],
        [['compare', 'extra'], '{}', /Use validate\|promote\|compare/],
        [['compare'], '{}', /baselineExists must be boolean/]
    ]) {
        const result = run(args, input);
        assert.ifError(result.error);
        assert.equal(result.status, 2);
        assert.equal(result.stdout, '');
        assert.match(result.stderr, diagnostic);
    }
    assert.deepEqual(fs.readdirSync(cwd), ['accepted-baseline.json']);
    assert.equal(fs.readFileSync(sentinel, 'utf8'), bytes);
});

test('TC-EXP-001: observed and judged evidence remains acceptance-pending', () => {
    const record = applicable();
    assert.equal(validateEvidenceRecord(record).valid, true);
    assert.equal(deriveReviewStatus(record), 'ACCEPTANCE-PENDING');
    assert.equal(canPromoteBaseline(record).allowed, false);
});

test('TC-EXP-002: a screenshot or boolean cannot impersonate human acceptance', () => {
    const record = applicable({ acceptance: { accepted: true, evidenceRefs: ['evidence/obs-001'] } });
    const result = validateEvidenceRecord(record);
    assert.equal(result.valid, false);
    assert.match(result.errors.join('\n'), /acceptance\.status/);
});

test('TC-EXP-003: explicit acceptance permits a passing baseline', () => {
    const record = applicable({
        acceptance: {
            status: 'HUMAN-ACCEPTED',
            acceptedBy: 'product-owner',
            acceptedAt: '2026-09-07T10:00:00Z',
            intentRef: 'spec/checkout#confirmation',
            evidenceRefs: ['evidence/obs-001'],
            scope: 'Happy-path checkout confirmation'
        }
    });
    assert.equal(validateEvidenceRecord(record).valid, true);
    assert.equal(deriveReviewStatus(record), 'HUMAN-ACCEPTED');
    assert.deepEqual(canPromoteBaseline(record), { allowed: true, reasons: [], status: 'HUMAN-ACCEPTED' });
});

test('TC-EXP-004: non-applicable and blocked surfaces require a reason and evidence', () => {
    const notApplicable = applicable({
        applicability: 'NOT-APPLICABLE',
        reason: 'This project has no user-facing surface.',
        evidenceRefs: ['config/project.json'],
        execution: undefined,
        conditions: undefined,
        observations: [],
        judgments: []
    });
    const blocked = applicable({
        applicability: 'ENVIRONMENT-BLOCKED',
        reason: 'The required device is unavailable.',
        evidenceRefs: ['runner/log.txt'],
        execution: undefined,
        conditions: undefined,
        observations: [],
        judgments: []
    });
    assert.equal(validateEvidenceRecord(notApplicable).status, 'NOT-APPLICABLE');
    assert.equal(validateEvidenceRecord(blocked).status, 'ENVIRONMENT-BLOCKED');
    assert.equal(canPromoteBaseline(blocked).allowed, false);
});

test('TC-EXP-005: missing observation is unverified rather than successful', () => {
    const record = applicable({ observations: [] });
    const result = validateEvidenceRecord(record);
    assert.equal(result.valid, false);
    assert.equal(result.status, 'INVALID-RECORD');
    assert.equal(deriveReviewStatus({ ...record, observations: [] }), 'UNVERIFIED');
});

test('TC-EXP-004: optional judgments on non-applicable records never crash promotion', () => {
    for (const applicability of ['NOT-APPLICABLE', 'ENVIRONMENT-BLOCKED']) {
        const record = applicable({
            applicability,
            reason: 'No observable surface is available.',
            evidenceRefs: ['config/project.json'],
            observations: undefined,
            judgments: undefined
        });
        assert.equal(validateEvidenceRecord(record).valid, true);
        const result = canPromoteBaseline(record);
        assert.equal(result.allowed, false);
        assert.equal(result.status, applicability);
        assert.ok(result.reasons.includes('only an applicable surface can promote a baseline'));
    }
});

test('TC-EXP-005: malformed judgments produce structured invalid evidence, never acceptance', () => {
    for (const judgment of [null, false, 'PASS', [], {}, { result: 'UNKNOWN' }]) {
        for (const acceptance of [
            undefined,
            {
                status: 'HUMAN-ACCEPTED',
                acceptedBy: 'owner',
                acceptedAt: '2026-09-07T10:00:00Z',
                intentRef: 'spec/checkout',
                evidenceRefs: ['evidence/obs-001'],
                scope: 'Checkout'
            }
        ]) {
            const record = applicable({ judgments: [judgment], acceptance });
            const validation = validateEvidenceRecord(record);
            assert.equal(validation.valid, false);
            assert.equal(validation.status, 'INVALID-RECORD');
            assert.ok(validation.errors.some(error => error.startsWith('judgments[0]')));
            assert.equal(deriveReviewStatus(record), 'INVALID-RECORD');
            assert.equal(canPromoteBaseline(record).allowed, false);
        }
    }
});

test('TC-EXP-006: known-invalid conditions cannot establish a clean or candidate baseline', () => {
    for (const comparison of ['MATCH', 'DIFFERENCE', 'INCOMPARABLE']) {
        for (const baselineExists of [true, false]) {
            const result = classifyBaselineComparison({ baselineExists, comparison, testCondition: 'INVALID' });
            assert.equal(result.decision, 'TEST-CONDITION-INVALID');
            assert.equal(result.requiresAcceptance, false);
        }
    }
    assert.equal(classifyBaselineComparison({ baselineExists: true, comparison: 'MATCH', testCondition: 'VALID' }).decision, 'NO-REGRESSION');
    for (const baselineExists of [true, false]) {
        for (const reviewStatus of ['ENVIRONMENT-BLOCKED', 'UNVERIFIED', 'NOT-APPLICABLE', 'INVALID-RECORD']) {
            assert.equal(
                classifyBaselineComparison({ baselineExists, comparison: 'MATCH', testCondition: 'INVALID', reviewStatus }).decision,
                reviewStatus === 'INVALID-RECORD' ? 'UNVERIFIED' : reviewStatus
            );
        }
        for (const environmentBlocked of [true, false]) {
            assert.equal(
                classifyBaselineComparison({ baselineExists, comparison: 'NOT-RUN', testCondition: 'INVALID', environmentBlocked }).decision,
                environmentBlocked ? 'ENVIRONMENT-BLOCKED' : 'UNVERIFIED'
            );
        }
    }
});

test('TC-EXP-006: comparison decisions preserve expectations and require deliberate change acceptance', () => {
    assert.equal(classifyBaselineComparison({ baselineExists: false }).decision, 'CANDIDATE-BASELINE-PENDING-ACCEPTANCE');
    assert.equal(classifyBaselineComparison({ baselineExists: false, reviewStatus: 'NOT-APPLICABLE' }).decision, 'NOT-APPLICABLE');
    assert.equal(classifyBaselineComparison({ baselineExists: true, reviewStatus: 'INVALID-RECORD' }).decision, 'UNVERIFIED');
    assert.equal(classifyBaselineComparison({ baselineExists: true, comparison: 'DIFFERENCE', intent: 'UNCHANGED' }).decision, 'POTENTIAL-REGRESSION');
    assert.equal(
        classifyBaselineComparison({ baselineExists: true, comparison: 'DIFFERENCE', intent: 'INTENDED' }).decision,
        'INTENDED-CHANGE-PENDING-ACCEPTANCE'
    );
    assert.equal(classifyBaselineComparison({ baselineExists: true, comparison: 'DIFFERENCE', testCondition: 'INVALID' }).decision, 'TEST-CONDITION-INVALID');
    assert.equal(classifyBaselineComparison({ baselineExists: true, comparison: 'NOT-RUN', environmentBlocked: true }).decision, 'ENVIRONMENT-BLOCKED');
});

test('TC-EXP-007: a non-pass judgment cannot promote a full expected baseline', () => {
    const record = applicable({
        judgments: [{ id: 'j-001', result: 'PARTIAL', summary: 'Offline recovery was not verified.', evidenceRefs: ['evidence/obs-001'] }],
        acceptance: {
            status: 'HUMAN-ACCEPTED',
            acceptedBy: 'owner',
            acceptedAt: '2026-09-07T10:00:00Z',
            intentRef: 'spec/checkout#confirmation',
            evidenceRefs: ['evidence/obs-001'],
            scope: 'Happy-path confirmation only',
            residualRisk: 'Offline recovery remains unverified.'
        }
    });
    assert.equal(validateEvidenceRecord(record).valid, true);
    assert.equal(canPromoteBaseline(record).allowed, false);
});

test('TC-EXP-008: explicit acceptance must state the accepted scope', () => {
    const record = applicable({
        acceptance: {
            status: 'HUMAN-ACCEPTED',
            acceptedBy: 'owner',
            acceptedAt: '2026-09-07T10:00:00Z',
            intentRef: 'spec/checkout#confirmation',
            evidenceRefs: ['evidence/obs-001']
        }
    });
    const result = validateEvidenceRecord(record);
    assert.equal(result.valid, false);
    assert.match(result.errors.join('\n'), /acceptance\.scope/);
    assert.equal(deriveReviewStatus(record), 'ACCEPTANCE-PENDING');
});

// Runtime evidence reaches the reviewer (US-PCI-04, BR-PCI-07, BR-PCI-08).
const { renderPrEvidence } = require('../lib/experience-verification.cjs');

const TREE = 'a'.repeat(40);
const OLD_TREE = 'b'.repeat(40);

function reviewed(overrides = {}) {
    return applicable({
        candidateTree: TREE,
        featureMapEntries: ['US-CHK-01'],
        blockingCount: 0,
        captures: [
            { path: 'tmp/evidence/checkout/confirm.png', kind: 'screenshot', read: true, redacted: true },
            { path: 'tmp/evidence/checkout/unread.png', kind: 'screenshot', read: false, redacted: true },
            { path: 'tmp/evidence/checkout/raw.webm', kind: 'video', read: true, redacted: false },
            { path: 'tmp/evidence/checkout/console.log', kind: 'log', read: true, redacted: true }
        ],
        ...overrides
    });
}

test('TC-PCI-078: a matching runtime review becomes PR text with no local-only path', () => {
    const result = renderPrEvidence({ candidateTree: TREE, observableChange: true, records: [reviewed()] });
    assert.equal(result.status, 'MATCHED');
    assert.match(result.markdown, /^### Runtime evidence/);
    assert.match(result.markdown, /\| checkout \| .* \| ACCEPTANCE-PENDING \| 1 PASS \| US-CHK-01 \|/);
    assert.match(result.markdown, /BLOCKING findings: 0/);
    assert.match(result.markdown, /Acceptance: ACCEPTANCE-PENDING/);
    assert.match(result.markdown, /not a human acceptance/);
    assert.doesNotMatch(result.markdown, /tmp\/|evidence\/obs-001/, 'PR text never links local-only evidence');
    assert.match(result.markdown, /0 attached after consent, 4 kept local-only/);
    assert.deepEqual(result.attachable, ['tmp/evidence/checkout/confirm.png'], 'only read, redacted images or video may be offered for attachment');
});

test('TC-PCI-079: missing or stale runtime evidence is stated, never omitted', () => {
    const missing = renderPrEvidence({ candidateTree: TREE, observableChange: true, reason: 'the local stack needs a licence key' });
    assert.equal(missing.status, 'MISSING');
    assert.match(missing.markdown, /No runtime evidence: the local stack needs a licence key\./);

    const stale = renderPrEvidence({ candidateTree: TREE, observableChange: true, records: [reviewed({ candidateTree: OLD_TREE })] });
    assert.equal(stale.status, 'STALE');
    assert.match(stale.markdown, /No runtime evidence: the runtime review covers tree `bbbbbbbbbbbb`, not this candidate `aaaaaaaaaaaa`/);
    assert.deepEqual(stale.attachable, [], 'stale captures are never offered');

    const untracked = renderPrEvidence({ candidateTree: TREE, observableChange: true, records: [applicable()] });
    assert.equal(untracked.status, 'STALE', 'a record without its tree cannot prove it covers this candidate');

    const invalid = renderPrEvidence({ candidateTree: TREE, observableChange: true, records: [reviewed({ captures: [{ path: 'x.png', kind: 'gif' }] })] });
    assert.equal(invalid.status, 'INVALID');
    assert.match(invalid.markdown, /1 runtime review record is invalid/);
});

test('TC-PCI-080: a change with no observable surface gets no runtime section', () => {
    const result = renderPrEvidence({ observableChange: false });
    assert.deepEqual(result, { status: 'NOT-OBSERVABLE', markdown: '', attachable: [] });
    assert.throws(() => renderPrEvidence({ candidateTree: TREE }), /observableChange must be boolean/);
    assert.throws(() => renderPrEvidence({ candidateTree: 'HEAD', observableChange: true }), /candidateTree/);
});

test('TC-PCI-081: attachments follow consent, and credential-shaped text is redacted', () => {
    const secret = `sk-${'x'.repeat(24)}`;
    const declined = renderPrEvidence({
        candidateTree: TREE,
        observableChange: true,
        records: [reviewed({ purpose: `Checkout with api_key=${secret} works.` })]
    });
    assert.ok(!declined.markdown.includes(secret), 'a credential in a record never reaches the PR body');
    assert.match(declined.markdown, /0 attached after consent, 4 kept local-only/);

    const approved = renderPrEvidence({
        candidateTree: TREE,
        observableChange: true,
        records: [reviewed(), reviewed({ surfaceId: 'admin', candidateTree: OLD_TREE })],
        attached: ['tmp/evidence/checkout/confirm.png', 'tmp/evidence/checkout/unread.png']
    });
    assert.match(approved.markdown, /1 attached after consent, 3 kept local-only/, 'an unread capture never counts as attached');
    assert.match(approved.markdown, /Omitted: 1 record\(s\) from another tree, 0 invalid record\(s\)/);
    assert.doesNotMatch(approved.markdown, /\| admin \|/);
});

test('reviewer fields are validated: tree id, BLOCKING count and capture flags', () => {
    const errors = validateEvidenceRecord(
        applicable({ candidateTree: 'HEAD', blockingCount: -1, captures: [{ path: 'a.png', kind: 'screenshot', read: 'yes' }] })
    ).errors.join('\n');
    assert.match(errors, /candidateTree must be the Git tree id/);
    assert.match(errors, /blockingCount must be a whole number/);
    assert.match(errors, /captures\[0\]\.read must say/);
    assert.match(errors, /captures\[0\]\.redacted must say/);
    assert.equal(validateEvidenceRecord(reviewed()).valid, true);
});

test('pr-evidence CLI renders the section from stdin', () => {
    const result = spawnSync(process.execPath, [path.resolve(__dirname, '..', 'lib', 'experience-verification.cjs'), 'pr-evidence'], {
        input: JSON.stringify({ candidateTree: TREE, observableChange: true, records: [reviewed()] }),
        encoding: 'utf8'
    });
    assert.equal(result.status, 0, result.stderr);
    assert.equal(JSON.parse(result.stdout).status, 'MATCHED');
});

test('TC-PCI-078: PR text hides local paths, escapes table and HTML characters, and counts a shared capture once', () => {
    const shared = { path: 'tmp/evidence/shared.png', kind: 'screenshot', read: true, redacted: true };
    const result = renderPrEvidence({
        candidateTree: TREE,
        observableChange: true,
        records: [
            reviewed({
                purpose: 'See tmp/evidence/run-1/report.md and C:\\Users\\dev\\AppData\\Local\\Temp\\shot.png | <img src=x onerror=alert(1)>',
                captures: [shared]
            }),
            reviewed({ surfaceId: 'admin', captures: [shared] })
        ]
    });
    assert.doesNotMatch(result.markdown, /tmp\/|Temp\\/, 'local-only paths never reach the PR body');
    assert.match(result.markdown, /\(local evidence\)/);
    assert.match(result.markdown, /\\\| &lt;img/, 'a pipe cannot split the row and raw HTML is not rendered');
    assert.match(result.markdown, /0 attached after consent, 1 kept local-only/);
    assert.deepEqual(result.attachable, ['tmp/evidence/shared.png']);
});

test('TC-PCI-078: acceptance is HUMAN-ACCEPTED only when a person accepted every exercised surface', () => {
    const acceptedRecord = reviewed({
        acceptance: {
            status: 'HUMAN-ACCEPTED',
            acceptedBy: 'owner',
            acceptedAt: '2026-11-17T10:00:00Z',
            intentRef: 'spec/checkout#confirmation',
            evidenceRefs: ['evidence/obs-001'],
            scope: 'Checkout confirmation'
        }
    });
    const notApplicable = {
        schemaVersion: 1,
        reviewId: 'review-002',
        surfaceId: 'api',
        mode: 'review',
        applicability: 'NOT-APPLICABLE',
        purpose: 'No API surface changed.',
        reason: 'The change touches no API route.',
        evidenceRefs: ['repo/routes'],
        candidateTree: TREE
    };
    const render = records => renderPrEvidence({ candidateTree: TREE, observableChange: true, records }).markdown;
    assert.match(render([acceptedRecord, notApplicable]), /Acceptance: HUMAN-ACCEPTED/);
    assert.match(render([acceptedRecord, reviewed({ surfaceId: 'admin' })]), /Acceptance: ACCEPTANCE-PENDING/);
    assert.match(render([notApplicable]), /Acceptance: NOT-APPLICABLE/, 'not-applicable rows alone never read as an acceptance');
    assert.equal(validateEvidenceRecord(reviewed({ featureMapEntries: [] })).valid, true, 'a review that drove no mapped feature is valid');
});

test('TC-PCI-086: an explicit user skip is recorded in place of runtime evidence, never silently', () => {
    const skipped = renderPrEvidence({
        candidateTree: TREE,
        observableChange: true,
        records: [reviewed()],
        skippedByUser: 'hotfix must ship tonight; see tmp/notes/why.md'
    });
    assert.equal(skipped.status, 'SKIPPED-BY-USER');
    assert.match(
        skipped.markdown,
        /^### Runtime evidence\n\nRuntime evidence: skipped at the user's request — hotfix must ship tonight; see \(local evidence\)\.\n$/
    );
    assert.deepEqual(skipped.attachable, [], 'a skip offers no capture for attachment');
    assert.throws(() => renderPrEvidence({ candidateTree: TREE, observableChange: true, skippedByUser: '  ' }), /user's reason/);
    assert.equal(
        renderPrEvidence({ observableChange: false, skippedByUser: 'docs only' }).status,
        'NOT-OBSERVABLE',
        'no observable surface still means no section'
    );
});

function uiRecord(overrides = {}) {
    return reviewed({ captures: [{ path: 'tmp/evidence/checkout/confirm.png', kind: 'screenshot', read: true, redacted: true }], ...overrides });
}

function unavailableUiRecord(overrides = {}) {
    return {
        schemaVersion: 1,
        reviewId: 'unavailable-ui',
        purpose: 'Review the changed checkout UI.',
        surfaceId: 'checkout',
        mode: 'review',
        candidateTree: TREE,
        applicability: 'ENVIRONMENT-BLOCKED',
        reason: 'runner unavailable',
        evidenceRefs: ['diagnostics'],
        blockingCount: 0,
        ...overrides
    };
}

function uiInput(overrides = {}) {
    return { uiChange: true, candidateTree: TREE, surfaceIds: ['checkout'], records: [uiRecord()], ...overrides };
}

test('TC-PCI-093: every required UI surface needs current inspected redacted screen evidence', () => {
    const input = uiInput();
    const original = JSON.stringify(input);
    const result = assessUiEvidence(input);
    assert.deepEqual(result, {
        status: 'COMPLETE',
        complete: true,
        canHandoff: true,
        reasons: [],
        surfaces: [{ surfaceId: 'checkout', status: 'COMPLETE', reasons: [] }]
    });
    assert.equal(JSON.stringify(input), original, 'assessment cannot accept or mutate evidence');
    assert.equal(hasExplicitAcceptance(input.records[0]), false, 'complete evidence is never human acceptance');
    const sha256 = 'c'.repeat(64);
    assert.equal(assessUiEvidence(uiInput({ candidateTree: sha256, records: [uiRecord({ candidateTree: sha256 })] })).status, 'COMPLETE');
    assert.equal(
        assessUiEvidence(uiInput({ records: [uiRecord({ candidateTree: OLD_TREE }), uiRecord()] })).status,
        'COMPLETE',
        'old evidence does not invalidate the sole current review'
    );
    assert.equal(
        assessUiEvidence(uiInput({ surfaceIds: ['checkout', 'profile'], records: [uiRecord(), uiRecord({ surfaceId: 'profile' })] })).status,
        'COMPLETE'
    );
    const incomplete = [
        [],
        [uiRecord({ candidateTree: OLD_TREE })],
        [uiRecord({ candidateTree: undefined })],
        [uiRecord({ captures: [] })],
        [uiRecord({ captures: [{ path: 'log', kind: 'log', read: true, redacted: true }] })],
        [uiRecord({ captures: [{ path: 'screen.webm', kind: 'video', read: true, redacted: true }] })],
        [uiRecord({ blockingCount: undefined })],
        [uiRecord({ schemaVersion: 99 })],
        [uiRecord(), uiRecord()],
        [uiRecord({ surfaceId: 'unrelated' })],
        [uiRecord({ captures: [{ path: 'screen', kind: 'screenshot', read: false, redacted: true }] })],
        [uiRecord({ captures: [{ path: 'screen', kind: 'screenshot', read: true, redacted: false }] })],
        [reviewed()], // one good screenshot cannot cover another unread screenshot
        ...['PARTIAL', 'NOT-VERIFIABLE'].map(result => [uiRecord({ judgments: [{ ...applicable().judgments[0], result }] })]),
        ...['NOT-APPLICABLE', 'ENVIRONMENT-BLOCKED'].map(applicability => [unavailableUiRecord({ applicability })])
    ];
    for (const records of incomplete) {
        const verdict = assessUiEvidence(uiInput({ records }));
        assert.equal(verdict.status, 'UNVERIFIED', JSON.stringify(records));
        assert.equal(verdict.complete, false);
        assert.equal(verdict.canHandoff, true, 'unavailable proof allows only an explicit unverified handoff');
        assert.ok(verdict.reasons.length > 0);
        if (records[0]?.applicability !== undefined && records[0].applicability !== 'APPLICABLE') {
            assert.equal(validateEvidenceRecord(records[0]).valid, true, 'blocked fixture reaches the real applicability boundary');
            assert.match(verdict.reasons[0], /required UI surface is (?:NOT-APPLICABLE|ENVIRONMENT-BLOCKED): runner unavailable/);
        }
    }
    assert.equal(assessUiEvidence(uiInput({ surfaceIds: ['checkout', 'profile'] })).status, 'UNVERIFIED', 'one surface never covers another');
});

test('TC-PCI-094: a known UI failure cannot be hidden by missing, duplicate or incomplete proof', () => {
    for (const failed of [
        uiRecord({ blockingCount: 1 }),
        uiRecord({ judgments: [{ ...applicable().judgments[0], result: 'FAIL' }] }),
        unavailableUiRecord({ blockingCount: 1 }),
        unavailableUiRecord({ applicability: 'NOT-APPLICABLE', blockingCount: 1 })
    ]) {
        assert.equal(validateEvidenceRecord(failed).valid, true, 'known-blocker fixtures must reach the real boundary');
        for (const records of [[failed], [uiRecord(), failed], [failed, uiRecord({ schemaVersion: 99 })]]) {
            const verdict = assessUiEvidence(uiInput({ surfaceIds: ['checkout', 'missing'], records }));
            assert.equal(verdict.status, 'FAILED');
            assert.equal(verdict.canHandoff, false);
            assert.equal(verdict.complete, false);
        }
    }
    for (const invalidFailed of [
        uiRecord({ schemaVersion: 99, blockingCount: 1 }),
        uiRecord({ schemaVersion: 99, judgments: [{ ...applicable().judgments[0], result: 'FAIL' }] })
    ]) {
        assert.equal(validateEvidenceRecord(invalidFailed).valid, false, 'the fixture is invalid on purpose');
        const verdict = assessUiEvidence(uiInput({ records: [invalidFailed] }));
        assert.equal(verdict.status, 'FAILED', 'an invalid record that declares a known failure fails closed');
        assert.equal(verdict.canHandoff, false);
        assert.equal(verdict.complete, false);
    }
    for (const applicability of ['ENVIRONMENT-BLOCKED', 'NOT-APPLICABLE']) {
        const unavailable = assessUiEvidence(uiInput({ records: [unavailableUiRecord({ applicability })] }));
        assert.equal(unavailable.status, 'UNVERIFIED', 'unavailable capability itself is not a defect');
        assert.equal(unavailable.canHandoff, true);
    }
    assert.equal(
        assessUiEvidence(uiInput({ records: [uiRecord({ candidateTree: OLD_TREE, blockingCount: 1 }), uiRecord()] })).status,
        'COMPLETE',
        'a failure from an older candidate is not a current verdict'
    );
});

test('TC-PCI-095: no-UI applicability needs an explicit inspected-scope reason', () => {
    const result = assessUiEvidence({ uiChange: false, reason: 'Only internal evidence tooling changed.' });
    assert.equal(result.status, 'NOT-APPLICABLE');
    assert.equal(result.complete, false);
    assert.equal(result.canHandoff, true);
    assert.deepEqual(result.surfaces, []);
    assert.equal(assessUiEvidence({ uiChange: false, reason: 'x'.repeat(4096) }).status, 'NOT-APPLICABLE');
    for (const reason of [undefined, '', ' ', ' padded', 'bad\nreason', 'x'.repeat(4097)])
        assert.throws(() => assessUiEvidence({ uiChange: false, reason }), /reason/);
});

test('UI assessment rejects malformed scope and bounds per-call work without narrowing it', () => {
    for (const value of [null, [], 'record']) assert.throws(() => assessUiEvidence(value), /input/);
    for (const uiChange of [undefined, 'true', 1]) assert.throws(() => assessUiEvidence({ uiChange }), /uiChange/);
    for (const candidateTree of [undefined, 'not-a-tree', 'A'.repeat(40), 'a'.repeat(41)])
        assert.throws(() => assessUiEvidence(uiInput({ candidateTree })), /candidateTree/);
    for (const surfaceIds of [
        undefined,
        [],
        ['checkout', 'checkout'],
        [''],
        [' padded'],
        ['x'.repeat(257)],
        [null],
        Array.from({ length: 65 }, (_, i) => `surface-${i}`)
    ]) {
        assert.throws(() => assessUiEvidence(uiInput({ surfaceIds })), /surfaceIds/);
    }
    for (const records of [null, {}, [null], [{}], [{ surfaceId: 1 }], Array(257).fill(uiRecord())])
        assert.throws(() => assessUiEvidence(uiInput({ records })), /record/i);
    const longId = 'x'.repeat(256);
    assert.equal(assessUiEvidence(uiInput({ surfaceIds: [longId], records: [uiRecord({ surfaceId: longId })] })).status, 'COMPLETE');
    const surfaceIds = Array.from({ length: UI_EVIDENCE_LIMITS.surfaces }, (_, i) => `surface-${i}`);
    const records = surfaceIds.map(surfaceId => uiRecord({ surfaceId }));
    assert.equal(assessUiEvidence(uiInput({ surfaceIds, records })).surfaces.length, 64);
    const padded = [uiRecord(), ...Array.from({ length: 255 }, (_, i) => uiRecord({ surfaceId: `other-${i}` }))];
    assert.equal(assessUiEvidence(uiInput({ records: padded })).status, 'COMPLETE');
    assert.equal(assessUiEvidence(uiInput({ records: undefined })).status, 'UNVERIFIED');
    for (const field of ['observations', 'judgments']) {
        const entry = applicable()[field][0];
        assert.equal(assessUiEvidence(uiInput({ records: [uiRecord({ [field]: Array(512).fill(entry) })] })).status, 'COMPLETE');
        const bounded = assessUiEvidence(uiInput({ records: [uiRecord({ [field]: Array(513).fill(entry) })] }));
        assert.equal(bounded.status, 'UNVERIFIED');
        assert.match(bounded.reasons.join(' '), /bound/);
    }
});

test('TC-PCI-093: ui-evidence CLI reports metadata and never writes or promotes a baseline', () => {
    const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'ui-evidence-'));
    try {
        const baseline = path.join(cwd, 'baseline.json');
        fs.writeFileSync(baseline, 'keep accepted baseline');
        for (const [input, expected] of [
            [uiInput(), 'COMPLETE'],
            [uiInput({ records: [] }), 'UNVERIFIED'],
            [uiInput({ records: [uiRecord({ blockingCount: 1 })] }), 'FAILED']
        ]) {
            const run = spawnSync(process.execPath, [path.resolve(__dirname, '../lib/experience-verification.cjs'), 'ui-evidence'], {
                cwd,
                input: JSON.stringify(input),
                encoding: 'utf8',
                windowsHide: true,
                timeout: 10000
            });
            assert.equal(run.status, 0, run.stderr);
            assert.equal(JSON.parse(run.stdout).status, expected);
            assert.equal(run.stderr, '');
        }
        const invalid = spawnSync(process.execPath, [path.resolve(__dirname, '../lib/experience-verification.cjs'), 'ui-evidence'], {
            cwd,
            input: '{}',
            encoding: 'utf8',
            windowsHide: true,
            timeout: 10000
        });
        assert.equal(invalid.status, 2);
        assert.equal(invalid.stdout, '');
        assert.match(invalid.stderr, /uiChange/);
        assert.equal(fs.readFileSync(baseline, 'utf8'), 'keep accepted baseline');
        assert.deepEqual(fs.readdirSync(cwd), ['baseline.json']);
    } finally {
        fs.rmSync(cwd, { recursive: true, force: true });
    }
});
