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
        const runtime = occurrence(sequence, 'experience-review');
        assert.equal(source.skill, 'ui-design');
        assert.equal(source.role, 'optional');
        assert.equal(runtime.role, 'optional');
        for (const effect of ['templates', 'assets', 'configuration', 'callers']) assert.ok(source.applicability.when.includes(effect), effect);
        assert.match(source.applicability.when, /Accessibility semantics, keyboard\/focus, navigation or state feedback count even without a visual change/);
        assert.match(runtime.applicability.when, /including accessibility semantics without a visual change/);
        assert.match(source.applicability.when, /not the sole trigger/);
        assert.match(source.applicability.skipReason, /no actual UI surface changes/);
        assert.match(source.applicability.skipReason, /NOT-APPLICABLE/);
        assert.match(runtime.applicability.skipReason, /no configured or likely observable surface/);
        assert.ok(sequence.indexOf(source) < sequence.indexOf(runtime));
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
    assert.match(experience, /For UI-changing work, classify the surface `ENVIRONMENT-BLOCKED`/);
    assert.match(experience, /the review handoff status is `UNVERIFIED`/);
    assert.match(experience, /parent's `\*-e2e` \(UI\) or `\*-observable-review` \(non-UI\)/);
    assert.match(experience, /a non-UI round becomes `ENVIRONMENT-BLOCKED`/);
    assert.match(experience, /A non-UI round is a round for a surface that is not user-facing/);
    const prReview = read('pr-review/SKILL.md');
    assert.match(prReview, /UI verification: UNVERIFIED/);
    assert.match(prReview, /not a user skip/);
    assert.match(read('test-review/SKILL.md'), /Static scope override/);
    assert.match(read('plan/SKILL.md'), /Name the final verifier/);
    const doc = fs.readFileSync(path.join(repoRoot, '.claude', 'docs', 'configuration', 'experience-verification.md'), 'utf8');
    assert.match(doc, /The required lenses are `\/ui-design --mode=review`/);
    assert.match(doc, /real changed-journey E2E/);
    assert.match(doc, /`\/experience-review`/);
    assert.match(doc, /UI changes require visual review/);
    const canonical = read('shared/sync-inline-versions.md');
    const contract = canonical.split('## SYNC:experience-acceptance-contract\n')[1].split('\n---')[0];
    assert.match(contract, /Every UI-changing task or pull request plans and performs `\/ui-design --mode=review`/);
    assert.match(contract, /real E2E\/native interface/);
    assert.match(contract, /`\/experience-review --rounds=0`/);
    assert.match(contract, /--tests=defer[^\n]+later verifier instead of exercising early/);
    assert.match(contract, /Unavailable|unavailable/);
    assert.match(contract, /Actual failed checks\/known blocking defects[^\n]+still block/);
    assert.match(contract, /Missing\/stale\/unread evidence never becomes PASS or N\/A/);
    assert.match(contract, /semantic changes without a visual delta[^\n]+protocols\/accessible-navigation\.md/);
    const accessibleNavigation = read('shared/protocols/accessible-navigation.md');
    assert.match(accessibleNavigation, /WCAG 2\.2 AA[\s\S]+WCAG2ICT[\s\S]+informative guidance/);
    assert.match(accessibleNavigation, /Inspect computed semantics[\s\S]+exercise the changed path[\s\S]+Assert discovery, operation, and the outcome/);
    assert.match(accessibleNavigation, /Screenshot-only checks[\s\S]+no evidence of semantic discoverability/);
    assert.match(accessibleNavigation, /Accessibility conformance and actual AI client task completion each require their own evidence/);
    assert.match(accessibleNavigation, /declares an AI client[\s\S]+exercise that client[\s\S]+\x60UNVERIFIED\x60[\s\S]+deterministic and model-free/);
    for (const carrier of [
        'feature-implement/SKILL.md',
        'ui-design/SKILL.md',
        'ui-design/references/mode-review.md',
        'design-spec/references/accessibility-audit.md',
        'experience-review/SKILL.md',
        'workflow-review-changes/SKILL.md'
    ]) {
        assert.match(read(carrier), /read `\.claude\/skills\/shared\/protocols\/accessible-navigation\.md`/i, carrier);
    }
    const uiSource = read('ui-design/references/mode-review.md');
    const uiIntake = uiSource.split('## Quick Summary')[1].split('## Contents')[0];
    const uiClosing = uiSource.slice(uiSource.indexOf('## Closing Reminders'));
    for (const entry of [uiIntake, uiClosing]) {
        assert.match(entry, /Skip only when the target has no actual UI effects/);
        assert.doesNotMatch(entry, /skip[^\n]*when no (?:frontend |UI )?files match/i);
    }
    assert.match(uiSource, /Skip with `NOT-APPLICABLE`[^\n]+only when the target has no actual UI effects/);
    const uiComposition = uiSource.split('## Phase 2B: Surface Composition')[1].split('## Phase 2C: Surface UX Pass')[0];
    assert.match(uiComposition, /--tests=defer[^\n]+UNVERIFIED[^\n]+continue the static review/);
    assert.match(uiComposition, /Blocked until:[^\n]+UNVERIFIED[^\n]+named verifier[^\n]+ENVIRONMENT-BLOCKED/);
    const e2e = read('e2e-test/references/mode-verify.md');
    const defaultE2e = e2e.split('## Mode: Fix-Loop')[0];
    assert.match(defaultE2e, /## Step 0[\s\S]+read `\.claude\/skills\/shared\/protocols\/accessible-navigation\.md`/);
    assert.match(defaultE2e, /## Step 3[\s\S]+collect computed semantics and journey outcomes in this attempt before teardown/);
    assert.match(defaultE2e, /## Step 4[\s\S]+accessible-navigation evidence or an explicit `UNVERIFIED` handoff/);
    assert.match(experience, /already completed E2E exercise for this candidate[^\n]+Reuse the current observations[^\n]+without starting another exercise/);
    const inspectExperience = experience.split('### 4. Inspect and judge')[1].split('### 5. Repair and re-exercise')[0];
    assert.match(
        inspectExperience,
        /caller-supplied exercise and a newly run exercise[^\n]+Read the captured logs[^\n]+visual-captures\.md[^\n]+before the first image/
    );
    const convergenceRound = e2e.split('### Step FL-4 — Run a bounded convergence round')[1];
    assert.match(convergenceRound, /Invoke `\/experience-review --rounds=0`[^\n]+supply the current attempt's evidence from Steps 3–4/);
    assert.doesNotMatch(e2e, /There is no framework-wide (?:visual|screenshot) default/);
    assert.match(e2e, /actual UI changes under `experience-acceptance-contract`/i);
    assert.match(e2e, /cannot waive a framework- or project-required visual gate/);
});

test('TC-PCI-096: every --tests=defer workflow names its final UI verifier', () => {
    for (const name of [
        'workflow-feature',
        'workflow-bugfix',
        'workflow-implement-spec',
        'workflow-refactor',
        'workflow-greenfield-init',
        'workflow-big-feature',
        'workflow-spec-sync',
        'workflow-code-to-spec'
    ]) {
        const workflow = workflows[name];
        const sequences = (workflow.variants ? Object.values(workflow.variants).map(variant => variant.sequence) : [workflow.sequence]).filter(
            sequence => Array.isArray(sequence) && sequence.some(step => step?.skill === 'workflow-review-changes')
        );
        assert.ok(sequences.length > 0, `${name} must contain a deferred review sequence`);
        for (const sequence of sequences) {
            const e2e = sequence.find(step => typeof step === 'object' && /-e2e$/.test(step.id || ''));
            assert.ok(e2e, `${name} must name a final E2E verifier`);
            assert.equal(e2e.skill, 'workflow-e2e', `${name} E2E verifier must be workflow-e2e`);
            assert.equal(e2e.args, '--source=context', `${name} E2E verifier must use --source=context`);
            assert.ok(e2e.role === 'gate' || e2e.role === 'optional', `${name} E2E verifier must gate or be opt-in`);
            if (e2e.role === 'optional') {
                assert.match(e2e.applicability.when, /actual UI effects/, `${name} E2E verifier must trigger on UI effects`);
            }
            const reviewIndex = sequence.findIndex(step => step?.skill === 'workflow-review-changes');
            assert.ok(reviewIndex >= 0 && reviewIndex < sequence.indexOf(e2e), `${name} E2E verifier must follow the review`);
        }
    }
});

test('TC-PCI-097: every deferred workflow names its final non-UI observable verifier', () => {
    for (const name of [
        'workflow-feature',
        'workflow-bugfix',
        'workflow-implement-spec',
        'workflow-refactor',
        'workflow-greenfield-init',
        'workflow-big-feature',
        'workflow-spec-sync',
        'workflow-code-to-spec'
    ]) {
        const workflow = workflows[name];
        const sequences = (workflow.variants ? Object.values(workflow.variants).map(variant => variant.sequence) : [workflow.sequence]).filter(
            sequence => Array.isArray(sequence) && sequence.some(step => step?.skill === 'workflow-review-changes')
        );
        assert.ok(sequences.length > 0, `${name} must contain a deferred review sequence`);
        for (const sequence of sequences) {
            const e2e = sequence.find(step => /-e2e$/.test(step?.id || ''));
            const observable = sequence.find(step => /-observable-review$/.test(step?.id || ''));
            assert.ok(observable, `${name} must name a non-UI observable verifier`);
            assert.equal(observable.skill, 'experience-review', `${name} observable verifier must be experience-review`);
            assert.equal(observable.args, '--rounds=0', `${name} observable verifier must be report-only`);
            assert.equal(observable.role, 'optional', `${name} observable verifier must be opt-in`);
            assert.match(observable.applicability.when, /non-UI observable surface/, `${name} observable verifier must trigger on non-UI surfaces`);
            assert.ok(
                sequence.indexOf(e2e) >= 0 && sequence.indexOf(e2e) < sequence.indexOf(observable),
                `${name} observable verifier must follow the UI verifier`
            );
        }
    }
});
