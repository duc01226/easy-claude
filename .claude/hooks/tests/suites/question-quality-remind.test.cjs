'use strict';

// Protect the just-in-time question-quality reminder: a broad prompt trigger, a gap-only
// post-question check, independent dedup, fail-open behavior and no prompt content in
// output or ledger. Fixtures own their project, transcript and config.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const hook = require('../../question-quality-remind.cjs');
const { runHook } = require('../lib/hook-runner.cjs');

const ROOT = path.resolve(__dirname, '../../../..');
const HOOK = path.join(ROOT, '.claude/hooks/question-quality-remind.cjs');
const PROMPT_MARKER = '<!-- CK:QUESTION-QUALITY-REMINDER -->';
const GAP_MARKER = '<!-- CK:QUESTION-QUALITY-GAP -->';

function readTree(dir) {
    const files = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) files.push(...readTree(full));
        else if (entry.isFile()) files.push(full);
    }
    return files;
}

async function fixture(fn) {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'question-quality-'));
    const transcript = path.join(root, 'history.jsonl');
    fs.writeFileSync(transcript, '');
    const output = [];
    const fx = {
        root,
        transcript,
        output,
        event: extra => ({
            hook_event_name: 'UserPromptSubmit',
            session_id: 'main',
            cwd: root,
            transcript_path: transcript,
            prompt: 'continue',
            ...extra
        }),
        fire: async (event, extra = {}) => {
            output.length = 0;
            await hook.run(event, {
                projectRoot: root,
                write: (text, done) => {
                    output.push(text);
                    done(true);
                },
                ...extra
            });
            return output.join('');
        }
    };
    try {
        await fn(fx);
    } finally {
        fs.rmSync(root, { recursive: true, force: true });
    }
}

const tests = [];

tests.push({
    name: 'TC-QQR-001 a question-likely prompt receives the reminder once, and the broad trigger says to ignore a non-ask',
    fn: () =>
        fixture(async fx => {
            const first = await fx.fire(fx.event({ prompt: 'please ask me which approach to use' }));
            assert.match(first, new RegExp(PROMPT_MARKER));
            assert.match(first, /brief in normal message text first/);
            assert.match(first, /gain, cost, who pays and reversibility/);
            assert.match(first, /If this prompt is not asking you to put a decision to the user, ignore this reminder/);
            const second = await fx.fire(fx.event({ prompt: 'please ask me which approach to use' }));
            assert.equal(second, '', 'the same scope does not repeat inside the window');
            assert.equal(
                hook.relevant({ hook_event_name: 'UserPromptSubmit', prompt: 'which approach is better?' }),
                true,
                'the broad trigger covers question-likely wording'
            );
        })
});

tests.push({
    name: 'TC-QQR-002 a no-signal prompt and the env switch stay silent',
    fn: () =>
        fixture(async fx => {
            assert.equal(await fx.fire(fx.event({ prompt: 'run the test suite' })), '');
            process.env.CK_QUESTION_QUALITY_REMIND = '0';
            try {
                assert.equal(await fx.fire(fx.event({ prompt: 'ask me which option to choose' })), '');
            } finally {
                delete process.env.CK_QUESTION_QUALITY_REMIND;
            }
        })
});

