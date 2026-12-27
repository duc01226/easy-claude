/**
 * Review Quality Test Suite
 *
 * Guards the Review Quality capability: one shared list of review dimensions worked as
 * evidence-closed todos, plan review scaled by plan profile, fresh context left to the
 * reviewer, proportionate fixes in fix rounds, and a bounded meaning-level drift pass in the
 * specification audit, plus an offer of a deeper check after a consequential answer.
 *
 * Coverage:
 *   TC-RVQ-001 — one list owns the review dimensions; the rationale and plan reviews point to it.
 *   TC-RVQ-002 — every applicable dimension is a todo closed with tool evidence; the list carries
 *                outsider read, decision readiness and the extended change-cost dimension.
 *   TC-RVQ-003 — plan review scales with the plan profile and keeps its plan-only checks.
 *   TC-RVQ-004 — plan validation and execution load no review dimension text.
 *   TC-RVQ-005 — no review rule forces a helper agent; a helper is the reviewer's choice.
 *   TC-RVQ-006 — fix rounds make the smallest proportionate fix; the published copy matches its owner.
 *   TC-RVQ-007 — the specification audit runs a bounded, read-only meaning-level drift pass.
 *   TC-RVQ-008 — a rationale review maps its required sections onto a /plan plan's sections.
 *   TC-RVQ-009 — a consequential answer is offered grill / why-review / skip in one question, and the
 *                grill, brainstorm and rationale-review skills point to the interview where it fits.
 *   TC-RVQ-010 — advice asks get the answer self-review: judgement-integrity-route.test.cjs, TC-JIR-012.
 *   TC-RVQ-011 — a standalone plan creation ends with one question: execute, deeper review or stop;
 *                workflows, calling skills and headless runs ask nothing.
 *   TC-RVQ-013 — recommended options are ranked by one owned set of criteria that every session and both
 *                delivery profiles carry, and the planning, interview and domain steps point to it.
 *   TC-RVQ-014 — business and spec choices use the same criteria in business terms, and spec writing,
 *                spec questions, refinement, the roadmap and the interview analyze them before settling one.
 *
 * Portability: every row asserts this framework repository's own skills and is skipped in any
 * other project (framework-repo signal). Paths use node:path; text is read with LF line endings.
 */

'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const { isFrameworkRepo } = require('../lib/framework-repo-guard.cjs');

const REPO_ROOT = path.resolve(__dirname, '..', '..', '..', '..');
const SKIP = isFrameworkRepo(REPO_ROOT) ? false : "asserts the framework repo's own review skills (framework-repo signal)";

const SKILLS = path.join(REPO_ROOT, '.claude', 'skills');
const read = (...parts) => fs.readFileSync(path.join(...parts), 'utf8').replace(/\r\n/g, '\n');
const OWNER_REL = '.claude/skills/shared/review-dimensions.md';
const owner = () => read(SKILLS, 'shared', 'review-dimensions.md');
const fullMode = () => read(SKILLS, 'why-review', 'references', 'full-mode.md');
const planReview = () => read(SKILLS, 'plan', 'references', 'mode-review.md');

/** Every Markdown file under the skills tree, as [relative path, text]. */
function skillMarkdown() {
    const out = [];
    const walk = dir => {
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
            const full = path.join(dir, entry.name);
            if (entry.isDirectory()) walk(full);
            else if (entry.name.endsWith('.md'))
                out.push([path.relative(REPO_ROOT, full).split(path.sep).join('/'), fs.readFileSync(full, 'utf8').replace(/\r\n/g, '\n')]);
        }
    };
    walk(SKILLS);
    return out;
}

/** The names in the first column of the `## Review Dimensions` table. */
function dimensionNames(text) {
    const start = text.indexOf('\n## Review Dimensions\n');
    assert.ok(start >= 0, 'the owner holds a ## Review Dimensions section');
    return text
        .slice(start)
        .split('\n')
        .filter(line => line.startsWith('|') && !/^\|\s*-/.test(line))
        .map(line => line.split('|')[1].trim())
        .filter(name => name && name !== 'Dimension');
}

/** The canonical body of `tag` in sync-inline-versions.md, without its heading. */
function canonical(tag) {
    const text = read(SKILLS, 'shared', 'sync-inline-versions.md');
    const head = `\n## SYNC:${tag}\n`;
    const start = text.indexOf(head);
    assert.ok(start >= 0, `canonical SYNC:${tag} exists`);
    const from = start + head.length;
    return text.slice(from, text.indexOf('\n---\n', from)).trim();
}

