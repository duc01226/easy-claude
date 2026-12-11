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

test('the contract preserves history and requires real-runner proof and authorized recovery', () => {
    const protocol = read('skills/shared/protocols/migration-safety-gate.md');
    for (const check of [
        'Inspect and freeze history.',
        'Budget and growth class.',
        'Expand, backfill, verify, switch, contract.',
        'Writer safety and checkpoints.',
        'Prove the real runner locally.',
        'Recover before retrying.',
        'Authority and promotion.',
        'A brownfield risk baseline never authorizes changed applied bytes',
        'Missing, failed or stale required evidence blocks promotion'
    ]) {
        assert.ok(protocol.includes(check), `protocol must contain the ${check} check`);
    }
});

test('greenfield migration setup precedes foundation review and hands proof to the local verifier', () => {
    const workflow = JSON.parse(read('workflows.json')).workflows['workflow-greenfield-init'];
    const ids = workflow.sequence.map(step => step.id);
    const setup = workflow.sequence.find(step => step.id === 'greenfield-migration-setup');
    assert.ok(setup, 'an applicable database has a registered setup owner');
    assert.deepEqual([setup.skill, setup.args], ['db-migrate', '--mode=setup']);
    assert.match(setup.applicability.skipReason, /no migration-managed database foundation/);
    assert.ok(ids.indexOf(setup.id) > ids.indexOf('greenfield-harness-setup'));
    assert.ok(ids.indexOf(setup.id) < ids.indexOf('greenfield-foundation-review'));
    assert.ok(workflow.phases.find(phase => phase.id === 'build').steps.includes(setup.id));
    const greenfield = read('skills/workflow-greenfield-init/SKILL.md');
    assert.match(greenfield, /Final verification must record the \[local runner proof\]/);
    assert.match(
        greenfield,
        /finish the migration command, fixture and ownership rows in the harness inventory after `greenfield-migration-setup` and before foundation review/
    );
});

test('harness audit uses existing runner evidence without authorizing execution or treating dry-runs as proof', () => {
    const review = read('skills/db-migrate/references/mode-review.md');
    const proof = read('skills/db-migrate/references/local-runner-proof.md');
    assert.match(review, /--scope=harness/);
    assert.match(review, /Audits consume existing proof and never connect to databases/);
    assert.match(review, /A planned command or dry-run cannot prove a case ran/);
    assert.match(review, /A fresh chain with no legacy risk to accept records N\/A/);
    assert.match(proof, /edited, removed, reordered or duplicated versioned migration fails even if a legacy-risk record was rewritten/);
    for (const row of ['Fresh install', 'Upgrade and coexistence', 'Recovery']) assert.ok(proof.includes(`| ${row} |`), row);
    assert.match(proof, /Missing, failed, stale or partly exercised required evidence prevents promotion/);
    assert.match(read('skills/project-init/SKILL.md'), /For a migration wiring gap, offer `db-migrate --mode=setup`/);
    assert.match(read('skills/harness-setup/SKILL.md'), /For an applicable migration wiring gap, route authorized setup to `db-migrate --mode=setup`/);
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
        assert.match(step.applicability.when, /scanner or by changed project-owned schema, runner, journal, metadata, backfill or deployment paths/);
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