tests.push({
    name: 'TC-QQR-003 the post-question check flags only a structural gap, never a free-form or label-only question',
    fn: () =>
        fixture(async fx => {
            const gapEvent = options =>
                fx.event({
                    hook_event_name: 'PostToolUse',
                    tool_name: 'AskUserQuestion',
                    tool_input: { questions: [{ question: 'Pick one', options }] }
                });
            const gap = await fx.fire(gapEvent([{ label: 'A' }, { label: 'B' }]));
            assert.match(gap, new RegExp(GAP_MARKER));
            assert.match(gap, /an option had no description/);
            assert.equal(await fx.fire(gapEvent([{ label: 'A' }, { label: 'B' }])), '', 'the gap reminder is deduped');
            assert.equal(
                await fx.fire(
                    gapEvent([
                        { label: 'A', description: 'gain' },
                        { label: 'B', description: 'cost' }
                    ])
                ),
                ''
            );
            assert.equal(await fx.fire(gapEvent([{ label: 'A', description: 'gain' }])), '', 'the gap reminder is deduped for this scope');
            assert.equal(
                hook.questionGap({
                    tool_name: 'AskUserQuestion',
                    tool_input: {
                        questions: [
                            {
                                options: [
                                    { label: 'A', description: 'gain' },
                                    { label: 'B', description: 'cost' }
                                ]
                            }
                        ]
                    }
                }),
                '',
                'a fully described closed choice is valid'
            );
            assert.equal(
                hook.questionGap({ tool_name: 'ask_question', tool_input: { questions: [{ options: ['A', 'B'] }] } }),
                '',
                'Antigravity label-only options are valid'
            );
            assert.equal(
                await fx.fire(
                    fx.event({
                        hook_event_name: 'PostToolUse',
                        tool_name: 'request_user_input',
                        tool_input: { questions: [{ question: 'Name?', options: [] }] }
                    })
                ),
                '',
                'a free-form question is valid'
            );
            assert.equal(
                await fx.fire(
                    fx.event({
                        hook_event_name: 'PostToolUse',
                        tool_name: 'ask_question',
                        tool_input: { questions: [{ question: 'Pick', options: ['A', 'B'] }] }
                    })
                ),
                '',
                'Antigravity labels only are not a description gap'
            );
            assert.equal(
                hook.questionGap({ tool_name: 'AskUserQuestion', tool_input: { questions: [{ options: [{ label: 'A' }] }] } }),
                'a closed choice offered only one option'
            );
            assert.equal(hook.questionGap({ tool_name: 'AskUserQuestion', tool_input: { questions: [{ options: [] }] } }), '');
            assert.equal(hook.questionGap({ tool_name: 'Bash', tool_input: {} }), '');
        })
});

tests.push({
    name: 'TC-QQR-004 a secret-like prompt is never copied to the output or the ledger',
    fn: () =>
        fixture(async fx => {
            const secret = 'sk-live-QUESTION-QUALITY-SECRET-12345';
            const output = await fx.fire(fx.event({ prompt: `ask me about ${secret}` }));
            assert.match(output, new RegExp(PROMPT_MARKER));
            assert.equal(output.includes(secret), false, 'the reminder text is constant');
            for (const file of readTree(fx.root)) {
                assert.equal(fs.readFileSync(file, 'utf8').includes(secret), false, `no prompt text in ${file}`);
            }
        })
});

tests.push({
    name: 'TC-QQR-005 the hook is fail-open and the direct process boundary delivers the reminder',
    fn: () =>
        fixture(async fx => {
            assert.equal(await fx.fire(null), '');
            assert.equal(await fx.fire({ hook_event_name: 'PostToolUse', tool_name: 'AskUserQuestion', tool_input: {} }), '');
            const result = await runHook(HOOK, fx.event({ prompt: 'ask me which option to choose' }), { cwd: fx.root, timeout: 5000 });
            assert.equal(result.code, 0);
            assert.match(result.stdout, new RegExp(PROMPT_MARKER));
            assert.doesNotMatch(
                fs.readFileSync(HOOK, 'utf8'),
                /require\(['"](?:node:)?(?:http|https|net|dns|fs)['"]\)/,
                'the hook own code adds no target-file or network read; the ledger libs own the bounded ledger read'
            );
        })
});

tests.push({
    name: 'TC-QQR-006 the prompt and gap paths dedupe independently',
    fn: () =>
        fixture(async fx => {
            const prompt = await fx.fire(fx.event({ prompt: 'ask me which option to choose' }));
            assert.match(prompt, new RegExp(PROMPT_MARKER));
            const gap = await fx.fire(
                fx.event({
                    hook_event_name: 'PostToolUse',
                    tool_name: 'AskUserQuestion',
                    tool_input: { questions: [{ options: [{ label: 'A' }, { label: 'B' }] }] }
                })
            );
            assert.match(gap, new RegExp(GAP_MARKER));
        })
});

module.exports = { name: 'question-quality-remind', tests };
