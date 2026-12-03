import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..');
const workflows = JSON.parse(fs.readFileSync(path.join(repoRoot, '.claude', 'workflows.json'), 'utf8')).workflows;

function occurrence(sequence, id) {
    return sequence.find(step => typeof step === 'object' && step?.id === id);
}

function indexOfSkill(sequence, skill) {
    const index = sequence.findIndex(step => (typeof step === 'string' ? step === skill : step?.skill === skill));
    assert.ok(index >= 0, `required workflow skill is absent: ${skill}`);
    return index;
}

test('TC-EA-ROUTE-004: removing the E2E predecessor fails the ordering oracle', () => {
    const sequence = workflows['workflow-e2e'].sequence.filter(step => (typeof step === 'string' ? step : step?.skill) !== 'e2e-test');
    assert.throws(() => indexOfSkill(sequence, 'e2e-test'), /required workflow skill is absent: e2e-test/);
});

test('TC-EA-ROUTE-001: experience review follows the first whole-target pass and feeds findings validation', () => {
    const workflow = workflows['workflow-review-changes'];
    const experience = occurrence(workflow.sequence, 'experience-review');

    assert.ok(experience, 'workflow-review-changes must declare an experience-review occurrence');
    assert.equal(experience.skill, 'experience-review');
    assert.match(experience.applicability.when, /configured|likely.*observable/i);
    assert.match(experience.applicability.skipReason, /NOT-APPLICABLE/i);
    assert.match(experience.applicability.skipReason, /evidence/i);
    const changeReviewIndex = indexOfSkill(workflow.sequence, 'changes-review');
    const validation = occurrence(workflow.sequence, 'validate-findings');
    assert.equal(validation?.args, '--validate-findings');
    assert.ok(changeReviewIndex < workflow.sequence.indexOf(experience));
    assert.ok(workflow.sequence.indexOf(experience) < workflow.sequence.indexOf(validation));
    assert.ok(workflow.sequence.indexOf(experience) < workflow.sequence.indexOf(occurrence(workflow.sequence, 'domain-refresh')));
    assert.match(experience.args, /--fix-loop --loop-owner=caller/, 'experience review joins the coordinator loop read-only');
    assert.ok(occurrence(workflow.sequence, 'domain-refresh'), 'the domain refresh remains present');
});

test('TC-EA-ROUTE-002: unified E2E workflow routes authoring into one convergence loop', () => {
    const workflow = workflows['workflow-e2e'];
    const author = occurrence(workflow.sequence, 'e2e-author');
    const e2eContext = workflow.preActions.injectContext;

    assert.ok(author, 'workflow-e2e must declare the conditional E2E authoring occurrence');
    assert.equal(author.skill, 'e2e-test');
    assert.match(author.applicability.when, /changes.*recording.*update-ui/i);
    assert.match(author.applicability.skipReason, /prompt.*context.*whole/i);
    const converge = occurrence(workflow.sequence, 'e2e-converge');
    assert.ok(converge, 'workflow-e2e must declare the e2e-test --mode=verify --fix-loop convergence occurrence');
    assert.equal(converge.skill, 'e2e-test');
    assert.equal(converge.args, '--mode=verify --fix-loop');
    assert.ok(workflow.sequence.indexOf(author) < workflow.sequence.indexOf(converge));
    assert.ok(workflow.sequence.indexOf(converge) < indexOfSkill(workflow.sequence, 'docs-manager'));
    assert.doesNotMatch(e2eContext, /workflow-e2e-green/i);
    assert.match(e2eContext, /same-scope.*rerun|same scope.*rerun/i);
    assert.match(e2eContext, /explicit acceptance/i);
    assert.match(e2eContext, /report-only.*experience-review/i);
    assert.equal(
        workflow.sequence.some(step => (typeof step === 'string' ? step : step?.skill) === 'test'),
        false
    );
});

// Greenfield reviews its foundation through workflow-review-changes, and its first slice runs
// workflow-implement-spec --mode=greenfield-slice, so both paths carry the gate (P41 D7).
test('TC-EA-ROUTE-003: feature, bugfix, refactor, greenfield and implement-spec paths (the greenfield first slice included) inherit the gate', () => {
    for (const workflowId of ['workflow-feature', 'workflow-bugfix', 'workflow-refactor', 'workflow-greenfield-init', 'workflow-implement-spec']) {
        const workflow = workflows[workflowId];
        for (const sequence of [workflow.sequence, ...Object.values(workflow.variants ?? {}).map(variant => variant.sequence)].filter(Array.isArray)) {
            assert.ok(indexOfSkill(sequence, 'workflow-review-changes') >= 0, `${workflowId} must route through workflow-review-changes in every mode`);
        }
    }
    assert.ok(workflows['workflow-implement-spec'].variants['greenfield-slice'], 'the greenfield first slice has its own implement-spec mode');
});

