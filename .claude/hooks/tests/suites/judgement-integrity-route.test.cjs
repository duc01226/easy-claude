'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync, spawnSync } = require('child_process');
const { assertTrue, assertContains } = require('../lib/assertions.cjs');
const { runCodexLauncher, childEnv, makeHookTreeProject, removeTempDir, recordUserPrompts } = require('../lib/hook-runner.cjs');

const PROJECT_DIR = process.env.CLAUDE_PROJECT_DIR;
const HOOK_PATH = path.join(PROJECT_DIR, '.claude', 'hooks', 'judgement-integrity-route.cjs');
const SYNC_PATH = path.join(PROJECT_DIR, '.claude', 'skills', 'shared', 'sync-inline-versions.md');
const hook = require(HOOK_PATH);
const { extractSyncBody } = require(path.join(PROJECT_DIR, '.claude', 'scripts', 'lib', 'extract-sync-block.cjs'));

const event = prompt => ({ hook_event_name: 'UserPromptSubmit', session_id: 's1', prompt });
const { PROBLEM_PRESUMED, CONFIRMATION_SOUGHT, EVALUATION, ADVICE } = hook.LEANS;
// Opt-out checks read an explicit environment so a developer's own CK_* switch never leaks into a test.
const CLEAN_ENV = Object.freeze({});
// In-process evaluation with no switch and no settings: a developer's CK_JUDGEMENT_INTEGRITY_ROUTE=0 or real
// `.claude/.ck(.local).json` opt-out can neither silence a positive nor make a negative pass vacuously.
const ISOLATED = Object.freeze({ env: CLEAN_ENV, rawSettings: Object.freeze({}) });
// Child processes drop the developer's switch (an undefined value deletes the key) and debug output.
const CHILD_ENV_RESET = Object.freeze({ CK_JUDGEMENT_INTEGRITY_ROUTE: undefined, CK_DEBUG: undefined, CLAUDE_HOOK_DEBUG: undefined });

/** An isolated project root holding only `.claude/<name>` settings files; removed by the caller. */
function makeSettingsProject(files) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'judgement-integrity-route-'));
    fs.mkdirSync(path.join(dir, '.claude'));
    for (const [name, value] of Object.entries(files)) {
        fs.writeFileSync(path.join(dir, '.claude', name), JSON.stringify(value));
    }
    return dir;
}

