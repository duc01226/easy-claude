import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const here = path.dirname(fileURLToPath(import.meta.url));
const claude = path.resolve(here, '../../..');
const repoRoot = path.resolve(claude, '..');
const read = rel => fs.readFileSync(path.join(claude, rel), 'utf8');
const delivery = require(path.join(claude, 'hooks', 'lib', 'protocol-delivery.cjs'));

test('the observability contract owns the logging and monitoring invariants', () => {
    const protocol = read('skills/shared/protocols/observability-gate.md');
    for (const rule of [
        'One log path',
        'Request context',
        'Error reference ID',
        'Expected vs unexpected',
        'Safe, useful payload',
        'Database query monitoring',
        'Metrics, alerts and health',
        'Proof and ownership'
    ]) {
        assert.ok(protocol.includes(rule), `protocol must own ${rule}`);
    }
    assert.match(protocol, /errorId/);
    assert.match(protocol, /warn.*info|`warn` or `info`/i);
    assert.match(protocol, /top-N slowest queries/i);
    assert.match(protocol, /query spam|N\+1|retry\/poll/i);
    assert.match(protocol, /secrets.*personal data|personal data.*secrets/i);
});

test('the skill exposes setup, audit and read-only review with the required policy', () => {
    const skill = read('skills/logging-monitoring/SKILL.md');
    for (const mode of ['--mode=setup', '--mode=audit', '--mode=review']) assert.ok(skill.includes(mode), mode);
    assert.match(skill, /errorId/);
    assert.match(skill, /expected/i);
    assert.match(skill, /one facade|one logger/i);
    assert.match(skill, /slow-query|slow quer/i);
    assert.match(skill, /query spam|query-count|N\+1/i);
    assert.match(skill, /redact/i);
    assert.match(skill, /runbook/i);
    assert.match(skill, /observability-gate/);
    assert.match(skill, /protocols\/observability-gate\.md/);
});

test('the review reference owns the eight checks and the report contract', () => {
    const review = read('skills/logging-monitoring/references/mode-review.md');
    for (const check of [
        'Error reference ID round-trip',
        'Request context and correlation',
        'Expected validation and business errors',
        'Unexpected errors and no swallowing',
        'One structured log facade',
        'Safe payload and redaction',
        'Slow queries and query spam',
        'Metrics, alerts, health and runbook'
    ]) {
        assert.ok(review.includes(check), `review must own ${check}`);
    }
    assert.match(review, /read-only/i);
    assert.match(review, /tmp\/reports\/logging-monitoring-review-/);
    assert.match(review, /Never copy a secret/);
});

test('only logging-monitoring is the trigger carrier; review and plan stay guide-only', () => {
    const groups = JSON.parse(read('skills/shared/protocol-groups.json'));
    assert.deepEqual(groups.deliveryTriggers.observability.skills, ['logging-monitoring']);
    for (const carrier of ['skills/changes-review/SKILL.md', 'skills/plan/SKILL.md']) {
        assert.match(read(carrier), /observability-gate/);
        assert.match(read(carrier), /protocols\/observability-gate\.md/);
    }
});

test('both workflow variants register the optional logging-monitoring-review step', () => {
    const workflows = JSON.parse(read('workflows.json'));
    const workflow = workflows.workflows['workflow-review-changes'];
    for (const [mode, variant] of Object.entries(workflow.variants || {})) {
        const step = variant.sequence.find(entry => entry.id === 'logging-monitoring-review');
        assert.ok(step, `${mode} must register logging-monitoring-review`);
        assert.equal(variant.sequence.filter(entry => entry.id === 'logging-monitoring-review').length, 1, 'exactly one occurrence');
        assert.equal(step.skill, 'logging-monitoring');
        assert.equal(step.role, 'optional');
        assert.match(step.applicability?.when || '', /logging|monitoring|telemetry/i);
        assert.match(step.applicability?.skipReason || '', /No logging/i);
        if (mode === 'review-only') assert.equal(step.args, '--mode=review');
        else assert.match(step.args, /--mode=review --fix-loop --loop-owner=caller/);
    }
});

test('greenfield setup and the backend agent carry the contract', () => {
    assert.match(read('skills/workflow-greenfield-init/SKILL.md'), /logging-monitoring --mode=setup/);
    assert.match(read('agents/backend-developer.md'), /observability-gate/);
});

test('the skill makes the error response/log and expected/unexpected pairings explicit', () => {
    const skill = read('skills/logging-monitoring/SKILL.md');
    assert.match(skill, /errorId/i);
    assert.match(skill, /same (?:ID|errorId)/i);
    assert.match(skill, /Unexpected:[\s\S]*`error`[\s\S]*stack/i);
    assert.match(skill, /Expected:[\s\S]*`warn`|`info`/i);
    assert.match(skill, /slow-query alert names an index\/access-path owner/i);
    assert.match(skill, /query-spam alert names the caller/i);
    for (const term of ['passwords', 'tokens', 'cookies', 'authorization', 'card data', 'secrets', 'personal data']) {
        assert.match(skill, new RegExp(term, 'i'), `redaction must name ${term}`);
    }
    assert.match(skill, /top-N|slow-query/i);
    assert.match(skill, /query spam|N\+1/i);
    assert.match(skill, /threshold/i);
    assert.match(skill, /owner/i);
    assert.match(read('skills/changes-review/SKILL.md'), /logging-monitoring-review/);
    assert.match(read('skills/changes-review/SKILL.md'), /--defer=specialists/);
});

test('the observability trigger delivers to its owner and only on logging evidence to guide carriers', () => {
    const input = name => ({ hook_event_name: 'PostToolUse', tool_name: 'Skill', tool_input: { skill: name }, session_id: 's1' });
    const context =
        (prompts, transcript = '') =>
        () => ({ prompts, transcript, unreadable: false });
    const plan = (name, ctx) =>
        delivery.planDelivery(input(name), 'design', {
            projectRoot: repoRoot,
            isDelivered: () => false,
            triggerContext: ctx
        });
    const owner = plan('logging-monitoring', context('optimize the batch import query'));
    assert.ok(owner.tags.includes('observability-gate'), 'the owner receives the full contract');
    for (const reviewer of ['changes-review', 'plan']) {
        assert.ok(
            plan(reviewer, context('set up logging and monitoring with an error id')).tags.includes('observability-gate'),
            `${reviewer} receives on logging evidence`
        );
        assert.equal(
            plan(reviewer, context('optimize the batch import query')).tags.includes('observability-gate'),
            false,
            `${reviewer} is withheld on an unrelated load`
        );
    }
    assert.ok(
        plan('plan', context('optimize the batch import query', '{"file_path":"src/logging/logger.ts"}')).tags.includes('observability-gate'),
        'a logger path opens the trigger'
    );
    assert.equal(plan('db-migrate', context('set up logging and monitoring')).tags.includes('observability-gate'), false, 'a non-carrier receives nothing');
});