// Instructions are the shipped product here: assert routing decisions at every entry point,
// while the evidence helper's process tests prove executable status outcomes separately.
test('TC-PCI-093: UI source applicability follows rendered effects in every review mode', () => {
    const workflow = workflows['workflow-review-changes'];
    for (const sequence of [workflow.sequence, ...Object.values(workflow.variants).map(variant => variant.sequence)]) {
        const source = occurrence(sequence, 'ui-design-review');
        assert.equal(source.skill, 'ui-design');
        for (const effect of ['templates', 'assets', 'configuration', 'callers']) assert.ok(source.applicability.when.includes(effect), effect);
        assert.match(source.applicability.when, /not the sole trigger/);
        assert.match(source.applicability.skipReason, /no actual UI surface changes/);
        assert.match(source.applicability.skipReason, /NOT-APPLICABLE/);
        assert.ok(sequence.indexOf(source) < sequence.indexOf(occurrence(sequence, 'experience-review')));
    }
});

test('TC-PCI-093: standalone planning, review and PR carriers reach one shared UI acceptance owner', () => {
    for (const skill of ['plan', 'changes-review', 'pull-request', 'pr-review', 'feature-implement', 'fix', 'test', 'test-review', 'workflow-review-changes']) {
        const content = fs.readFileSync(path.join(repoRoot, '.claude', 'skills', skill, 'SKILL.md'), 'utf8');
        assert.match(content, /- `experience-acceptance-contract`[^\n]+protocols\/experience-acceptance-contract\.md/, skill);
        assert.match(content, /SYNC:experience-acceptance-contract:reminder/, skill);
        assert.doesNotMatch(content, /<!-- SYNC:experience-acceptance-contract -->/, 'entrypoints discover the shared body instead of duplicating it');
    }
    const read = name => fs.readFileSync(path.join(repoRoot, '.claude', 'skills', name), 'utf8').replace(/\r\n/g, '\n');
    const compact = read('commit-review/SKILL.md');
    assert.match(compact, /UI changes: read \[policy\]\(\.\.\/shared\/protocols\/experience-acceptance-contract\.md\)/);
    assert.doesNotMatch(compact, /PROTOCOL-GUIDES|<!-- SYNC:/, 'concise commit review retains its supported compact bridge');
    const change = read('changes-review/SKILL.md');
    assert.match(change, /even if no E2E file changed/);
    assert.match(change, /--tests=defer[^\n]+static[^\n]+final verifier/);
    const workflow = read('workflow-review-changes/SKILL.md');
    assert.match(workflow, /--tests=defer[^\n]+without launching the app or runner/);
    const pr = read('pull-request/SKILL.md');
    assert.match(pr, /ui-evidence/);
    assert.match(pr, /not `skippedByUser`/);
    assert.match(pr, /Known failed checks[^\n]+remain blocking/);
    const e2eEntry = read('e2e-test/SKILL.md');
    assert.match(e2eEntry, /Actual UI changes require visual review under the shared acceptance contract/);
    assert.match(e2eEntry, /waive a framework- or project-required gate or skip E2E execution/);
    const experience = read('experience-review/SKILL.md');
    assert.match(experience, /For UI-changing work, an unavailable/);
    assert.match(experience, /a non-UI round becomes `ENVIRONMENT-BLOCKED`/);
    const canonical = read('shared/sync-inline-versions.md');
    const contract = canonical.split('## SYNC:experience-acceptance-contract\n')[1].split('\n---')[0];
    assert.match(contract, /Every UI-changing task or pull request plans and performs `\/ui-design --mode=review`/);
    assert.match(contract, /real E2E\/native interface/);
    assert.match(contract, /`\/experience-review --rounds=0`/);
    assert.match(contract, /--tests=defer[^\n]+later verifier instead of exercising early/);
    assert.match(contract, /Unavailable|unavailable/);
    assert.match(contract, /Actual failed checks\/known blocking defects[^\n]+still block/);
    assert.match(contract, /Missing\/stale\/unread evidence never becomes PASS or N\/A/);
    const e2e = read('e2e-test/references/mode-verify.md');
    assert.doesNotMatch(e2e, /There is no framework-wide (?:visual|screenshot) default/);
    assert.match(e2e, /actual UI changes under `experience-acceptance-contract`/i);
    assert.match(e2e, /cannot waive a framework- or project-required visual gate/);
});
