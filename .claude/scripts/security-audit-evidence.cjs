'use strict';

// Local reporting only. The caller establishes the target, approved policy
// and evidence provenance. Completeness is separate from the review verdict.
const { createHash } = require('node:crypto');

const VERSION = 1;
const MAX_BYTES = 1024 * 1024;
const MAX_REPORT_BYTES = 4 * MAX_BYTES;
const MAX_ROWS = 2000;
const IDENTIFIER = /^[a-zA-Z0-9][a-zA-Z0-9._:@/#%+-]{0,159}$/;
const FINDING_ID = /^[a-f0-9]{64}$/;
const DOMAIN = /^D(?:[1-9]|10)$/;
const SEVERITY = ['low', 'medium', 'high', 'critical'];
const DISPOSITION = ['confirmed', 'needs-validation', 'rejected'];
const EVIDENCE_KIND = ['review', 'scanner'];
const COMPLETED_SCANNER_OUTCOMES = ['no-findings', 'findings'];
const SCANNER_OUTCOME = [...COMPLETED_SCANNER_OUTCOMES, 'failed', 'unsupported', 'not-run'];

function isObject(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isIdentifier(value) {
    return typeof value === 'string' && IDENTIFIER.test(value);
}

function isLabel(value) {
    if (typeof value !== 'string' || value.length > 320 || !value.trim()) return false;
    return [...value].every(character => {
        const code = character.codePointAt(0);
        return code >= 32 && code !== 127;
    });
}

function isList(value) {
    return Array.isArray(value) && value.length <= MAX_ROWS;
}

function isIdentity(value) {
    return isObject(value) && isIdentifier(value.target) && isIdentifier(value.policy);
}

function isUnit(value) {
    return (
        isObject(value) &&
        isIdentifier(value.id) &&
        typeof value.domain === 'string' &&
        DOMAIN.test(value.domain) &&
        isLabel(value.scope) &&
        EVIDENCE_KIND.includes(value.evidenceKind)
    );
}

function isPath(value) {
    return isLabel(value) && !/[\\:\uD800-\uDFFF]/u.test(value) && value.split('/').every(segment => segment !== '' && segment !== '.' && segment !== '..');
}

function isFinding(value) {
    return (
        isObject(value) &&
        isIdentifier(value.rule) &&
        isIdentifier(value.anchor) &&
        SEVERITY.includes(value.severity) &&
        DISPOSITION.includes(value.disposition) &&
        (value.disposition === 'needs-validation' || isIdentifier(value.validationRef)) &&
        (value.validationRef === undefined || isIdentifier(value.validationRef)) &&
        ((value.path === undefined && value.line === undefined) || (isPath(value.path) && Number.isSafeInteger(value.line) && value.line > 0))
    );
}

function scannerMetadata(scanner) {
    if (scanner === undefined) return undefined;
    if (!isObject(scanner) || !isIdentifier(scanner.name) || !SCANNER_OUTCOME.includes(scanner.outcome)) return null;
    const { name, version, outcome, exitCode } = scanner;
    const expectsNativeMetadata = COMPLETED_SCANNER_OUTCOMES.includes(outcome);
    if ((expectsNativeMetadata || (version !== undefined && version !== null)) && !isIdentifier(version)) return null;
    if ((expectsNativeMetadata || (exitCode !== undefined && exitCode !== null)) && !Number.isSafeInteger(exitCode)) return null;
    return { name, version, outcome, exitCode };
}

function scannerCoverageIssue(unit, scanner) {
    if (scanner === null) return 'invalid-scanner-metadata';
    if (unit.evidenceKind === 'scanner' && scanner === undefined) return 'missing-scanner-metadata';
    if (scanner && !COMPLETED_SCANNER_OUTCOMES.includes(scanner.outcome)) return 'scanner-incomplete';
    return undefined;
}

function scannerFindingsIssue(scanner, count) {
    if (scanner?.outcome === 'findings' && count === 0) return 'missing-scanner-findings';
    if (scanner?.outcome === 'no-findings' && count > 0) return 'contradictory-scanner-findings';
    return undefined;
}

function makeFinding(finding, scopeKey, unitId) {
    const { rule, anchor, severity, disposition, validationRef, path, line } = finding;
    const key = JSON.stringify([scopeKey, rule, path ?? null, anchor]);
    const id = createHash('sha256').update(key).digest('hex');
    return { id, unitId, rule, anchor, severity, disposition, validationRef, path, line };
}

function indexResults(results, knownIds) {
    const byUnit = new Map();
    const errors = [];
    for (const result of results) {
        if (!isObject(result) || !isIdentifier(result.id) || !knownIds.has(result.id)) {
            errors.push('Result has no expected unit.');
            continue;
        }
        if (byUnit.has(result.id)) {
            byUnit.set(result.id, null);
            continue;
        }
        byUnit.set(result.id, result);
    }
    return { byUnit, errors };
}

function reconcileUnit(unit, result, current, scopeKey, remainingFindings) {
    const unreviewed = (reason, scanner) => ({
        ...unit,
        status: 'unreviewed',
        reason,
        scanner,
        evidenceRef: isIdentifier(result?.evidenceRef) ? result.evidenceRef : undefined
    });

    if (result === undefined) return { coverage: unreviewed('missing-result') };
    if (result === null) return { coverage: unreviewed('duplicate-results') };
    if (!isIdentity(result)) return { coverage: unreviewed('invalid-identity') };
    if (result.target !== current.target || result.policy !== current.policy) return { coverage: unreviewed('stale-result') };
    if (result.scopeKey !== scopeKey || result.domain !== unit.domain || result.scope !== unit.scope || result.evidenceKind !== unit.evidenceKind)
        return { coverage: unreviewed('scope-mismatch') };

    const scanner = scannerMetadata(result.scanner);
    const scannerIssue = scannerCoverageIssue(unit, scanner);
    if (scannerIssue) return { coverage: unreviewed(scannerIssue, scanner ?? undefined) };

    if (result.status === 'unreviewed') return { coverage: unreviewed('reported-unreviewed', scanner) };
    if (result.status !== 'reviewed' || !isIdentifier(result.evidenceRef) || !Array.isArray(result.findings))
        return { coverage: unreviewed('invalid-evidence', scanner) };
    const submitted = result.findings.slice(0, MAX_ROWS);
    const valid = submitted.filter(isFinding);
    const retained = valid.slice(0, remainingFindings);
    const omittedFindings = result.findings.length - submitted.length + valid.length - retained.length;
    const findings = retained.map(finding => makeFinding(finding, scopeKey, unit.id));

    const evidenceIssue = valid.length !== submitted.length ? 'invalid-evidence' : scannerFindingsIssue(scanner, result.findings.length);
    const reason = evidenceIssue ?? (omittedFindings > 0 ? 'finding-limit' : undefined);
    if (reason) {
        const coverage = unreviewed(reason, scanner);
        if (omittedFindings > 0) coverage.omittedFindings = omittedFindings;
        return { coverage, findings };
    }
    return { coverage: { ...unit, status: 'reviewed', evidenceRef: result.evidenceRef, scanner }, findings };
}

function isCompleteFullReport(report) {
    const { coverage, errors, findings } = report;
    if (!isIdentifier(report.target) || !Array.isArray(errors) || errors.length !== 0 || !isList(coverage)) return false;

    const findingCounts = new Map();
    for (const unit of coverage) {
        if (!isUnit(unit) || unit.status !== 'reviewed' || !isIdentifier(unit.evidenceRef) || unit.reason !== undefined || unit.omittedFindings !== undefined)
            return false;
        if (findingCounts.has(unit.id)) return false;
        findingCounts.set(unit.id, 0);
    }
    if (!coverage.some(unit => unit.domain === 'D2')) return false;

    for (const finding of findings) {
        if (!isFinding(finding) || !findingCounts.has(finding.unitId)) return false;
        findingCounts.set(finding.unitId, findingCounts.get(finding.unitId) + 1);
    }
    return coverage.every(unit => {
        const scanner = scannerMetadata(unit.scanner);
        return !scannerCoverageIssue(unit, scanner) && !scannerFindingsIssue(scanner, findingCounts.get(unit.id));
    });
}

function historyIndex(prior, scopeKey, policy) {
    if (prior === undefined) return { status: 'not-requested' };
    if (
        !isObject(prior) ||
        prior.schemaVersion !== VERSION ||
        prior.status !== 'complete' ||
        prior.scopeKey !== scopeKey ||
        prior.policy !== policy ||
        !isList(prior.findings) ||
        (['target', 'coverage', 'errors'].some(field => Object.hasOwn(prior, field)) && !isCompleteFullReport(prior))
    )
        return { status: 'unavailable' };

    const known = new Map();
    const seen = new Set();
    for (const finding of prior.findings) {
        if (
            !isObject(finding) ||
            typeof finding.id !== 'string' ||
            !FINDING_ID.test(finding.id) ||
            !SEVERITY.includes(finding.severity) ||
            !DISPOSITION.includes(finding.disposition) ||
            seen.has(finding.id)
        )
            return { status: 'unavailable' };
        seen.add(finding.id);
        if (finding.disposition === 'confirmed') known.set(finding.id, finding.severity);
    }
    return { status: 'compared', known };
}

function annotateHistory(findings, known) {
    if (!known) return findings;
    return findings.map(finding => {
        const previousSeverity = known.get(finding.id);
        const history = previousSeverity ? 'previously-reported' : 'new';
        return { ...finding, history, previousSeverity };
    });
}

function projectHistory(report) {
    const { target, scopeKey, policy } = report ?? {};
    const { known } = isIdentifier(target) && isIdentifier(scopeKey) && isIdentifier(policy) ? historyIndex(report, scopeKey, policy) : {};
    if (!known) throw new Error('History projection requires a valid complete evidence report.');

    const findings = Array.from(known, ([id, severity]) => ({ id, severity, disposition: 'confirmed' }));
    return { schemaVersion: VERSION, scopeKey, policy, status: 'complete', findings };
}

function reconcileAudit(input) {
    if (!isObject(input) || input.schemaVersion !== VERSION || !isIdentity(input.plan) || !isIdentity(input.current))
        throw new Error('Expected version 1 with plan and current target and policy identities.');

    const { plan, current, results, prior } = input;
    if (!isIdentifier(plan.scopeKey) || !isList(plan.units) || !plan.units.every(isUnit) || !isList(results))
        throw new Error('Invalid audit scope, plan units or results.');

    const knownIds = new Set(plan.units.map(unit => unit.id));
    if (knownIds.size !== plan.units.length || !plan.units.some(unit => unit.domain === 'D2'))
        throw new Error('Plan requires unique units and an applicable D2 secrets check.');

    const { byUnit, errors } = indexResults(results, knownIds);
    const isStale = plan.target !== current.target || plan.policy !== current.policy;
    const coverage = [];
    const findings = [];
    const findingIds = new Set();
    for (const { id, domain, scope, evidenceKind } of plan.units) {
        const unit = { id, domain, scope, evidenceKind };
        if (isStale) {
            coverage.push({ ...unit, status: 'unreviewed', reason: 'stale-plan' });
            continue;
        }
        const result = reconcileUnit(unit, byUnit.get(unit.id), current, plan.scopeKey, MAX_ROWS - findings.length);
        coverage.push(result.coverage);
        for (const finding of result.findings ?? []) {
            if (findingIds.has(finding.id)) errors.push('Findings contain a duplicate identity.');
            findingIds.add(finding.id);
            findings.push(finding);
        }
    }

    const isComplete = errors.length === 0 && coverage.every(unit => unit.status === 'reviewed');
    const history = historyIndex(prior, plan.scopeKey, current.policy);
    return {
        schemaVersion: VERSION,
        scopeKey: plan.scopeKey,
        target: current.target,
        policy: current.policy,
        status: isComplete ? 'complete' : 'incomplete',
        coverage,
        errors: [...new Set(errors)],
        history: history.status,
        findings: annotateHistory(findings, history.known)
    };
}

const SARIF_LEVEL = { low: 'note', medium: 'warning', high: 'error', critical: 'error' };

function exportSarif(report) {
    if (report.status !== 'complete') throw new Error('SARIF export requires a complete evidence report.');

    const eligible = report.findings.filter(finding => finding.disposition === 'confirmed' && finding.path !== undefined);
    const rules = [...new Set(eligible.map(finding => finding.rule))].map(id => ({ id }));
    const results = eligible.map(finding => ({
        ruleId: finding.rule,
        level: SARIF_LEVEL[finding.severity],
        message: { text: 'Validated security audit finding. Review the private audit report for details.' },
        locations: [
            {
                physicalLocation: {
                    artifactLocation: { uri: finding.path.split('/').map(encodeURIComponent).join('/') },
                    region: { startLine: finding.line }
                }
            }
        ],
        partialFingerprints: { 'easyClaudeFinding/v1': finding.id }
    }));

    return {
        $schema: 'https://json.schemastore.org/sarif-2.1.0.json',
        version: '2.1.0',
        runs: [
            {
                tool: { driver: { name: 'easy-claude security-audit', rules } },
                results,
                properties: { omittedFindings: report.findings.length - eligible.length }
            }
        ]
    };
}

async function main(args) {
    const [mode] = args;
    if (args.length > 1 || (mode !== undefined && !['--sarif', '--history'].includes(mode)))
        throw new Error('Usage: security-audit-evidence.cjs [--sarif | --history]');
    const isHistoryProjection = mode === '--history';
    // Full rendered reports add finding identities, coverage rows and formatting to the bounded input.
    const byteLimit = isHistoryProjection ? MAX_REPORT_BYTES : MAX_BYTES;
    const chunks = [];
    let bytes = 0;
    for await (const chunk of process.stdin) {
        bytes += chunk.length;
        if (bytes > byteLimit) throw new Error(`Audit evidence input exceeds ${byteLimit / MAX_BYTES} MiB.`);
        chunks.push(chunk);
    }
    let input;
    try {
        input = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks)));
    } catch {
        throw new Error('Invalid audit evidence JSON.');
    }

    if (isHistoryProjection) {
        process.stdout.write(`${JSON.stringify(projectHistory(input))}\n`);
        return;
    }
    const report = reconcileAudit(input);
    const output = mode === '--sarif' ? exportSarif(report) : report;
    process.stdout.write(`${JSON.stringify(output, null, 2)}\n`);
    process.exitCode = report.status === 'complete' ? 0 : 1;
}

if (require.main === module) {
    main(process.argv.slice(2)).catch(error => {
        process.stderr.write(`${error instanceof URIError ? 'Invalid artifact path encoding.' : error.message}\n`);
        process.exitCode = 2;
    });
}

module.exports = { reconcileAudit, exportSarif };
