#!/usr/bin/env node
'use strict';

if ((require.main === module || !require.main) && require('./lib/framework-runtime.cjs').skipHook(module)) return;

/**
 * Question-quality reminder — a just-in-time nudge for the universal `question-quality-gate`.
 *
 * Two triggers, one owner:
 *   - UserPromptSubmit (also Antigravity PreInvocation, bridged): a broad question-likely prompt
 *     receives a compact checklist before the model composes a question. The reminder tells the
 *     model to ignore it when the prompt does not ask it to put a decision to the user.
 *   - PostToolUse on a question tool: a gap-only check flags a closed-choice payload with one
 *     option or an option missing its description (hosts that support descriptions). A free-form
 *     question with no options is valid and stays silent. Antigravity PostToolUse cannot inject
 *     context; its prompt-time path is the supported one.
 *
 * Advisory and fail-open: it never blocks, never reads target files and never writes prompt text,
 * option labels or user answers to logs or the ledger. Only a constant delivery key and the
 * reminder text are stored. Dedup uses the shared convention ledger, once per scope and about
 * 150K transcript tokens, with separate groups for the prompt and gap paths. Disable with
 * `CK_QUESTION_QUALITY_REMIND=0` or by removing the registrations.
 *
 * @hook UserPromptSubmit
 * @hook PostToolUse (AskUserQuestion|request_user_input|request_user_input_async|question|ask_question)
 */

const crypto = require('node:crypto');
const path = require('node:path');

const HOOK_NAME = 'question-quality-remind';
const DEFAULT_REINJECT_TOKENS = 150000;
const QUESTION_TOOLS = new Set(['AskUserQuestion', 'request_user_input', 'request_user_input_async', 'question', 'ask_question']);
const PROMPT_RE =
    /\b(?:ask(?:ing)? me|clarify|confirm|interview|give me (?:the )?options?|let me (?:choose|pick)|which (?:one|approach|option|way)|should (?:we|i)|do you (?:want|prefer)|would you (?:prefer|like)|choose|pick|options?|prefer|decision|uncertain|ambiguous|trade-?offs?|alternatives?|pros? (?:and|&) cons?)\b/i;
const PROMPT_REMINDER = `<!-- CK:QUESTION-QUALITY-REMINDER -->
**MUST ATTENTION** before putting a decision to the user: put a short context brief in normal message text first — the decision, why now, what you found, what changes, and what happens with no answer — then 2-4 real options, each with its gain, cost, who pays and reversibility, the recommended option first (or say why 50/50/user preference). One decision per question. If this prompt is not asking you to put a decision to the user, ignore this reminder.`;
const GAP_REMINDER = `<!-- CK:QUESTION-QUALITY-GAP -->
**MUST ATTENTION** the last question's options were structurally weak. For the next question: put the context brief in normal message text first, give every option a gain and a cost, put the recommended option first with its reason, and keep 2-4 real choices; a free-form question needs no invented options.`;

function isPlainObject(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function nonBlank(value) {
    return typeof value === 'string' && value.trim().length > 0;
}

/** Default stdout writer that resolves whether the payload actually reached the host. */
function defaultWrite(text, done) {
    let settled = false;
    const finish = ok => {
        if (!settled) {
            settled = true;
            done(ok);
        }
    };
    const onError = () => finish(false);
    process.stdout.once('error', onError);
    try {
        process.stdout.write(text, error => {
            if (!error) process.stdout.removeListener('error', onError);
            finish(!error);
        });
    } catch {
        process.stdout.removeListener('error', onError);
        finish(false);
    }
}

/**
 * A structural gap in a question payload, or '' when the payload is acceptable.
 * A free-form question (no options) is valid; only a closed choice with one option or a
 * described-option host missing a description is flagged. Labels are never echoed.
 */
function questionGap(input) {
    if (!isPlainObject(input) || !QUESTION_TOOLS.has(input.tool_name)) return '';
    const questions = isPlainObject(input.tool_input) ? input.tool_input.questions : undefined;
    if (!Array.isArray(questions)) return '';
    for (const question of questions) {
        if (!isPlainObject(question) || !Array.isArray(question.options)) continue;
        if (question.options.length === 0) continue;
        if (question.options.length === 1) return 'a closed choice offered only one option';
        for (const option of question.options) {
            if (isPlainObject(option) && nonBlank(option.label) && !nonBlank(option.description)) {
                return 'an option had no description';
            }
        }
    }
    return '';
}

/** Event kind this hook serves, or null to stay silent. */
function relevant(input) {
    if (!isPlainObject(input)) return false;
    if (input.hook_event_name === 'UserPromptSubmit') return PROMPT_RE.test(typeof input.prompt === 'string' ? input.prompt : '');
    if (input.hook_event_name === 'PostToolUse') return Boolean(questionGap(input));
    return false;
}

async function run(input, deps = {}) {
    try {
        if (!relevant(input)) return '';
        if (process.env.CK_QUESTION_QUALITY_REMIND === '0') return '';
        const delivery = require('./lib/protocol-delivery.cjs');
        const root = delivery.resolveRoot(input, deps);
        if (!root) return '';
        const ledger = require('./lib/convention-ledger.cjs');
        const store = path.join(root, ...delivery.STORE_SEGMENTS);
        const isGap = input.hook_event_name === 'PostToolUse';
        const gap = isGap ? questionGap(input) : '';
        const text = isGap ? `${GAP_REMINDER}\nGap: ${gap}.` : PROMPT_REMINDER;
        // The hash uses the static template, never the dynamic reason or any user content: a
        // wording change re-delivers, while different gap reasons stay deduped inside the window.
        const hashBasis = isGap ? GAP_REMINDER : PROMPT_REMINDER;
        const group = isGap ? `${HOOK_NAME}-gap` : `${HOOK_NAME}-prompt`;
        const payload = isGap ? JSON.stringify({ hookSpecificOutput: { hookEventName: input.hook_event_name, additionalContext: text } }) : text;
        const { BYTES_PER_TOKEN } = require('./lib/file-conventions.cjs');
        return await ledger.deliverWithCompaction({
            root: store,
            input: ledger.agentStartInput(input),
            group,
            // Hash the static reminder text (never prompt text, labels or answers), so a wording
            // change re-delivers while the same reminder stays deduped inside the window.
            hash: crypto.createHash('sha256').update(`${group}:v1:${hashBasis}`).digest('hex'),
            payload,
            settings: {
                reinjectAfterBytes: DEFAULT_REINJECT_TOKENS * BYTES_PER_TOKEN,
                reinjectAfterMinutes: null,
                blindReinjectAfterMinutes: null,
                compactionMarkers: [ledger.CODEX_COMPACTION_MARKER]
            },
            now: deps.now ?? Date.now(),
            failOpen: true,
            write: deps.write || defaultWrite
        });
    } catch {
        return ''; // advisory: malformed events, config or output failures never block work
    }
}

module.exports = { run, relevant, questionGap, PROMPT_REMINDER, GAP_REMINDER, DEFAULT_REINJECT_TOKENS };
if (require('./lib/hook-runner.cjs').isHookEntryPoint(module)) {
    require('./lib/hook-runner.cjs').runHook(HOOK_NAME, async input => {
        if (!input?.hook_event_name && typeof input?.event === 'string') input = { ...input, hook_event_name: input.event };
        await run(input);
    });
}
