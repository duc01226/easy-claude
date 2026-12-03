'use strict';

/**
 * Question Quality Gate — the universal rule for asking the user anything.
 *
 * One universal protocol owns the pre-question brief, the per-option gain/cost, the
 * recommendation rule, one decision per question, host rendering, the plain-text fallback
 * and the no-channel handoff. `decision-interview` keeps the interview-round rules and
 * delegates the card format here; the universal pointer names the gate without restating it.
 *
 * Coverage:
 *   TC-QQG-001 — the gate is a universal tag in an authored bin, published, and the bin fits.
 *   TC-QQG-002 — the gate states the six rules, the four host limits, the fallback and the block.
 *   TC-QQG-003 — the universal pointer and the interview delegate to the gate without duplicating it.
 */

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const { isFrameworkRepo } = require('../lib/framework-repo-guard.cjs');

const REPO_ROOT = path.resolve(__dirname, '..', '..', '..', '..');
const SKIP = isFrameworkRepo(REPO_ROOT) ? false : "asserts the framework repo's own question-quality protocol (framework-repo signal)";
const SKILLS = path.join(REPO_ROOT, '.claude', 'skills');
const TAG = 'question-quality-gate';
const read = (...parts) => fs.readFileSync(path.join(...parts), 'utf8').replace(/\r\n/g, '\n');

/** The canonical body of `tag` in sync-inline-versions.md, without its heading. */
function canonical(tag) {
    const text = read(SKILLS, 'shared', 'sync-inline-versions.md');
    const start = text.indexOf(`\n## SYNC:${tag}\n`);
    assert.ok(start >= 0, `canonical SYNC:${tag} exists`);
    const from = start + `\n## SYNC:${tag}\n`.length;
    return text.slice(from, text.indexOf('\n---\n', from)).trim();
}