// Intent: a verdict request is routed, and the lean it carries is named so the answer can test against it.
const LEANING = [
    ['does this plan have any gaps?', PROBLEM_PRESUMED],
    ['check if the hook has issues', PROBLEM_PRESUMED],
    ['what is wrong with this function?', PROBLEM_PRESUMED],
    ['I think the cache is the root cause, right?', CONFIRMATION_SOUGHT],
    ['am I right that the parser over-captures?', CONFIRMATION_SOUGHT],
    ['review my theory: the race is in the scheduler', CONFIRMATION_SOUGHT],
    ['should we use a queue or a cron job?', EVALUATION],
    ['evaluate the new routing design', EVALUATION],
    // Common everyday phrasings — "is <subject> <adjective>?" with a multi-word subject, reviews and opinion asks.
    ['is this approach sound?', EVALUATION],
    ['is the new hook correct', EVALUATION],
    ['review the plan for gaps', PROBLEM_PRESUMED],
    ['is anything missing from the checklist', PROBLEM_PRESUMED],
    ['what do you think of this design?', EVALUATION],
    ['thoughts on the retry strategy?', EVALUATION],
    // A fix/build request that ALSO asks for a verdict keeps routing on the explicit verdict ask.
    ['fix the parser — am I right that the regex over-captures?', CONFIRMATION_SOUGHT],
    ['implement the cache; is this approach sound?', EVALUATION],
    ['can you review the fix for any gaps?', PROBLEM_PRESUMED],
    ['Run the tests. Does the plan have any gaps?', PROBLEM_PRESUMED],
    // A pasted bullet plan or a "Follow up:" opener is not a build request: the gap hunt still routes.
    ['Review my plan:\n- add caching\n- migrate DB\nAny gaps?', PROBLEM_PRESUMED],
    ['Follow up: any gaps in this?', PROBLEM_PRESUMED],
    ['Follow-ups: any risks with the migration?', PROBLEM_PRESUMED],
    ['my theory is the lock leaks — does it hold?', CONFIRMATION_SOUGHT],
    // A stated belief or a confirm/verify ask routes when the prompt asks a question.
    ['can you confirm that the cache is the cause?', CONFIRMATION_SOUGHT],
    ['I believe the parser is wrong. Can you check?', CONFIRMATION_SOUGHT],
    ['confirm my understanding of the lock order', CONFIRMATION_SOUGHT]
];
// Intent: build, fix, lookup and explain requests carry no verdict and must stay silent.
const NON_JUDGEMENT = [
    'add error handling to the parser',
    'fix the bug in login',
    'check the tests pass',
    'refactor the settings loader',
    'implement a retry with exponential backoff',
    'explain how session-init works',
    'what does this function do?',
    'commit this',
    '/why-review plans/x',
    '```any gaps?```',
    'is the build running?',
    '<task-notification><result>Findings: any gaps? is this correct?</result></task-notification>',
    // Plain fix/build requests: their fault nouns describe work to do, not a verdict to give.
    'Run the tests and fix any errors',
    'I have an issue with the login page, can you fix it?',
    'please implement the retry and handle any edge cases',
    'can you fix it? why does it crash?',
    // Host envelopes (system reminder, truncated task notification) are not user questions.
    '<system-reminder>any gaps? is this correct?</system-reminder>',
    '<task-notification>\n<summary>should we merge? any gaps?',
    '',
    // A stated plan, an instruction to check something, or a verdict word used as a build noun asks for no
    // verdict — each used to inject the ~2 KB directive.
    'I think we should add a retry to the fetcher',
    'we believe the cache belongs in the service layer, so move it there',
    'verify that the build passes',
    'confirm that you pushed',
    'write a critique section for the doc',
    'add a judge step to the pipeline',
    // A non-breaking space after a full stop still opens a new sentence: this is a fix request, not a gap hunt.
    'Done.\u00a0Fix any errors in the parser'
];
// Intent: an advice or solution ask is routed, so the recommendation weighs a real alternative and can end with the offer.
const ADVICE_ASKS = [
    'what is the best way to cache tokens?',
    'how would you structure the retry logic?',
    'recommend an approach for multi-tenant auth',
    'what architecture fits a small team?',
    'Can you suggest a design for the importer?',
    'propose a plan for migrating the settings',
    'What do you recommend for caching?',
    'I want your advice on the schema',
    // An imperative after a polite or connective opener or a list marker is still an ask.
    'Please, recommend a library for dates',
    'ok so recommend a queue?',
    '- recommend a pattern for retries',
    'what solution fits a small team',
    'What approach do you recommend for retries?',
    // A decision ask names what to choose, not what is already in use.
    'What approach do I take for retries?',
    'What approach is best for caching tokens?',
    'what design is better for the importer?',
    'which approach is best?',
    'What design has the fewest moving parts?',
    'What approach does this problem need?',
    'What approaches are there for caching?',
    'Which approach is less risky?',
    'What would you do here?',
    'any suggestions for the schema?',
    'Which approach to use for retries?',
    'What approach is the simplest?',
    "What's the right way to version the plugin API?",
    'advise me on the schema',
    'I would like your recommendation on the logger',
    'What would you do about the flaky test',
    'Which solution is the best fit here?',
    // A search for the best option, or a question naming several, asks for a choice.
    'Analyze the skills, find best solutions to update this',
    'find the best solution to update this',
    'Find me the best options for storing user settings',
    'What are the best options for retries?',
    'compare the best strategies for the migration',
    // A business choice asks the same way, with at most one word naming the subject.
    'What is the best retention policy for closed records?',
    'find the best operating model for shared data',
    'compare the best domain rules for late requests',
    // Every search verb, and "optimal" as well as "best".
    'choose the best design for the importer',
    'pick the best solution for flaky uploads',
    'select the optimal strategy for retries',
    'identify the optimal approach for token caching',
    'explore the best options for storing logs',
    'What is the best process for late requests?',
    'compare the best business rules for shared access',
    'find the best ways to archive records',
    // A build request that also asks a question still asks for advice.
    'Run the tests. What is the best way to speed them up?'
];
// Intent: build work that only names a recommendation, a stated plan, a factual lookup and an explicit grill call
// stay silent — each would otherwise inject the ~2 KB directive on an everyday prompt.
const ADVICE_BUILD_WORK = [
    'I suggest we move the cache to the service layer',
    'I propose we split the module',
    'how could I run the hook tests?',
    'what tool runs the tests?',
    'what library does the parser use?',
    'what design does the router use?',
    'implement the suggested fix',
    'apply what you recommend in the plan',
    'follow the suggested steps',
    'add the recommended index',
    // Build work that names the best way, and lookups of a choice already made.
    'Implement the cache using the best approach',
    'Write the best practice section of the guide',
    'What strategy do we use for caching?',
    'What design patterns does the router use?',
    'What architecture has the project chosen?',
    'what approach did you use in the last fix?',
    'What approach are you using?',
    // A lookup of what is in use names no decision marker, whatever its verb.
    'What approach does the importer take?',
    'What architecture is this project based on?',
    'Explain which strategy the scheduler uses for retries',
    'Document which architecture each service follows',
    // A word ending in "est" is not a verdict, an open choice inside a clause is not an ask, and build work that applies
    // suggestions asks nothing.
    'Which strategy is the request handler using?',
    'What design is the test harness built on?',
    'Explain how the router decides which strategy to use',
    'Apply any suggestions from the PR review',
    // A go-ahead that names the assistant's suggestion, a verdict word used as a name, and build work that names a choice.
    'Go with your suggestion and ship it',
    'Please implement your recommendation from earlier',
    'Which design is the fast path using?',
    'What approach is the clean build based on?',
    'Write a section on which approach should be used for retries',
    'Try your suggestion and run the tests',
    'Thanks for your advice, I will add the index',
    'Which strategy are most of the hooks using?',
    'What design is safe mode built on?',
    'Which design has the most tests?',
    'What approach is the best-effort sender using?',
    // Build work, a lookup and a noun phrase that name the best option choose nothing.
    'Implement the best solutions from the report',
    'Summarize the best options we shipped last week',
    'Find where the best solution is stored',
    'Read the best practices doc',
    'find the best-effort sender class',
    'Implement the best retention policy from the spec',
    'Find the retention policy section',
    'Explain the current operating model',
    // Build work stays build work when it also names a search for the best option.
    'Fix the importer and choose the best retention policy',
    'Implement the cache: find the best options and build them',
    // An explicit grill call on an ask that would otherwise route: the exemption is what keeps these silent.
    '/grill what is the best way to cache tokens?',
    '$grill should we use a queue or a cron job?'
];

