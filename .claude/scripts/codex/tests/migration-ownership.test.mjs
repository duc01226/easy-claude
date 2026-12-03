import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const claude = path.resolve(here, '../../..');
const read = rel => fs.readFileSync(path.join(claude, rel), 'utf8');

const CARRIERS = [
    'skills/changes-review/SKILL.md',
    'skills/plan/SKILL.md',
    'skills/db-migrate/SKILL.md',
    'skills/db-migrate/references/mode-review.md',
    'skills/architecture/references/mode-design.md',
    'skills/performance-review/SKILL.md',
    'skills/production-readiness-review/SKILL.md',
    'skills/plan/references/mode-review.md',
    'skills/shared/sub-agent-selection-guide.md'
];

test('migration lifecycle has one owner and every carrier points at it', () => {
    for (const carrier of CARRIERS) {
        const text = read(carrier);
        assert.ok(text.includes('migration-safety-gate') || text.includes('db-migrate --mode=review'), `${carrier} must link to the migration lifecycle owner`);
    }
});

test('the contract owns the eight lifecycle checks', () => {
    const protocol = read('skills/shared/protocols/migration-safety-gate.md');
    for (const check of [
        'Budget.',
        'Growth class.',
        'Expand, backfill, contract.',
        'Checkpoint.',
        'Writer safety.',
        'Priority and retries.',
        'Evidence.',
        'Scope.'
    ]) {
        assert.ok(protocol.includes(check), `protocol must contain the ${check} check`);
    }
});

test('both review variants register the optional migration-review step', () => {
    const workflows = JSON.parse(read('workflows.json'));
    const workflow = workflows.workflows['workflow-review-changes'];
    const variants = workflow.variants || {};

    for (const [mode, variant] of Object.entries(variants)) {
        const step = variant.sequence.find(entry => entry.id === 'migration-review');
        assert.ok(step, `${mode} must register migration-review`);
        assert.equal(step.skill, 'db-migrate');
        assert.equal(step.role, 'optional');
        assert.match(step.applicability?.when || '', /migration surface/i);
        assert.match(step.applicability?.skipReason || '', /no migration surface/i);
        if (mode === 'review-only') assert.equal(step.args, '--mode=review');
        else assert.match(step.args, /--mode=review --fix-loop --loop-owner=caller/);
    }
});

test('db-migrate carries the protocol guide line', () => {
    const skill = read('skills/db-migrate/SKILL.md');
    assert.match(skill, /migration-safety-gate/);
    assert.match(skill, /protocols\/migration-safety-gate\.md/);
});

test('the review reference owns the eight lifecycle checks and its read-only contract', () => {
    const review = read('skills/db-migrate/references/mode-review.md');
    for (const check of [
        'Destructive change without expand/contract',
        'Unbounded data work in the deploy path',
        'Missing writer-safety plan for a copy',
        'Missing verify or finalize evidence',
        'Missing rollback or recovery',
        'Missing lock-cost recipe',
        'Ordering, immutability and envelope',
        'Brownfield baseline and touched-file rule'
    ]) {
        assert.ok(review.includes(check), `review must own the ${check} check`);
    }
    assert.match(review, /never applies, edits or creates|read-only/i);
    assert.match(review, /no second round budget/i);
    assert.match(review, /tmp\/reports\/db-migrate-review-/);
    assert.match(review, /Never copy source blocks, credentials, connection strings, customer data or production values/i);
});

test('the baseline shape and touched-file rule are documented', () => {
    const skill = read('skills/db-migrate/SKILL.md');
    assert.match(skill, /"version": 1/);
    assert.match(skill, /acceptedRisk/);
    assert.match(skill, /touched-file rule/i);
});

test('only db-migrate is a trigger carrier; changes-review and plan stay guide-only', () => {
    const groups = JSON.parse(read('skills/shared/protocol-groups.json'));
    assert.deepEqual(groups.deliveryTriggers.migration.skills, ['db-migrate']);
    for (const carrier of ['skills/changes-review/SKILL.md', 'skills/plan/SKILL.md']) {
        assert.match(read(carrier), /migration-safety-gate/);
        assert.match(read(carrier), /protocols\/migration-safety-gate\.md/);
    }
});