const tests = [
    {
        name: 'TC-QQG-001 the question-quality gate is universal, binned, published and fits its authored bin',
        skip: SKIP,
        fn: () => {
            const registry = JSON.parse(read(SKILLS, 'shared', 'protocol-groups.json'));
            const universal = registry.groups.universal;
            assert.ok(universal.tags[TAG], 'the gate is a universal tag');
            assert.ok(universal.tags[TAG].summary && universal.tags[TAG].summary.trim(), 'summary is set');
            assert.ok(universal.tags[TAG].when && universal.tags[TAG].when.trim(), 'when is set');
            const owners = Object.entries(registry.groups).filter(([, group]) => group.tags && group.tags[TAG]);
            assert.equal(owners.length, 1, 'the gate belongs to exactly one group');
            assert.equal(owners[0][0], 'universal', 'the gate is delivered by the universal hook');
            assert.ok(universal.bins.flat().includes(TAG), 'the gate appears in an authored bin exactly once');
            assert.equal(universal.bins.flat().filter(tag => tag === TAG).length, 1, 'the gate is listed once');
            const bin = universal.bins.find(tags => tags.includes(TAG));
            const chars = bin.reduce((total, tag) => total + canonical(tag).length, 0);
            assert.ok(chars <= 9500, `the gate's bin renders ${chars} chars, over the 9,500-char bin`);
            assert.ok(fs.existsSync(path.join(SKILLS, 'shared', 'protocols', `${TAG}.md`)), 'the published protocol file exists');
        }
    },
    {
        name: 'TC-QQG-002 the gate states the brief, option trade-offs, recommendation, host matrix, fallback and block',
        skip: SKIP,
        fn: () => {
            const body = canonical(TAG);
            // The brief is before the call, with the five fields and a stake-scaled depth
            assert.match(body, /Brief before the call/);
            assert.match(body, /the decision in one sentence/);
            assert.match(body, /why it is needed now and what it blocks/);
            assert.match(body, /what changes after the answer/);
            assert.match(body, /what happens with no answer/);
            assert.match(body, /The user must never need to open a file to answer/);
            // Every option carries its trade-off and the recommendation rule
            assert.match(body, /Every option carries its trade-off/);
            assert.match(body, /what it gives/);
            assert.match(body, /what it costs or sacrifices/);
            assert.match(body, /who pays and when/);
            assert.match(body, /reversible or one-way/);
            assert.match(body, /recommended option first, marked `\(Recommended\)`, with the reason and what would change it/);
            assert.match(body, /50\/50 or the choice is a user preference/);
            assert.match(body, /"no trade-off" requires naming the dimensions checked/);
            // One decision per question, no fact lookups, free-form is valid, autonomy is respected
            assert.match(body, /One decision per question; ask only a real choice/);
            assert.match(body, /A genuinely free-form answer is valid/);
            assert.match(body, /decision autonomy/);
            // The four host limits
            assert.match(body, /Claude Code `AskUserQuestion`: 1-4 questions, 2-4 options, header ≤12 chars/);
            assert.match(
                body,
                /Codex `request_user_input` \(Plan, blocking\) or `request_user_input_async` \(Default\): 1-3 questions, 2-3 options, header ≤12/
            );
            assert.match(body, /silence is not an answer/);
            assert.match(body, /OpenCode `question`: header ≤30/);
            assert.match(body, /Antigravity `ask_question`/);
            assert.match(body, /labels only/);
            assert.match(body, /is_multi_select/);
            assert.match(body, /separate step/);
            assert.match(body, /do not add a manual "Other"/);
            // Fallback and no channel
            assert.match(body, /No usable tool → the same brief and numbered options in plain text/);
            assert.match(body, /A tool acknowledgement is not an answer/);
            assert.match(body, /A sub-agent or headless run cannot ask/);
            // The closing block is present and names the five checks
            assert.match(body, /\*\*BLOCKED until:\*\* the brief is visible before the call/);
            assert.match(body, /every option names a gain and a cost/);
            assert.match(body, /the recommendation is first and reasoned/);
            assert.match(body, /the no-answer consequence is stated/);
            assert.match(body, /the host's real limits are respected/);
        }
    },
    {
        name: 'TC-QQG-003 the universal pointer and decision-interview delegate to the gate without duplicating it',
        skip: SKIP,
        fn: () => {
            const mindset = canonical('critical-thinking-mindset');
            assert.match(mindset, /Ask the user with the host's native question tool under the universal question-quality gate/);
            assert.doesNotMatch(mindset, /Claude Code `AskUserQuestion`, OpenCode `question`/);
            const interview = canonical('decision-interview');
            assert.match(interview, /\*\*Brief and cards per the universal question-quality gate\.\*\*/);
            assert.match(interview, /Render every question as the gate's decision card/);
            assert.match(interview, /the gate owns the option fields, the recommendation and the host rendering/);
            assert.doesNotMatch(interview, /gain\/cost\/who pays\/reversibility/);
            assert.doesNotMatch(interview, /each with what it gives, what it costs and who or what it affects/);
            assert.doesNotMatch(interview, /recommended option first, marked, with the reason and what would change it/);
            assert.doesNotMatch(interview, /whether the choice is easy to reverse/);
            assert.doesNotMatch(
                interview,
                /Claude Code `AskUserQuestion`|Codex `request_user_input`|Antigravity `ask_question`/,
                'the host matrix has one owner'
            );
        }
    },
    {
        name: 'TC-QQG-004 the canonical shared question prompts show context and per-option trade-offs',
        skip: SKIP,
        fn: () => {
            const protocol = name => read(SKILLS, 'shared', 'protocols', name);
            const integration = protocol('integration-test-sync-check.md');
            assert.match(integration, /question-quality brief/);
            assert.match(integration, /costs one test cycle/);
            assert.match(integration, /no extra cycle/);
            const translation = protocol('translation-sync-check.md');
            assert.match(translation, /question-quality brief/);
            assert.match(translation, /costs one sync cycle/);
            assert.match(translation, /no delay/);
            const review = protocol('review-policy.md');
            assert.match(review, /extra rounds cost time but may clear findings/);
            assert.match(review, /stopping ships with an unresolved report/);
            const verify = protocol('verify-last-order.md');
            assert.match(verify, /extend by a bounded number of rounds/);
            assert.match(verify, /stop with the unresolved report/);
            const workflow = read(SKILLS, 'shared', 'workflow-first-gate.md');
            assert.match(workflow, /most rigorous, slowest/);
            assert.match(workflow, /less overhead, gated/);
            assert.match(workflow, /fastest, lightest/);
        }
    }
];

module.exports = { name: 'question-quality-gate', tests };
