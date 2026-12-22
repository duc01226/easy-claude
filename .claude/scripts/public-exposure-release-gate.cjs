'use strict';

// Joins redacted observations from trusted, project-owned checks. A PASS
// establishes completeness and identity matching, not evidence provenance.
const MAX_INPUT_BYTES = 64 * 1024;
const ID = /^[a-zA-Z0-9][a-zA-Z0-9._:@/#%+~-]{0,255}$/;
const ARTIFACT_IDENTITY = ['artifact', 'policy'];
const DEPLOYMENT_IDENTITY = [...ARTIFACT_IDENTITY, 'deployment', 'scope'];
const ARTIFACT_CHECKS = ['inventory', 'sensitiveContent'];
const DEPLOYMENT_CHECKS = ['publicControl', 'audience', 'responseContent'];

function isIdentity(value, fields) {
    return fields.every(field => typeof value?.[field] === 'string' && ID.test(value[field]));
}

function proofOutcome(evidence, candidate, identityFields, checks) {
    if (!isIdentity(evidence, identityFields) || identityFields.some(field => evidence[field] !== candidate[field])) {
        return 'UNVERIFIED';
    }

    const results = checks.map(check => evidence.checks?.[check]);
    if (results.includes('FAIL')) return 'FAIL';
    return results.every(result => result === 'PASS') ? 'PASS' : 'UNVERIFIED';
}

function verifyPublicExposureRelease(input) {
    const { candidate, artifact, deployment } = input ?? {};
    if (!isIdentity(candidate, DEPLOYMENT_IDENTITY)) {
        return { result: 'UNVERIFIED', artifact: 'UNVERIFIED', deployment: 'UNVERIFIED' };
    }

    const artifactResult = proofOutcome(artifact, candidate, ARTIFACT_IDENTITY, ARTIFACT_CHECKS);
    const deploymentResult = proofOutcome(deployment, candidate, DEPLOYMENT_IDENTITY, DEPLOYMENT_CHECKS);
    const results = [artifactResult, deploymentResult];
    let result = 'UNVERIFIED';
    if (results.includes('FAIL')) result = 'FAIL';
    if (results.every(proof => proof === 'PASS')) result = 'PASS';

    return { result, artifact: artifactResult, deployment: deploymentResult };
}

async function readEvidence(stream) {
    let bytes = 0;
    const chunks = [];
    for await (const chunk of stream) {
        bytes += chunk.length;
        if (bytes > MAX_INPUT_BYTES) throw new Error('evidence exceeds input limit');
        chunks.push(chunk);
    }
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks)));
}

async function main() {
    let report;
    try {
        report = verifyPublicExposureRelease(await readEvidence(process.stdin));
    } catch {
        // Parse diagnostics can quote raw input. Print a stable error instead.
        process.stderr.write('Public exposure evidence is invalid or unreadable.\n');
        process.exitCode = 2;
        return;
    }
    process.stdout.write(JSON.stringify(report) + '\n');
    if (report.result !== 'PASS') process.exitCode = 1;
}

if (require.main === module) void main();

module.exports = { verifyPublicExposureRelease };