const tests = [
    {
        name: 'TC-RVQ-015 readiness indexes follow query evidence and reliability follows the affected journey',
        skip: SKIP,
        fn: () => {
            const readiness = read(SKILLS, 'production-readiness-review', 'SKILL.md');
            assert.match(readiness, /Index by query evidence[^\n]*query plans[^\n]*write\/storage cost/);
            assert.doesNotMatch(readiness, /ALL query filter fields, foreign keys, and sort columns/);
            assert.match(readiness, /G4[^\n]*affected journeys with reliability targets[^\n]*indicator, target and window[^\n]*decision owner/);
            assert.match(readiness, /G4[^\n]*no target exists where one is warranted[^\n]*measurement owner[^\n]*N\/A/);
        }
    },
    {
        name: 'TC-RVQ-016 boundary and cost guidance names conditional reading and preserves compatibility choices',
        skip: SKIP,
        fn: () => {
            const qa = read(REPO_ROOT, '.claude', 'docs', 'system-design-qa.md');
            const architecture = read(REPO_ROOT, '.claude', 'docs', 'architecture-knowledge.md');
            assert.match(qa, /When a remote call or message can repeat an effect[^\n]*distributed-systems\.md[^\n]*KB-DIST-3[^\n]*KB-DIST-6/);
            assert.match(qa, /When a public API or event contract changes[^\n]*architecture-knowledge\.md[^\n]*§10/);
            assert.match(
                qa,
                /When a hosting, topology or material data-movement decision changes operating cost[^\n]*architecture-knowledge\.md[^\n]*§15[^\n]*## Digest[^\n]*microservices-cost\.md[^\n]*when considering a service split/
            );
            assert.match(architecture, /plan contract evolution[^\n]*versioning strategy when compatibility requires one/);
            assert.match(architecture, /publish deprecation and retirement criteria[^\n]*version-usage telemetry where versions coexist/);
            assert.doesNotMatch(architecture, /version from day one/);
            assert.match(architecture, /idempotency protection for retryable mutations/);
            assert.doesNotMatch(architecture, /idempotency keys on all unsafe mutations/);
            assert.match(
                read(REPO_ROOT, '.claude', 'knowledge-base', 'distributed-systems.md'),
                /description: Use when[^\n]*replication[^\n]*timeouts, duplicates, ordering errors or stale data/
            );
            assert.match(
                read(REPO_ROOT, '.claude', 'docs', 'scale-technique-catalog.md'),
                /Chaos Engineering[^\n]*Controlled failure tests[^\n]*business criticality/
            );
        }
    },
    {
        name: 'TC-RVQ-001 one list owns the review dimensions and both reviews point to it',
        skip: SKIP,
        fn: () => {
            // Given every skill Markdown file, When looking for a dimension table, Then only the owner holds one
            const holders = skillMarkdown()
                .filter(([, text]) => /^\|\s*Target fit\s*\|/m.test(text) || /^\|\s*Future change cost\s*\|/m.test(text))
                .map(([rel]) => rel);
            assert.deepEqual(holders, [OWNER_REL], 'exactly one file holds the review dimension table');
            // Both reviews point to it with a read-before-review instruction
            assert.match(fullMode(), /\*\*\[BLOCKING\]\*\* Read `\.claude\/skills\/shared\/review-dimensions\.md` in full before the first review pass/);
            assert.match(planReview(), /\*\*\[BLOCKING\]\*\* Read `\.claude\/skills\/shared\/review-dimensions\.md` in full and work its dimensions as todos/);
            // Boundary: the plan review names the profile rule of the owner instead of copying the light set
            assert.match(planReview(), /scaled by the plan profile as its "A plan's profile picks the set" rule states/);
            assert.doesNotMatch(planReview(), /Goal alignment, Future change cost, Decision readiness/, 'the light set has one owner');
        }
    },
    {
        name: 'TC-RVQ-002 every applicable dimension is a todo closed with tool evidence, and the list carries the new angles',
        skip: SKIP,
        fn: () => {
            const text = owner();
            assert.match(text, /\*\*One todo per applicable dimension, created before judging\.\*\*/);
            assert.match(text, /A dimension applies when its subject exists in the artifact; otherwise close its todo `N\/A` with a one-line reason/);
            assert.match(text, /Close each todo with its verdict \(`PASS` \/ `FINDING` \/ `N\/A`\) and the evidence a tool returned/);
            assert.match(text, /A todo closed without evidence counts as unchecked/);
            assert.match(text, /Re-read it from disk; never judge it from memory of the conversation/);
            const names = dimensionNames(text);
            for (const name of [
                'Target fit',
                'Goal alignment',
                'Rationale depth',
                'Trade-off honesty',
                'Behavioral risk',
                'Cross-boundary impact',
                'Test/spec/doc sync',
                'Future change cost',
                'Outsider read',
                'Decision readiness'
            ]) {
                assert.ok(names.includes(name), `the list holds ${name}`);
            }
            assert.equal(new Set(names).size, names.length, 'no dimension appears twice');
            assert.match(text, /\| Future change cost \|[^\n]*smallest change at the root cause[^\n]*searched for \(cite the search and 3 siblings\)/);
            assert.match(
                text,
                /\| Outsider read \|[^\n]*relies on but does not define or link[^\n]*Each item is a finding; its fix adds the item to the artifact or links it/
            );
            assert.match(text, /\| Decision readiness \|[^\n]*settled or explicitly blocked[^\n]*Local mechanics stay with the builder/);
        }
    },
    {
        name: 'TC-RVQ-003 plan review scales with the plan profile and keeps its plan-only checks',
        skip: SKIP,
        fn: () => {
            const text = planReview();
            // The profile split has one owner, the dimension list both plan review and plan creation's review read
            assert.match(
                owner(),
                /\*\*A plan's profile picks the set\.\*\* For a `\/plan` plan, the light profile works Goal alignment, Future change cost, Decision readiness and Test\/spec\/doc sync; a full profile, or no profile declared, works every applicable dimension, Outsider read included in any session\./
            );
            assert.match(owner(), /Any other artifact works every applicable dimension\./);
            // The three plan-only checks live in the owner too, so plan creation's own review reaches them
            assert.match(
                owner(),
                /Every plan profile also runs three plan-only checks: Is the outcome governed by a clear owner\/spec, with non-goals and no silent expansion\?/
            );
            assert.match(text, /\*\*Plan-only checks \(every profile\):\*\* the three the same rule names/);
            assert.match(owner(), /Is discovery bounded, with a named way to settle each uncertainty\?/);
            assert.match(
                owner(),
                /Does the `Not yet specified` list hold only items that cannot yet be stated as a precise question, and no product-intent, public-contract or irreversible decision parked there\?/
            );
            // Plan creation's Self-Review Pass works the same dimensions, scaled by the plan profile
            assert.match(
                read(SKILLS, 'plan', 'SKILL.md'),
                /That pass works the shared review dimensions as todos, scaled by the plan profile as `\.claude\/skills\/shared\/review-dimensions\.md` states \(the `\/why-review` pass reads that file, so plan creation loads no mode file for it\), and records each dimension's verdict under `## Self-Review`/
            );
            // And the high-attention summary lines name the same risk-scaled self-review and the standalone close
            assert.equal(
                (
                    read(SKILLS, 'plan', 'SKILL.md').match(
                        /`\/why-review` self-review[^\n]*\(one round; up to five for a high-risk full-profile plan\)[^\n]*a standalone run ends with the one Standalone Close question/g
                    ) || []
                ).length,
                3,
                'Summary, Workflow and Main steps lines name the risk-scaled self-review and the close'
            );
            assert.doesNotMatch(read(SKILLS, 'plan', 'SKILL.md'), /one `\/why-review` fix pass/);
            // And its depth follows the plan's risk: a high-risk full plan gets a fix loop, every other plan one round
            assert.match(
                read(SKILLS, 'plan', 'SKILL.md'),
                /A full-profile plan with a one-way, cross-module, public-contract, data or security decision runs the pass as a fix loop: review, fix, then freshly review the fixed plan, up to five rounds, stopping when a fresh pass finds no MEDIUM or higher finding\. For every other plan the loop runs one round/
            );
            // Boundary: outsider read is never limited to the session that drafted the plan
            assert.doesNotMatch(text, /Outsider read[^\n]*only (when|in) (this|the) session/i);
            assert.doesNotMatch(owner(), /Outsider read[^\n]*only (when|in) (this|the) session/i);
        }
    },
    {
        name: 'TC-RVQ-004 plan validation and execution load no review dimension text',
        skip: SKIP,
        fn: () => {
            for (const parts of [
                ['plan', 'references', 'plan-quality-checklist.md'],
                ['plan', 'references', 'mode-validate.md'],
                ['plan', 'references', 'mode-execute.md']
            ]) {
                const text = read(SKILLS, ...parts);
                const rel = parts.join('/');
                assert.doesNotMatch(text, /review-dimensions\.md/, `${rel} loads no pointer to the dimension list`);
                assert.doesNotMatch(text, /^\|\s*(Outsider read|Decision readiness|Target fit)\s*\|/m, `${rel} carries no dimension rows`);
            }
            // Boundary: the plan review guidance is the one plan load that points to the list
            assert.match(planReview(), /review-dimensions\.md/);
        }
    },
    {
        name: "TC-RVQ-005 no review rule forces a helper agent; starting one is the reviewer's choice",
        skip: SKIP,
        fn: () => {
            // Property: no skill file still requires a new helper agent for every round or re-review
            for (const [rel, text] of skillMarkdown()) {
                assert.doesNotMatch(text, /every round spawns a NEW `Agent` call/, `${rel} forces a new agent every round`);
                assert.doesNotMatch(text, /fully restart with a fresh zero-memory/, `${rel} forces a fresh zero-memory reviewer`);
                assert.doesNotMatch(text, /fix → fresh sub-agent re-review/, `${rel} forces a sub-agent re-review`);
                assert.doesNotMatch(text, /run the review as a fresh sub-agent built as in/, `${rel} forces a fresh sub-agent task review`);
                assert.doesNotMatch(text, /each round uses a NEW fresh sub-agent/, `${rel} forces a new sub-agent every round`);
                assert.doesNotMatch(text, /Spawn `performance-optimizer` as Round 1/, `${rel} forces a Round 1 sub-agent`);
                assert.doesNotMatch(text, /Round 2 uses a fresh sub-agent/, `${rel} forces a Round 2 sub-agent`);
            }
            const guide = read(SKILLS, 'shared', 'sub-agent-selection-guide.md');
            assert.match(guide, /When a round uses a sub-agent, never reuse one from an earlier round/);
            assert.match(guide, /fix → fresh re-review of the settled target: re-read it from disk; a sub-agent is your call when the risk justifies its cost/);
            assert.doesNotMatch(guide, /\|\s*NEW fresh domain-specific agent\s*\|/);
            assert.match(
                read(SKILLS, 'work-item', 'references', 'review-type-task.md'),
                /Review the task from the saved file, not from memory of drafting it\.[^\n]*a fresh sub-agent is your call when the risk justifies its cost/
            );
            assert.match(
                read(SKILLS, 'work-item', 'references', 'mode-review.md'),
                /fully re-review the settled artifact, re-read from disk; when you choose a sub-agent for it, use a fresh `general-purpose` reviewer/
            );
            assert.match(
                owner(),
                /\*\*Fresh context is your call, never required\.\*\*[^\n]*A helper started for a round is never one reused from an earlier round/
            );
            // The optional outsider-read probe is not a review round, so the review-round prompt template does not bind it
            assert.match(
                owner(),
                /This probe is a comprehension check, not a review round: it returns the unresolved terms and contradictions it found and no findings or verdict/
            );
            // The probe is briefed with its reader and a cap, so repository vocabulary does not drown the real gaps
            assert.match(
                owner(),
                /Tell it who the reader is \(someone with the repository open\) and ask for at most 10 items, most misleading first: what neither the page nor a file it names resolves, and statements on the page that contradict each other/
            );
            // Boundary: the prompt template for a reviewer that does choose a helper agent remains
            assert.ok(fs.existsSync(path.join(SKILLS, 'shared', 'protocols', 'review-protocol-injection.md')), 'the helper prompt template remains');
        }
    },
    {
        name: 'TC-RVQ-006 fix rounds make the smallest proportionate fix, and the published copy matches its owner',
        skip: SKIP,
        fn: () => {
            const body = canonical('review-policy');
            assert.match(body, /fix validated findings at the evidenced owner with the smallest fix proportionate to each finding’s severity →/);
            const published = read(SKILLS, 'shared', 'protocols', 'review-policy.md').trim();
            assert.equal(published, body, 'the published review-policy copy is identical to its owner');
        }
    },
    {
        name: 'TC-RVQ-007 the specification audit runs a bounded, read-only meaning-level drift pass',
        skip: SKIP,
        fn: () => {
            const author = read(SKILLS, 'spec', 'references', 'author.md');
            const start = author.indexOf('### Mode: AUDIT (Staleness Detection)');
            assert.ok(start >= 0, 'the audit mode section exists');
            const audit = author.slice(start, author.indexOf('\n## ', start));
            assert.match(audit, /\*\*Meaning-level drift pass \(stale sections only\)\.\*\* For each module or section step 3 flagged stale, open one todo/);
            assert.match(audit, /Record each rule `PASS`, `MISSING` \(no enforcement found\) or `VIOLATED` \(the code does the opposite\)/);
            assert.match(audit, /ends each section with `N rules checked, M divergent`/);
            assert.match(audit, /The pass edits no spec/);
            // Boundary: an unchanged module is not checked
            assert.match(audit, /A module with no change since `last_updated` is not checked \(`0 rules checked`\)/);
            // One owner: the code-to-spec audit reaches the pass through the spec audit
            assert.match(audit, /`workflow-code-to-spec` audit reaches this pass through its `\/spec \[mode=audit\]` step/);
            assert.match(read(SKILLS, 'workflow-code-to-spec', 'SKILL.md'), /Mode `audit`:[^\n]*`\/spec \[mode=audit\]`/);
            assert.match(
                read(SKILLS, 'spec', 'SKILL.md'),
                /staleness report per section plus a bounded meaning-level drift pass over stale sections \(never mutates docs\)/
            );
        }
    },
    {
        name: 'TC-RVQ-008 a rationale review maps its required sections onto a /plan plan',
        skip: SKIP,
        fn: () => {
            const text = fullMode();
            assert.match(
                text,
                /\*\*A `\/plan` plan\*\* maps these rows onto its own sections: Problem Statement → §1 Outcome and boundaries, Alternatives Considered and Design Rationale → §2 Important technical decisions/
            );
            assert.match(text, /Risk Assessment → §7 Risks, Ownership → §3 Areas and owners/);
            // Boundary: other plans keep the generic rows, and the output checklist keeps every row
            assert.match(text, /A plan from another source keeps the rows as written/);
            for (const row of [
                '| 1   | Problem Statement',
                '| 2   | Alternatives Considered',
                '| 3   | Design Rationale',
                '| 4   | Risk Assessment',
                '| 5   | Ownership'
            ]) {
                assert.ok(text.includes(row), `output checklist keeps ${row}`);
            }
        }
    },
    {
        name: 'TC-RVQ-009 a consequential answer offers grill, review or skip; grill, brainstorm and rationale review point to the interview',
        skip: SKIP,
        fn: () => {
            // The answer-review rule owns the offer: one question, three options, and where it never fires
            const rule = read(SKILLS, 'shared', 'protocols', 'judgement-integrity.md');
            assert.match(rule, /7\. \*\*Offer a deeper check on a consequential answer\.\*\*/);
            assert.match(
                rule,
                /`ask` — close it with ONE question through the host's question tool \(a plain-text question when the host has none\), offering the one or two checks that fit best, plus \*\*skip\*\*/
            );
            assert.match(rule, /\*\*grill it\*\* \(`\/grill`: an interview that tests the answer against the user's own constraints/);
            assert.match(rule, /\*\*review it\*\* \(`\/why-review`: an adversarial review of its rationale, no interview\)/);
            // The answer decides, never the prompt's wording; each mode has its own close (TC-RVQ-012)
            assert.match(rule, /The answer decides this, never the prompt's wording/);
            assert.match(rule, /`suggest` — close it with ONE line naming the one or two checks that fit best; ask nothing, run nothing/);
            assert.match(rule, /`auto` — before replying, run `why-review` report-only on the draft/);
            assert.match(rule, /`auto` reads as `ask` while skill auto-trigger is off\./);
            assert.match(rule, /`off` — no offer; steps 1–6 still apply\./);
            assert.match(
                rule,
                /The same mode sets the mid-session plan question: `ask` and `auto` ask it, `suggest` turns it into one line before the work starts, `off` drops it\./
            );
            assert.match(rule, /\*\*skip\*\* \(keep the answer as it is\)/);
            assert.match(
                rule,
                /Put grill first when the answer rests on the user's preferences or constraints, and why-review first when it rests on evidence and reasoning\./
            );
            assert.match(rule, /or on a turn where the mid-session plan question applies, which replaces this offer\./);
            assert.match(
                rule,
                /Never ask after a lookup, a trivial answer or a routine edit; inside a running workflow, or at the end of a skill whose procedure owns its closing question or next step, since those cover it; from a sub-agent or headless run/
            );
            // Grill takes an earlier answer as its subject and names why-review as its complement
            const grill = read(SKILLS, 'grill', 'SKILL.md');
            assert.match(
                grill,
                /\| An answer, advice or plan you gave earlier in this conversation \| this skill: that answer is the subject, and the user decides each choice it made \|/
            );
            assert.match(
                grill,
                /this one puts the choices to the user by interview, `\/why-review` has the agent critique the rationale without interviewing the user/
            );
            assert.match(grill, /every assumption it made about the user's constraints; each assumption is a decision to ask/);
            // Brainstorm and a standalone rationale review offer the interview; workflow steps and sub-agents never do
            const brainstorm = read(SKILLS, 'brainstorm', 'SKILL.md');
            assert.match(
                brainstorm,
                /\*\*Stress-test offer:\*\* when run standalone with a user present, the next-steps question below lists grill the recommended option[^\n]*so the session still ends with one question\. Discovery mode has no single recommended option and lists no grill option\./
            );
            assert.match(brainstorm, /^\| `\/grill <report-path>` \| Stress-test the recommended option/m);
            assert.match(brainstorm, /A workflow step or a sub-agent run makes no offer/);
            const review = fullMode();
            assert.match(
                review,
                /\*\*Standalone review, material trade-offs left to the user:\*\* the completed report lists them and offers `\/grill` with the report path/
            );
            assert.match(review, /The offer is a pointer in the report, not a question, so the review still returns its report and asks nothing more\./);
            assert.match(review, /A review run by a workflow step, another skill or a sub-agent never offers it\./);
        }
    },
    {
        name: 'TC-RVQ-011 a standalone plan ends with one question: execute, deeper review or stop',
        skip: SKIP,
        fn: () => {
            const plan = read(SKILLS, 'plan', 'SKILL.md');
            const close = plan.slice(plan.indexOf('\n## Standalone Close\n'), plan.indexOf('\n<!-- PROTOCOL-GUIDES:START -->'));
            assert.ok(close.length > 40, 'the plan skill holds a Standalone Close section');
            // One question with three options, after the validation chain ran or exited
            assert.match(
                close,
                /ends with one question through the host's question tool, after the validation chain ran or took one of its exits: \*\*execute now\*\* \(`\/plan --mode=execute <plan-path>`\) · \*\*deeper review first\*\* \(`\/plan --mode=review --fix-loop <plan-path>`, up to five rounds\) · \*\*stop here\*\*/
            );
            // A reasoned recommendation, and only the answer starts the next run
            assert.match(
                close,
                /Recommend execute when the self-review left no open finding and validation passed; recommend the deeper review when a finding stayed open, validation was skipped, or the plan is full-profile with a one-way or cross-module decision whose self-review ran one round or none/
            );
            assert.match(close, /Act only on the answer\./);
            // Boundary: workflows, calling skills and contexts that cannot ask never get the question
            assert.match(
                close,
                /Ask nothing when a workflow owns this run, when another skill runs plan creation as one of its steps, or when this context cannot reach the user/
            );
            // And plan creation still never runs review or execute on its own
            assert.match(plan, /plan creation never chains into them; the Standalone Close question offers them, and the user's answer starts one/);
        }
    },
    {
        name: 'TC-RVQ-013 recommended options are ranked by one owned set of criteria at every decision step',
        skip: SKIP,
        fn: () => {
            const protocol = tag => read(SKILLS, 'shared', 'protocols', `${tag}.md`);
            const body = protocol('core-engineering-principles');
            // Any option put to the user counts, a brainstorm included, and the user still decides
            assert.match(
                body,
                /compare, recommend or settle an option, or ask the user to choose one: a brainstorm, [^\n]*business rule or spec, [^\n]*or any other choice\. It shapes the options you offer and the one you recommend; the user still decides/
            );
            // Specialist scoring keeps its job, and a question with nothing to weigh stays plain
            assert.match(
                body,
                /required scoring [^\n]*still ranks the options left; these criteria separate close scores, and a pick that overrides the score names the criterion that decides it/
            );
            assert.match(body, /ask for a fact, an approval or a next step with nothing to weigh as a plain question/);
            // Must-haves filter first: no criterion can buy back a missed outcome, invariant or security rule
            assert.match(
                body,
                /First drop any option that misses the required outcome, an invariant, security or a stated constraint\. Rank the rest on evidence/
            );
            // Each criterion states its requirement, not only its name
            for (const rule of [
                /\*\*Long-term gain\*\* — [^\n]*The smallest first diff does not win by itself/,
                /\*\*Domain coverage\*\* — [^\n]*existing data, work in flight[^\n]*serves them all and takes a new case by addition; name any case left out/,
                /\*\*Flexible configuration\*\* — [^\n]*default keeps today's behavior\. Invariants and security controls are never switches/,
                /\*\*Fit and fallback\*\* — [^\n]*defined, visible and safe fallback applies; it never hides an error or weakens a control/,
                /\*\*Safe upgrade and migration\*\* — [^\n]*Where existing use must continue, old and new versions and their consumers work side by side[^\n]*Remove the old path only when evidence shows nothing uses it/,
                /\*\*Rollback\*\* — [^\n]*without breaking existing use or losing data written since[^\n]*the user's confirmation/
            ])
                assert.match(body, rule);
            // Boundary: flexibility is evidenced, scope never grows silently and a trivial choice needs no comparison
            assert.match(body, /neither the smallest patch nor the most machinery, then build it with the smallest change that delivers it/);
            // Simplicity rules never choose the option, except as a must-have (an AI autonomy limit stays binding)
            assert.match(
                body,
                /Simplicity rules \(YAGNI, KISS, "simplest", "smallest"\) shape how the pick is built; they choose it only as a must-have, such as the lowest AI autonomy that works/
            );
            for (const [where, text, oldRule] of [
                [
                    'architecture design',
                    read(SKILLS, 'architecture', 'references', 'mode-design.md'),
                    /Among survivors take the \*\*SIMPLEST|choose the simplest architecture that satisfies|Simplest architecture that meets requirements/
                ],
                [
                    'architecture knowledge',
                    read(REPO_ROOT, '.claude', 'docs', 'architecture-knowledge.md'),
                    /Among survivors take the \*\*SIMPLEST|QUANTIFIED attributes wins/
                ],
                ['plan solution design', read(SKILLS, 'plan', 'references', 'engine-solution-design.md'), /Prefer simple solutions over complex ones/]
            ]) {
                assert.match(
                    text,
                    /[Pp]ick (?:among survivors|the option) by "Choosing between options" in `\.claude\/skills\/shared\/protocols\/core-engineering-principles\.md`, then/,
                    where
                );
                assert.doesNotMatch(text, oldRule, where);
            }
            assert.match(
                canonical('scale-ready-foundation'),
                /Smallest architecture that delivers the chosen option and measured needs\.\*\* Pick the option by "Choosing between options"/
            );
            assert.match(canonical('scale-ready-foundation:reminder'), /smallest architecture that delivers the chosen option/);
            // Reviews and the architect agents judge the size of the chosen option, never a smaller option in its place
            assert.match(owner(), /smallest change at the root cause that delivers the option chosen by "Choosing between options"/);
            for (const agent of ['architect.md', 'solution-architect.md']) {
                const text = read(REPO_ROOT, '.claude', 'agents', agent);
                assert.match(text, /[Pp]ick the option by "Choosing between options", then the simplest (?:design|architecture) that delivers it/, agent);
                assert.doesNotMatch(text, /choose the simplest solution that works|recommend (?:the )?simplest viable architecture/, agent);
            }
            // Technology research applies the criteria in its scoring step, after the score
            const stack = read(SKILLS, 'tech-stack-research', 'SKILL.md');
            const matrix = stack.slice(stack.indexOf('\n## Step 4: '), stack.indexOf('\n## Step 5: '));
            assert.match(matrix, /drop options that miss a must-have/);
            assert.doesNotMatch(matrix, /Choosing between options/);
            assert.match(
                stack.slice(stack.indexOf('\n## Step 5: '), stack.indexOf('\n## Step 6: ')),
                /The score ranks the options left\. Separate close scores by "Choosing between options"[^\n]*to recommend a lower-scoring option, name the criterion that outweighs its score/
            );
            // The domain gate names the domain-case decision
            assert.match(canonical('domain-entity-change-gate'), /invariants\/failures, domain cases\/variation, consistency\/concurrency/);
            assert.match(body, /for a case that is only plausible, keep a cheap seam open instead of building it/);
            assert.match(body, /Work beyond the request follows the task's scope rules and is never added silently/);
            // A specific recommendation rule keeps its say; a simplicity rule never gains one
            assert.match(
                body,
                /These criteria are opinionated defaults: the project's own rules and accepted decisions come first, but never waive a required gate\. Otherwise, except for simplicity rules, a more specific rule that sets which options to offer, which one to recommend or their order still decides \(such as a workflow's activation tier or the plan's closing question\)/
            );
            // Every other clause of BR-RVQ-13: upkeep, coming cases, the evidence limit, one-way steps, first steps, disclosure
            for (const clause of [
                /\*\*Long-term gain\*\* — [^\n]*minus the cost to build, run and maintain it/,
                /\*\*Domain coverage\*\* — [^\n]*and the ones its rules, specs or roadmap show coming/,
                /\*\*Rollback\*\* — [^\n]*A step that cannot be undone goes last, on its own, with a recovery plan/,
                /\*\*Flexible configuration\*\* — what varies by user, context or time is validated configuration or policy whose default/,
                /\*\*Fit and fallback\*\* — it works with the project's current structure, data and conventions and can be adopted in steps/,
                /\*\*Safe upgrade and migration\*\* — contracts grow by addition or version/,
                /Build flexibility for real and evidenced cases;/,
                /Each setting, fallback and compatibility path must earn its test and upkeep cost, and a temporary one names its removal condition/,
                /When the best option is too large for now, recommend its first safe step/,
                /For a material choice, show how the options differ on the criteria that separate them, what the pick sacrifices and what would change it/,
                /Skip a criterion that does not apply/
            ])
                assert.match(body, clause);
            assert.match(body, /Decide a trivial, reversible choice without a comparison/);
            assert.match(body, /Judge a recommended option by the option criteria above/);
            // Every kind of choice, every domain case and every failure state is named, not only the first of each list
            for (const list of [
                'a brainstorm, plan, interview, business rule or spec, domain model, feature, refactor, fix, upgrade or any other choice',
                'value delivered and future cost saved',
                'list the cases the domain really has (variants, roles, states, edge cases, existing data, work in flight)',
                'When the new part is off, missing or failing',
                '(such as expand → migrate → contract)',
                'Recommend the best long-term balance',
                '(such as RICE, Kano or a weighted matrix)'
            ])
                assert.ok(body.includes(list), `the owner names "${list}"`);
            // The digest names the full rule, so a reader can reach it
            assert.match(protocol('critical-thinking-mindset'), /build no speculative machinery \(`SYNC:core-engineering-principles`\)/);
            // A review fix keeps its own size rule (BR-RVQ-06)
            assert.match(body, /In a review fix round, `SYNC:review-policy` sets the size of each fix/);
            // One owner: the canonical source states the criteria exactly once
            assert.equal(read(SKILLS, 'shared', 'sync-inline-versions.md').split('**Domain coverage** — ').length - 1, 1, 'one canonical copy of the criteria');
            // The always-delivered digest and the concise profile name every criterion
            for (const [tag, source] of [
                ['critical-thinking-mindset', protocol('critical-thinking-mindset')],
                ['concise-agent-core', protocol('concise-agent-core')],
                ['the reminder', canonical('core-engineering-principles:reminder')]
            ]) {
                const line = source.split('\n').find(text => /long-term gain/.test(text));
                assert.ok(line, `${tag} carries the option criteria`);
                assert.match(
                    line,
                    /ask the user to choose \(brainstorms, business and spec choices included\)|user\/business choices included|any choice you put to the user included/,
                    `${tag} covers choices put to the user`
                );
                assert.match(line, /business (?:and|or) spec choices|user\/business choices/, `${tag} covers business choices`);
                assert.match(
                    line,
                    /[Uu]nless a (?:project or more specific )?rule sets them|a project or more specific rule that sets them still decides/,
                    `${tag} yields to a specific rule`
                );
                for (const term of [
                    /viable|fails a must-have/,
                    /speculative/,
                    /domain (?:case|coverage)/,
                    /configura(?:tion|bility)/,
                    /\bfit\b/,
                    /fallback/,
                    /old(?: and |\/)new/,
                    /rollback/
                ])
                    assert.match(line, term, tag);
            }
            // The guide line, also the concise profile's lookup key, names option choice in its summary and trigger
            const tags = JSON.parse(read(SKILLS, 'shared', 'protocol-groups.json')).groups.design.tags;
            assert.match(tags['core-engineering-principles'].summary, /how to choose between options/);
            assert.match(tags['core-engineering-principles'].when, /choosing between options/);
            // Each step that settles an option points at the owner instead of keeping its own list
            const pointer = '"Choosing between options" in `.claude/skills/shared/protocols/core-engineering-principles.md`';
            const plan = read(SKILLS, 'plan', 'SKILL.md');
            const decisions = plan.slice(plan.indexOf('\n### 2. Important technical decisions\n'), plan.indexOf('\n### 3. Areas and owners to touch\n'));
            for (const [where, text] of [
                ['decision-interview', protocol('decision-interview')],
                ['plan decisions', decisions],
                ['domain-analysis', read(SKILLS, 'domain-analysis', 'SKILL.md')],
                ['brainstorm', read(SKILLS, 'brainstorm', 'SKILL.md')],
                ['brainstorm, several opportunities', read(SKILLS, 'brainstorm', 'references', 'brainstorm-multi-opportunity-mode.md')],
                ['tech-stack-research', read(SKILLS, 'tech-stack-research', 'SKILL.md')]
            ])
                assert.ok(text.includes(pointer), `${where} points to the option criteria`);
            // Each step keeps its own rule beside the pointer: the cases to list, the scoring that still ranks, the size of the pick
            for (const [rel, rules] of [
                [
                    '.claude/skills/domain-analysis/SKILL.md',
                    [
                        'Before settling a model, list the domain cases it must serve, as the **Domain cases and variation** row of `references/entity-quality.md` asks',
                        'When more than one model fits, pick the recommendation by "Choosing between options"',
                        'domain cases not served'
                    ]
                ],
                [
                    '.claude/skills/domain-analysis/references/entity-quality.md',
                    [
                        'Real variants, roles, states, historical data and in-flight work, plus evidenced upcoming cases',
                        'what varies as data, policy or type',
                        'how a new case is added without rewriting existing ones'
                    ]
                ],
                [
                    '.claude/skills/brainstorm/SKILL.md',
                    [
                        'RICE and Kano rank which idea comes first. Compare how each option would be done, and separate close scores, by "Choosing between options"',
                        'the option criteria that separate it'
                    ]
                ],
                [
                    '.claude/skills/brainstorm/references/brainstorm-multi-opportunity-mode.md',
                    ['RICE sets the order; say what separates close scores by "Choosing between options"']
                ],
                [
                    '.claude/skills/plan/SKILL.md',
                    [
                        'Pick each choice by "Choosing between options"',
                        'When a decision changes existing behavior, data or a contract, also state how old and new work side by side'
                    ]
                ],
                ['.claude/skills/plan/references/engine-solution-design.md', ['then build it simply']],
                [
                    '.claude/skills/architecture/references/mode-design.md',
                    [
                        'then take the simplest design that delivers the pick',
                        'Simplest architecture that delivers the chosen option',
                        'pick the architecture by "Choosing between options", then the simplest design that delivers it within measured needs'
                    ]
                ],
                [
                    '.claude/docs/architecture-knowledge.md',
                    ['then take the simplest design that delivers the pick', 'Simplest design that delivers the chosen option and the QUANTIFIED attributes']
                ],
                ['.claude/agents/solution-architect.md', ['- **YAGNI/KISS/DRY** — pick the option', '**IMPORTANT MUST ATTENTION** pick the option']]
            ]) {
                const text = read(REPO_ROOT, ...rel.split('/'));
                for (const rule of rules) assert.ok(text.includes(rule), `${rel} keeps "${rule}"`);
            }
            // Decision cards cover every kind of choice, not only engineering or domain ones
            assert.match(protocol('decision-interview'), /Pick the options and the recommended one by "Choosing between options"/);
            assert.match(decisions, /how old and new work side by side, the fallback, and how each step rolls back, or `N\/A` with a reason/);
            assert.match(
                read(SKILLS, 'grill', 'SKILL.md'),
                /every domain case to serve · what must be configurable · data and state · old and new versions side by side · failure, fallback, recovery and rollback/
            );
            assert.match(
                read(SKILLS, 'domain-analysis', 'references', 'entity-quality.md'),
                /\| Domain cases and variation \| [^\n]*historical data and in-flight work[^\n]*cases left out, with the reason\. \|/
            );
        }
    },
    {
        name: 'TC-RVQ-014 business and spec choices are analyzed and recommended by the same criteria in business terms',
        skip: SKIP,
        fn: () => {
            const body = read(SKILLS, 'shared', 'protocols', 'core-engineering-principles.md');
            const business = body.split('\n').find(line => line.startsWith('> **Business and spec choices**')) || '';
            // One owner reads each criterion in the project's own domain terms: value, cases, flexibility, fit, side by side, withdrawal
            for (const rule of [
                "(such as scope, rules, policies, roles, processes, states or limits) use the same criteria in the project's own domain terms",
                'lasting value for the people and organization served, after running costs',
                'every real user group, role, context, exception, existing record and case in progress',
                "a policy with an owner, allowed range and a default that keeps today's rule",
                'it fits current processes, with a stated exception or manual path',
                'old and new rules can run side by side, stating which applies to existing records and cases in progress',
                'it can be withdrawn without breaking commitments or losing history'
            ])
                assert.ok(business.includes(rule), `the owner states "${rule}"`);
            // Boundary: obligations are must-haves, specs stay technology-free and no business fact is invented
            assert.match(business, /Laws, regulations and binding agreements are must-haves; so is an approved hard rule until its owner changes it/);
            assert.match(business, /Describe behavior, not technology\. Use evidenced business facts; ask for a missing one, never invent it/);
            // Every project kind can use the guidance: no word assumes a commercial product, an app or one market
            const criteria = body.slice(body.indexOf('> **Choosing between options**'), body.indexOf('> **By phase:**'));
            assert.ok(criteria.length > 1000, 'the criteria are found');
            const authoring = read(SKILLS, 'spec', 'references', 'author.md');
            const lineOf = (text, part) => text.split('\n').find(line => line.includes(part)) || '';
            for (const [where, text] of [
                ['criteria', criteria],
                ['reminder', canonical('core-engineering-principles:reminder')],
                ['digest', lineOf(read(SKILLS, 'shared', 'protocols', 'critical-thinking-mindset.md'), '**Choosing options:**')],
                ['spec writing', authoring.slice(authoring.indexOf('\n## Business Choices\n'), authoring.indexOf('\n## Native Profile Procedure\n'))],
                ['refinement', lineOf(read(SKILLS, 'work-item', 'references', 'mode-refine.md'), '**Business options:**')]
            ]) {
                assert.ok(text.length > 50, `${where} is found`);
                assert.doesNotMatch(
                    text,
                    /\b(?:customers?|clients?|apps?|applications?|regions?|pricing|prices?|refunds?|shops?|tenants?)\b/i,
                    `${where} stays generic`
                );
            }
            const questions = read(SKILLS, 'spec', 'references', 'clarify-interview.md');
            assert.match(questions, /serve every real user group, role, context, exception/);
            assert.match(questions, /varies by user group, context or time fixed/);
            // The lookup trigger names business choices
            const tags = JSON.parse(read(SKILLS, 'shared', 'protocol-groups.json')).groups.design.tags;
            assert.match(tags['core-engineering-principles'].when, /choosing between options, technical or business/);
            // Spec writing analyzes first, in every profile, and never settles an unanswered choice
            const author = read(SKILLS, 'spec', 'references', 'author.md');
            const start = author.indexOf('\n## Business Choices\n');
            const native = author.indexOf('\n## Native Profile Procedure\n');
            assert.ok(start > 0 && start < native, 'the section comes before both profile procedures');
            const section = author.slice(start, native);
            const pointer = '"Choosing between options" in `.claude/skills/shared/protocols/core-engineering-principles.md`';
            for (const rule of [
                'Applies to every profile, in `draft`, and in `update` or `amend` when the intended behavior changes',
                'Before you write a scope boundary, rule, policy, role, process, state or limit that the source leaves open',
                'Name each real user group, role, context, exception, existing record and case in progress, with its source',
                'A missing business fact is a question, never a guess',
                `Describe 2–4 workable options in the project's own domain terms and pick the recommendation by ${pointer}`,
                'With only one workable option, say why',
                'Where they apply, state which values can change, who may change them, their allowed range and default, the exceptions, what happens to existing records and cases in progress, and how the rule is changed or withdrawn',
                'When a later `[mode=clarify]` step of the same run will ask, or no user can answer, do not ask here',
                'record each material choice as an open question, with its options and the recommendation. Otherwise put it to the user now',
                'Until it is answered, keep it as an open question and never write it as settled behavior',
                "Record the choice, the alternatives and the reason in the run's decision log, or in the run report when there is none",
                '`init` and `audit` describe the system as it is',
                'and never choose a new rule. They add no checks: among the rules they already read',
                'list each one that is undecided, or fixed where real cases vary, in a separate part of the report',
                'An audit keeps that list outside its drift list and its `N rules checked, M divergent` totals'
            ])
                assert.ok(section.includes(rule), `spec writing keeps "${rule}"`);
            assert.ok(author.includes('- [Business Choices](#business-choices)'), 'the contents list links the section');
            assert.match(author, /The drift list holds only the divergent rules with their evidence/);
            // Spec questions, refinement, the roadmap and the interview analyze the same points
            for (const [rel, rules] of [
                [
                    ['spec', 'references', 'clarify-interview.md'],
                    [
                        'leave one out without saying so?',
                        'with an owner, allowed range and default?',
                        'context, exception, existing record and case in progress',
                        'fixed, rather than a policy',
                        'Which version applies to existing records and cases in progress, and how',
                        'is the rule changed or withdrawn?',
                        'Where more than one option works, pick the recommendation by',
                        pointer
                    ]
                ],
                [
                    ['work-item', 'references', 'mode-refine.md'],
                    [
                        'when a scope boundary, rule, policy, role, process, state or limit has more than one workable version',
                        'no governing spec or decision settles it',
                        'list the real cases it must serve, including exceptions and cases in progress',
                        `Compare 2–4 options in the project's own domain terms and pick the recommendation by ${pointer}`,
                        'Ask material choices in Phase 7 within its question limit, highest impact first',
                        'Until a choice is answered, keep it out of rules and acceptance criteria and list it under **Open Items**, with the options and the recommendation',
                        '(Assumptions, Dependencies, Edge Cases, Business Options, Entities,',
                        '| **Business Options** | "Which rule should apply, who can change it, and what happens to cases in progress?"'
                    ]
                ],
                [['product-roadmap', 'SKILL.md'], [`a recommendation grounded in the request and picked by ${pointer}`]],
                [['grill', 'SKILL.md'], ['business rules, who may change them and what happens to cases in progress']]
            ]) {
                const text = read(SKILLS, ...rel);
                for (const rule of rules) assert.ok(text.includes(rule), `${rel.join('/')} keeps "${rule}"`);
            }
        }
    }
];

module.exports = { name: 'review-quality', tests };