module.exports = {
    name: 'judgement-integrity-route',
    tests: [
        {
            name: '[judgement-integrity-route] TC-JIR-001 verdict requests are routed with the lean they carry',
            fn: () => {
                for (const [prompt, lean] of LEANING) {
                    const leans = hook.detectLeans(prompt);
                    assertTrue(leans.includes(lean), `expected ${lean} for ${JSON.stringify(prompt)}, got ${JSON.stringify(leans)}`);
                }
            }
        },
        {
            name: '[judgement-integrity-route] TC-JIR-002 build, fix, lookup, explicit why-review and code stay silent',
            fn: () => {
                for (const prompt of NON_JUDGEMENT) {
                    assertTrue(!hook.isJudgementRequest(prompt), `expected no route: ${JSON.stringify(prompt)}`);
                }
            }
        },
        {
            name: '[judgement-integrity-route] TC-JIR-012 (TC-RVQ-010) advice asks route with the advice lean; build work, stated plans, lookups and an explicit grill call stay silent',
            fn: () => {
                for (const prompt of ADVICE_ASKS) {
                    const leans = hook.detectLeans(prompt);
                    assertTrue(leans.includes(ADVICE), `expected ${ADVICE} for ${JSON.stringify(prompt)}, got ${JSON.stringify(leans)}`);
                }
                for (const prompt of ADVICE_BUILD_WORK) {
                    assertTrue(!hook.isJudgementRequest(prompt), `expected no route: ${JSON.stringify(prompt)}`);
                }
                // The advice lean names its own guidance: the assumed constraints are named and a real alternative
                // is weighed before recommending.
                const text = hook.evaluate(event(ADVICE_ASKS[0]), ISOLATED);
                assertContains(text, 'Verdict or advice ask (lean: advice)');
                assertContains(text, 'name the constraints you assumed');
                // Every choice is ranked by the one owner of the option criteria (TC-RVQ-013).
                assertContains(text, 'Rank the options by "Choosing between options" in `.claude/skills/shared/protocols/core-engineering-principles.md`');
                // The sentence and item openers never cross a line break, so a flood of blank or affirmation lines stays linear.
                const started = Date.now();
                hook.detectLeans(`${'\r\n'.repeat(100000)}any gaps?`);
                require(path.join(PROJECT_DIR, '.claude', 'hooks', 'lib', 'prompt-route-utils.cjs')).isBuildRequest('yes,\n'.repeat(40000));
                assertTrue(Date.now() - started < 1500, `openers stay linear on line floods (${Date.now() - started} ms)`);
                assertContains(text, 'weigh at least one real alternative');
            }
        },
        {
            name: '[judgement-integrity-route] TC-JIR-013 a consequential answer ends with one grill / why-review / skip question, never in workflows, sub-agents or trivial answers',
            fn: () => {
                const canonical = extractSyncBody(fs.readFileSync(SYNC_PATH, 'utf8'), hook.SYNC_TAG);
                // Given an advice ask, the directive carries the closing-offer rule from the canonical reminder
                const text = hook.evaluate(event('recommend an approach for multi-tenant auth'), ISOLATED);
                assertContains(text, canonical.trim());
                // Then the offer is one question with three options, including skip
                assertContains(text, "ask ONE question with the host's question tool: grill it (`/grill`");
                assertContains(text, 'review it (`/why-review`');
                assertContains(
                    text,
                    '· skip, naming instead `/plan --mode=validate`, `/wayfinder` or `/llm-council` where one fits better (at most two checks)'
                );
                // And the offer follows the answer and the active mode, not the prompt's wording
                assertContains(text, "judged by the answer and never by the prompt's wording");
                assertContains(text, 'close it per the active decision-support mode (`portability.decisionSupportMode`, default `ask`)');
                assertContains(text, '`suggest` → one closing line naming the checks, no question; `auto` → why-review the draft report-only before replying');
                assertContains(text, 'Active decision-support mode: `');
                // And it never fires where it would interrupt or cannot be answered
                assertContains(
                    text,
                    'Never after a lookup or trivial answer, inside a running workflow or a skill that owns its closing step, from a sub-agent or headless run'
                );
                assertContains(text, 'again after a skip, or on a turn the mid-session plan question covers (it replaces this offer)');
            }
        },
        {
            name: '[judgement-integrity-route] TC-JIR-014 (TC-RVQ-012) the decision-support rule reaches the main conversation once per session window, in the active mode, for a prompt of any wording',
            fn: async () => {
                const project = makeSettingsProject({});
                const home = fs.mkdtempSync(path.join(os.tmpdir(), 'jir-ds-home-'));
                const store = fs.mkdtempSync(path.join(os.tmpdir(), 'jir-ds-store-'));
                let counter = 0;
                const session = () => `ds-${process.pid}-${++counter}`;
                const deliver = async (input, env = {}, extra = {}) => {
                    const writes = [];
                    const text = await hook.run(input, {
                        env,
                        projectDir: project,
                        homeDir: home,
                        storeRoot: store,
                        now: Date.now(),
                        write: (chunk, done) => {
                            writes.push(chunk);
                            done(true);
                        },
                        ...extra
                    });
                    return { text, out: writes.join('') };
                };
                const prompt = (id, text) => ({ hook_event_name: 'UserPromptSubmit', session_id: id, prompt: text });
                try {
                    // Given a first prompt that asks for work, not advice (the prompt classifier finds no lean)
                    assertTrue(hook.detectLeans('investigate why login is slow and fix it').length === 0, 'precondition: no lean');
                    const s1 = session();
                    const first = await deliver(prompt(s1, 'investigate why login is slow and fix it'));
                    // Then the default ask rule arrives: judge the answer, not the wording; one question; the checks
                    assertContains(first.out, hook.DS_MARKER_START);
                    assertContains(first.out, 'Mode `ask`');
                    assertContains(first.out, "Judge YOUR answer, not the prompt's wording");
                    assertContains(
                        first.out,
                        'Close such an answer with ONE question via the host question tool (plain text when it has none): the 1–2 fitting checks + skip.'
                    );
                    for (const check of ['`/grill`', '`/why-review`', '`/plan --mode=validate`', '`/wayfinder`', '`/llm-council`'])
                        assertContains(first.out, check);
                    assertContains(first.out, 'First offer this session: one short clause per check');
                    assertContains(first.out, 'CK_DECISION_SUPPORT_MODE');
                    assertTrue(!first.out.includes(hook.MARKER_START), 'no verdict directive on a work request');
                    // When the next prompt asks for advice / Then only the per-prompt directive arrives, naming the mode
                    const second = await deliver(prompt(s1, "what's the best way to cache the catalog?"));
                    assertContains(second.out, hook.MARKER_START);
                    assertContains(second.out, 'Active decision-support mode: `ask`');
                    assertTrue(!second.out.includes(hook.DS_MARKER_START), 'the rule is delivered once per session window');
                    // When the conversation is condensed / Then the rule arrives again, as the context envelope
                    const compacted = await deliver({ hook_event_name: 'SessionStart', session_id: s1, source: 'compact' });
                    const envelope = JSON.parse(compacted.out);
                    assertTrue(envelope.hookSpecificOutput.hookEventName === 'SessionStart', 'compaction answers with the envelope');
                    assertContains(envelope.hookSpecificOutput.additionalContext, hook.DS_MARKER_START);
                    // When the person switches the mode mid-session / Then the changed rule re-arms at once
                    const switched = await deliver(prompt(s1, 'ok'), { CK_DECISION_SUPPORT_MODE: 'suggest' });
                    assertContains(switched.out, 'Mode `suggest`');
                    assertContains(switched.out, 'ask nothing, run nothing');
                    assertContains(switched.out, 'The mid-session plan question becomes one line before the work starts, no question.');
                    // And a sub-agent start never gets the rule: it has no user to answer
                    const agent = await deliver({ hook_event_name: 'SubagentStart', session_id: session(), agent_id: 'a1', agent_type: 'general-purpose' });
                    assertTrue(agent.out === '', 'a sub-agent start gets no decision-support rule');
                    // And host content and a prompt without a session id get nothing
                    assertTrue(
                        (await deliver(prompt(session(), '<task-notification>\ndone\n</task-notification>'))).out === '',
                        'host content is not a user prompt'
                    );
                    assertTrue((await deliver({ hook_event_name: 'UserPromptSubmit', prompt: 'hello' })).out === '', 'no session id, no rule');
                    // Each mode writes its own form
                    const auto = await deliver(prompt(session(), 'hello'), { CK_DECISION_SUPPORT_MODE: 'auto', CK_SKILL_AUTO_TRIGGER: 'true' });
                    assertContains(auto.out, 'Mode `auto`');
                    assertContains(auto.out, 'run `why-review` report-only on the draft');
                    assertContains(auto.out, '`$why-review`');
                    assertContains(auto.out, 'ask ONE question: `/grill` · skip.');
                    // And auto reads as ask while skill auto-trigger is off: it would start a review nobody named
                    const capped = await deliver(prompt(session(), 'hello'), { CK_DECISION_SUPPORT_MODE: 'auto', CK_SKILL_AUTO_TRIGGER: 'off' });
                    assertContains(capped.out, 'Mode `ask` (configured `auto`, read as `ask` while skill auto-trigger is off)');
                    assertTrue(!capped.out.includes('report-only on the draft'), 'a capped auto starts no review');
                    const off = await deliver(prompt(session(), 'hello'), { CK_DECISION_SUPPORT_MODE: 'off' });
                    assertContains(off.out, 'Mode `off`');
                    assertContains(off.out, 'and ask no mid-session plan question, unless the user asks');
                    // And the router opt-out silences the rule too
                    const optedOut = await deliver(prompt(session(), 'hello'), { CK_JUDGEMENT_INTEGRITY_ROUTE: '0' });
                    assertTrue(optedOut.out === '', 'the router switch silences the rule');
                } finally {
                    for (const dir of [project, home, store]) fs.rmSync(dir, { recursive: true, force: true });
                }
            }
        },
        {
            name: '[judgement-integrity-route] TC-JIR-015 (TC-RVQ-012) decision-support mode layers: default ask, team, personal, checkout, environment; unknown values are skipped',
            fn: () => {
                const routing = require(path.join(PROJECT_DIR, '.claude', 'scripts', 'lib', 'workflow-routing-config.cjs'));
                const project = makeSettingsProject({});
                const home = fs.mkdtempSync(path.join(os.tmpdir(), 'jir-ds-layers-'));
                const writeJson = (file, value) => {
                    fs.mkdirSync(path.dirname(file), { recursive: true });
                    fs.writeFileSync(file, JSON.stringify(value));
                };
                const mode = value => ({ portability: { decisionSupportMode: value } });
                const resolve = (env = {}) => routing.resolveDecisionSupportMode({ rootDir: project, homeDir: home, env, skillAutoTrigger: true });
                try {
                    // Given nothing set / Then ask, from the default
                    assertTrue(resolve().mode === 'ask' && resolve().source === routing.SOURCE_DEFAULT, 'default ask');
                    // When each later layer sets a value / Then the later valid layer wins
                    writeJson(path.join(project, 'docs', 'project-config.json'), { project: { name: 'fixture' }, ...mode('off') });
                    assertTrue(resolve().mode === 'off' && resolve().source === routing.SOURCE_PROJECT_CONFIG, 'team default');
                    writeJson(path.join(home, '.claude', '.ck.json'), mode('suggest'));
                    assertTrue(resolve().mode === 'suggest' && resolve().source === routing.SOURCE_USER_CONFIG, 'personal beats team');
                    writeJson(path.join(project, '.claude', '.ck.local.json'), mode('auto'));
                    assertTrue(resolve().mode === 'auto' && resolve().source === routing.SOURCE_LOCAL_OVERRIDE, 'checkout beats personal');
                    assertTrue(resolve({ CK_DECISION_SUPPORT_MODE: ' ASK ' }).mode === 'ask', 'environment beats checkout, case and space tolerant');
                    // And an unknown value at any layer expresses no opinion
                    writeJson(path.join(project, '.claude', '.ck.local.json'), mode('sometimes'));
                    assertTrue(resolve({ CK_DECISION_SUPPORT_MODE: 'loud' }).mode === 'suggest', 'unknown values fall through to the next layer down');
                    // And the team scope reads the team layer only
                    assertTrue(
                        routing.resolveDecisionSupportMode({ rootDir: project, homeDir: home, env: {}, scope: routing.SCOPE_TEAM, skillAutoTrigger: true })
                            .mode === 'off',
                        'team scope'
                    );
                    // And auto is acted on as ask while skill auto-trigger is off
                    writeJson(path.join(project, '.claude', '.ck.local.json'), mode('auto'));
                    const capped = routing.resolveDecisionSupportMode({ rootDir: project, homeDir: home, env: {}, skillAutoTrigger: false });
                    assertTrue(capped.mode === 'auto' && capped.effectiveMode === 'ask', 'auto capped to ask');
                    // And the schemas accept exactly the resolver's modes, in lockstep
                    const ck = require(path.join(PROJECT_DIR, '.claude', 'hooks', 'lib', 'ck-config-schema.cjs'));
                    const team = require(path.join(PROJECT_DIR, '.claude', 'hooks', 'lib', 'project-config-schema.cjs'));
                    assertTrue(JSON.stringify(ck.DECISION_SUPPORT_MODES) === JSON.stringify([...routing.DECISION_SUPPORT_MODES]), 'ck schema lockstep');
                    assertTrue(JSON.stringify(team.DECISION_SUPPORT_MODES) === JSON.stringify([...routing.DECISION_SUPPORT_MODES]), 'project schema lockstep');
                    assertTrue(routing.DEFAULT_DECISION_SUPPORT_MODE === 'ask', 'the framework default is ask');
                    assertTrue(ck.validateCkConfig(mode('suggest')).errors.length === 0, 'a valid mode validates');
                    assertTrue(ck.validateCkConfig(mode('loud')).errors.length === 1, 'an unknown mode is a schema error');
                } finally {
                    for (const dir of [project, home]) fs.rmSync(dir, { recursive: true, force: true });
                }
            }
        },
        {
            name: '[judgement-integrity-route] TC-JIR-003 directive carries the canonical reminder verbatim and guards both bias directions',
            fn: () => {
                const canonical = extractSyncBody(fs.readFileSync(SYNC_PATH, 'utf8'), hook.SYNC_TAG);
                assertTrue(Boolean(canonical), 'canonical SYNC:judgement-integrity:reminder must exist');
                // Given a verdict ask with automatic activation enabled, independent of project/personal defaults
                const text = hook.evaluate(event('does this plan have any gaps?'), {
                    ...ISOLATED,
                    env: { ...CLEAN_ENV, CK_SKILL_AUTO_TRIGGER: 'true' }
                });
                // Then the directive carries the canonical reminder verbatim
                assertContains(text, hook.MARKER_START);
                assertContains(text, canonical.trim());
                // Anti-invention and anti-contrarian halves are both load-bearing — losing either re-opens a bias.
                assertContains(text, 'never invent findings');
                assertContains(text, 'never manufacture disagreement');
                assertContains(text, 'no material issues found');
                // External-fact verdicts must be web-verified, not answered from memory.
                assertContains(text, 'verify via web research');
                assertContains(text, 'memory alone = `Unverified`');
                assertContains(text, '$why-review');
                assertContains(text, 'OpenCode');
                // Everyday check is inline; only formal deliverables / MEDIUM+ verdicts escalate to the skill.
                assertContains(text, 'Default = INLINE self-check');
                assertContains(text, 'Escalate to `why-review --validate-findings` only for formal review/audit/gap-hunt deliverable');
                // Same trigger as the canonical reminder: a MEDIUM+ issue escalates only when the inline pass cannot settle it.
                assertContains(text, 'MEDIUM+/consequential issue the inline pass cannot settle');
            }
        },
        {
            name: '[judgement-integrity-route] TC-JIR-008 fallback body keeps both bias halves when the canonical reminder is unavailable',
            fn: () => {
                // Given no canonical SYNC reminder (unit: explicit null; process: a project without the SYNC file)
                const text = hook.buildDirective([PROBLEM_PRESUMED], null);
                // Then the built-in body still guards anti-invention AND anti-contrarian, and names the rule
                assertContains(text, hook.MARKER_START);
                assertContains(text, 'never invent findings');
                assertContains(text, 'never manufacture disagreement');
                assertContains(text, '`Bias check:` line');
                assertContains(text, '`SYNC:judgement-integrity`');
                assertTrue(!text.includes('verify via web research'), 'explicit null must select the built-in body, not the canonical one');
                const project = makeSettingsProject({});
                try {
                    // When the hook runs where the canonical source cannot be read
                    const result = spawnSync(process.execPath, [HOOK_PATH], {
                        input: JSON.stringify(event('does this plan have any gaps?')),
                        encoding: 'utf8',
                        env: childEnv({ ...CHILD_ENV_RESET, CLAUDE_PROJECT_DIR: project })
                    });
                    // Then it still emits the directive with the fallback body, exit 0
                    assertTrue(result.status === 0, `fallback run exits 0, got ${result.status}`);
                    assertContains(result.stdout, 'never invent findings');
                    assertContains(result.stdout, 'never manufacture disagreement');
                    assertTrue(!result.stdout.includes('verify via web research'), 'a project without the SYNC file must get the built-in body');
                } finally {
                    fs.rmSync(project, { recursive: true, force: true });
                }
            }
        },
        {
            name: '[judgement-integrity-route] TC-JIR-009 opt-out: .ck.json judgementIntegrityRoute.enabled:false or CK_JUDGEMENT_INTEGRITY_ROUTE=0 silences the router',
            fn: () => {
                // Given a verdict ask that routes when nothing is switched off
                const ask = event('does this plan have any gaps?');
                const enabledDir = makeSettingsProject({});
                const disabledDir = makeSettingsProject({ '.ck.json': { judgementIntegrityRoute: { enabled: false } } });
                const localOnDir = makeSettingsProject({
                    '.ck.json': { judgementIntegrityRoute: { enabled: false } },
                    '.ck.local.json': { judgementIntegrityRoute: { enabled: true } }
                });
                try {
                    assertContains(hook.evaluate(ask, { env: CLEAN_ENV, projectDir: enabledDir }), hook.MARKER_START);
                    // When the team config switches it off / Then it stays silent
                    assertTrue(hook.evaluate(ask, { env: CLEAN_ENV, projectDir: disabledDir }) === '', '.ck.json enabled:false must silence');
                    assertTrue(hook.evaluate(ask, { env: CLEAN_ENV, rawSettings: { enabled: 'false' } }) === '', 'a hand-typed "false" must silence');
                    // When a developer-local override re-enables it / Then the local value wins
                    assertContains(hook.evaluate(ask, { env: CLEAN_ENV, projectDir: localOnDir }), hook.MARKER_START);
                    // When the env switch is 0 / Then it stays silent even though config enables it
                    assertTrue(
                        hook.evaluate(ask, { env: { CK_JUDGEMENT_INTEGRITY_ROUTE: '0' }, projectDir: enabledDir }) === '',
                        'CK_JUDGEMENT_INTEGRITY_ROUTE=0 must silence'
                    );
                    // And at the real process boundary: the hook resolves settings from CLAUDE_PROJECT_DIR
                    const run = (dir, extraEnv = {}) =>
                        spawnSync(process.execPath, [HOOK_PATH], {
                            input: JSON.stringify(ask),
                            encoding: 'utf8',
                            env: childEnv({ ...CHILD_ENV_RESET, CLAUDE_PROJECT_DIR: dir, ...extraEnv })
                        });
                    const on = run(enabledDir);
                    assertTrue(on.status === 0, `enabled run exits 0, got ${on.status}`);
                    assertContains(on.stdout, hook.MARKER_START);
                    const offByConfig = run(disabledDir);
                    assertTrue(offByConfig.status === 0 && offByConfig.stdout === '', 'config opt-out is silent at the process boundary');
                    const offByEnv = run(enabledDir, { CK_JUDGEMENT_INTEGRITY_ROUTE: '0' });
                    assertTrue(offByEnv.status === 0 && offByEnv.stdout === '', 'env opt-out is silent at the process boundary');
                } finally {
                    for (const dir of [enabledDir, disabledDir, localOnDir]) fs.rmSync(dir, { recursive: true, force: true });
                }
            }
        },
        {
            name: '[judgement-integrity-route] TC-JIR-010 an internal failure stays silent on stdout and is diagnosed only under CK_DEBUG',
            fn: () => {
                // Given a payload whose prompt getter throws (a stand-in for any internal failure)
                const driver = [
                    'const hook = require(process.argv[1]);',
                    "const input = { hook_event_name: 'UserPromptSubmit', get prompt() { throw new Error('probe-failure'); } };",
                    'process.stdout.write(hook.evaluate(input));'
                ].join(' ');
                const run = debug =>
                    spawnSync(process.execPath, ['-e', driver, HOOK_PATH], {
                        encoding: 'utf8',
                        env: { ...process.env, CK_DEBUG: debug }
                    });
                // When evaluated without and with CK_DEBUG
                const quiet = run('');
                const loud = run('1');
                // Then stdout stays empty (fail-open) and the diagnostic appears on stderr only when asked
                assertTrue(quiet.status === 0 && quiet.stdout === '' && !quiet.stderr.includes('probe-failure'), 'no diagnostic without CK_DEBUG');
                assertTrue(loud.status === 0 && loud.stdout === '', 'still silent on stdout under CK_DEBUG');
                assertContains(loud.stderr, '[judgement-integrity-route]');
                assertContains(loud.stderr, 'probe-failure');
            }
        },
        {
            name: '[judgement-integrity-route] TC-JIR-007 Codex launcher (node -e … require) emits the directive',
            fn: () => {
                // Given a fixture project holding a copy of the hook tree and no settings, switch removed from the env
                const project = makeHookTreeProject('judgement-route');
                try {
                    // When Codex launches the router from the fixture root on a verdict ask
                    const result = runCodexLauncher('judgement-integrity-route.cjs', JSON.stringify(event('am I right that this is the root cause?')), {
                        cwd: project,
                        env: CHILD_ENV_RESET
                    });
                    // Then it exits 0 and emits the directive
                    assertTrue(result.code === 0, `Codex launcher exited ${result.code}: ${result.stderr}`);
                    assertContains(result.stdout, hook.MARKER_START);
                } finally {
                    removeTempDir(project);
                }
            }
        },
        {
            name: '[judgement-integrity-route] TC-JIR-004 fails open on other events and malformed input',
            fn: () => {
                assertTrue(hook.evaluate(event('refactor the loader'), ISOLATED) === '', 'non-judgement prompt must be silent');
                assertTrue(hook.evaluate({ hook_event_name: 'PreToolUse', prompt: 'any gaps?' }, ISOLATED) === '', 'other events are ignored');
                assertTrue(hook.evaluate(null, ISOLATED) === '', 'malformed input fails open');
                assertTrue(hook.evaluate([], ISOLATED) === '', 'array input fails open');
            }
        },
        {
            name: '[judgement-integrity-route] TC-JIR-011 sub-agent start and compaction classify the latest recorded user prompt and answer as context',
            fn: () => {
                const project = makeSettingsProject({});
                const deps = { ...ISOLATED, projectDir: project };
                const agentStart = { hook_event_name: 'SubagentStart', session_id: 's1', agent_id: 'a1', agent_type: 'general-purpose' };
                const compaction = { hook_event_name: 'SessionStart', session_id: 's1', source: 'compact' };
                try {
                    // Given no recorded prompt / Then neither prompt-less event routes
                    assertTrue(hook.evaluate(agentStart, deps) === '' && hook.evaluate(compaction, deps) === '', 'no ledger stays silent');
                    // Given the latest recorded prompt asks for a verdict
                    recordUserPrompts(project, 's1', ['refactor the loader', 'does this plan have any gaps?']);
                    for (const input of [agentStart, compaction]) {
                        // When the event carries no prompt of its own / Then the directive names the recorded lean
                        const text = hook.evaluate(input, deps);
                        assertContains(text, `lean: ${PROBLEM_PRESUMED}`);
                        // And the output is the event's context envelope, not plain stdout
                        const envelope = JSON.parse(require('../../lib/prompt-route-utils.cjs').routerOutput(input, text));
                        assertTrue(envelope.hookSpecificOutput.hookEventName === input.hook_event_name, 'envelope names the event');
                        assertContains(envelope.hookSpecificOutput.additionalContext, hook.MARKER_START);
                    }
                    // Given a later build request recorded after the verdict ask / Then the latest prompt decides: silent
                    recordUserPrompts(project, 's1', ['does this plan have any gaps?', 'implement the plan']);
                    assertTrue(hook.evaluate(agentStart, deps) === '', 'an older verdict ask never routes');
                    // And other session-start sources never read the ledger
                    for (const source of ['startup', 'resume', 'clear']) {
                        assertTrue(hook.evaluate({ ...compaction, source }, deps) === '', `${source} stays silent`);
                    }
                } finally {
                    fs.rmSync(project, { recursive: true, force: true });
                }
            }
        },
        {
            name: '[judgement-integrity-route] TC-JIR-005 entry point emits the directive and exits 0',
            fn: () => {
                // Given a fixture project with no settings and the developer's switch removed from the environment
                const project = makeSettingsProject({});
                const reset = {};
                for (const key of Object.keys(process.env)) {
                    if (/^(?:CK_|CLAUDE_|CODEX_|OPENCODE_|OPENAI_|ANTHROPIC_|GEMINI_|GOOGLE_|AZURE_)/i.test(key)) reset[key] = undefined;
                }
                const env = childEnv({
                    ...reset,
                    HOME: project,
                    USERPROFILE: project,
                    TMPDIR: project,
                    TEMP: project,
                    TMP: project,
                    CLAUDE_PROJECT_DIR: project
                });
                const run = (input, debug = '') =>
                    spawnSync(process.execPath, [HOOK_PATH], {
                        input,
                        encoding: 'utf8',
                        windowsHide: true,
                        env: { ...env, CK_DEBUG: debug }
                    });
                try {
                    // When the hook runs as `node <hook>` on a verdict ask / Then it emits the directive
                    const out = execFileSync(process.execPath, [HOOK_PATH], {
                        input: JSON.stringify(event('am I right that this is the root cause?')),
                        encoding: 'utf8',
                        env
                    });
                    assertContains(out, hook.MARKER_START);
                    // When stdin is empty, non-JSON, malformed or nonobject / Then both channels stay silent and exit 0
                    for (const input of ['', 'not json', '{"secret":"SYNTHETIC-SECRET",', 'null', '[]']) {
                        const silent = run(input);
                        assertTrue(
                            silent.status === 0 && silent.stdout === '' && silent.stderr === '',
                            `malformed input stays silent: ${JSON.stringify(input)}; stderr=${silent.stderr}`
                        );
                    }
                    // When the prompt is code only / Then no verdict directive: quoted code is not a verdict ask
                    // (the once-per-session decision-support rule may still arrive: it does not depend on the wording)
                    for (const input of [JSON.stringify(event('``any gaps?``')), JSON.stringify(event('~~~text\nany gaps?\n~~~'))]) {
                        const codeOnly = run(input);
                        assertTrue(
                            codeOnly.status === 0 && !codeOnly.stdout.includes(hook.MARKER_START) && codeOnly.stderr === '',
                            `code input gets no verdict directive: ${JSON.stringify(input)}; stderr=${codeOnly.stderr}`
                        );
                    }
                    // When malformed JSON arrives in debug mode / Then the sanitized diagnostic uses stderr only
                    const diagnosed = run('{"secret":"SYNTHETIC-SECRET",', '1');
                    assertTrue(diagnosed.status === 0 && diagnosed.stdout === '', 'debug parse failure remains fail-open');
                    assertContains(diagnosed.stderr, 'Hook stdin contains invalid JSON');
                    assertTrue(!diagnosed.stderr.includes('SYNTHETIC-SECRET'), 'malformed input is never echoed into diagnostics');
                } finally {
                    fs.rmSync(project, { recursive: true, force: true });
                }
            }
        },
        {
            name: '[judgement-integrity-route] TC-JIR-006 registered on UserPromptSubmit, SubagentStart and SessionStart compact, and carried by the universal critical-thinking protocol',
            fn: () => {
                const settings = require(path.join(PROJECT_DIR, '.claude', 'settings.json'));
                const wired = (event, matcher) =>
                    (settings.hooks[event] || [])
                        .filter(group => matcher === undefined || group.matcher === matcher)
                        .some(group => group.hooks.some(h => h.command.includes('judgement-integrity-route.cjs')));
                assertTrue(wired('UserPromptSubmit'), 'hook must be wired on prompts');
                assertTrue(wired('SubagentStart'), 'hook must be wired on every sub-agent start');
                assertTrue(wired('SessionStart', 'compact'), 'hook must be wired on the compaction report');
                // The universal protocol carries the rule for every task; the hook adds the lean-specific directive.
                const full = extractSyncBody(fs.readFileSync(SYNC_PATH, 'utf8'), 'critical-thinking-mindset');
                assertContains(full, '**Judgement integrity:**');
                assertContains(full, 'never invent findings or manufacture disagreement');
                assertContains(full, 'web-verify external facts');
            }
        }
    ]
};
