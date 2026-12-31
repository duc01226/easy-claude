'use strict';

/**
 * HTML report quality contract — generated HTML reports are readable, and their rules agree.
 *
 * Business intent: `/watzup` and `/release-doc` hand people an auto-opened HTML page that must
 * be beautiful, easy to read and easy to understand. The rules live only in prompt text and a
 * template, so an edit can silently bring back the defects this contract prevents: a status
 * placeholder that must carry raw markup (breaking the escape-every-value rule of an auto-opened
 * page), headers that mislabel rows for assistive technology, an outcome line competing with the
 * one emphasised element, and a visual gate that cannot pass where no browser exists.
 * Invariants guarded:
 *   - watzup template: a one-line outcome under the title, not emphasised like Start here;
 *     the Status column's markup lives in the template and both status placeholders are plain text;
 *     each Key-changes area sits in its own <tbody> so a rowgroup header labels only its rows;
 *   - watzup skill: a stated quality goal, and a readability check that runs before the report opens;
 *   - release-doc: six gates including real-screen evidence, visual clarity and comprehension,
 *     all recorded in the final report, with a source-only record when no renderer exists,
 *     never a plain PASS;
 *   - release-doc and rich-report: real screens before reconstruction, a two-reader contract,
 *     layered summary-to-detail reading, a priority visualization and a glossary.
 *
 * Portability: reads only files that ship inside `.claude/`, resolved from this file's own
 * location. It spawns no process and reads no environment, home dir, project config or git state,
 * so it holds unchanged in any adopting project on Windows, macOS and Linux.
 */

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const CLAUDE_DIR = path.resolve(__dirname, '..', '..', '..');
const read = (...parts) => fs.readFileSync(path.join(CLAUDE_DIR, ...parts), 'utf8').replace(/\r\n/g, '\n');

const WATZUP_SKILL = () => read('skills', 'watzup', 'SKILL.md');
const WATZUP_TEMPLATE = () => read('skills', 'watzup', 'references', 'session-report-template.html');
const RELEASE_SKILL = () => read('skills', 'release-doc', 'SKILL.md');
const RELEASE_PROCEDURE = () => read('skills', 'release-doc', 'references', 'html-release-report.md');
const RICH_REPORT_SKILL = () => read('skills', 'rich-report', 'SKILL.md');
const UI_DESIGN_SKILL = () => read('skills', 'ui-design', 'SKILL.md');
const UI_DESIGN_DIRECTION = () => read('skills', 'ui-design', 'references', 'direction.md');

/** Body of the `## {heading}` section, up to the next level-2 heading. */
function section(text, heading) {
    const start = text.indexOf(`\n## ${heading}`);
    assert.ok(start >= 0, `section "## ${heading}" must exist`);
    const next = text.indexOf('\n## ', start + 4);
    return text.slice(start, next < 0 ? text.length : next);
}

/** Every `{{PLACEHOLDER}}` that sits inside an element's text, with the markup around it. */
function placeholderContexts(html) {
    return [...html.matchAll(/<([a-z]+)[^>]*>([^<]*\{\{[A-Z_]+\}\}[^<]*)<\/\1>/g)].map(m => m[0]);
}

const tests = [
    {
        name: '[html-report] TC-HRQ-001 watzup: a one-line outcome sits under the title and is not emphasised like Start here',
        fn: () => {
            const html = WATZUP_TEMPLATE();
            const header = html.slice(html.indexOf('<header>'), html.indexOf('</header>'));
            assert.match(header, /<h1>\{\{SESSION_GOAL\}\}<\/h1>\s*<p class="lede">\{\{ONE_LINE_OUTCOME\}\}<\/p>/, 'the outcome line follows the title');
            const lede = html.match(/\.lede \{([^}]*)\}/);
            assert.ok(lede, '.lede rule must exist');
            assert.doesNotMatch(lede[1], /--size-lg|--size-xl/, 'the outcome line must not share the emphasised size of Start here');
            assert.match(html, /START HERE is the only emphasised element/, 'the template keeps its single-emphasis contract');
        }
    },
    {
        name: '[html-report] TC-HRQ-002 watzup: the Status column markup lives in the template; status placeholders are plain text',
        fn: () => {
            const html = WATZUP_TEMPLATE();
            assert.match(
                html,
                /<td data-label="Status"><span class="st st-\{\{STATUS_KIND\}\}">\{\{STATUS\}\}<\/span><\/td>/,
                'the status span is template markup around plain-text placeholders'
            );
            assert.match(html, /STATUS_KIND is done \| partial \| open/, 'the allowed STATUS_KIND values are stated');
            for (const kind of ['done', 'partial', 'open']) assert.match(html, new RegExp(`\\.st-${kind} \\{`), `a .st-${kind} style exists`);
            assert.doesNotMatch(html, /status is one of\s*<span/, 'no instruction to put markup inside a placeholder value');
            for (const context of placeholderContexts(html)) {
                assert.doesNotMatch(context, /\{\{[A-Z_]+\}\}[^<]*<(?!\/)/, `placeholder text must not be followed by markup inside one element: ${context}`);
            }
            assert.match(html, /Encode every value: HTML-escape each placeholder value/, 'the escape-every-value rule stays absolute');
        }
    },
    {
        name: '[html-report] TC-HRQ-003 watzup: each Key-changes area has its own <tbody>, so a rowgroup header labels only its rows',
        fn: () => {
            const html = WATZUP_TEMPLATE();
            const keyChanges = html.slice(html.indexOf('id="key-changes"'), html.indexOf('id="why"'));
            assert.match(keyChanges, /repeat this <tbody> per area/, 'the repeat instruction targets the whole <tbody>');
            assert.match(
                keyChanges,
                /<tbody>\s*<tr class="group"><th scope="rowgroup" colspan="2">\{\{AREA\}\}<\/th><\/tr>/,
                'the area header is the first row of its own <tbody>'
            );
            assert.equal((keyChanges.match(/scope="rowgroup"/g) || []).length, 1, 'one rowgroup header per repeated <tbody>');
        }
    },
    {
        name: '[html-report] TC-HRQ-004 watzup: the report has a quality goal and a readability check that runs before it opens',
        fn: () => {
            const report = section(WATZUP_SKILL(), 'Session Report (HTML)');
            assert.match(report, /\*\*Quality goal — beautiful, easy to read, easy to understand\.\*\*/);
            const check = report.indexOf('**Check readability**');
            const open = report.indexOf('**Open** it:');
            const write = report.indexOf('**Write**');
            assert.ok(write >= 0 && check > write && open > check, 'order: Write → Check readability → Open');
            assert.match(report, /every Done row has a text status/, 'the check covers the text status');
            assert.match(
                report,
                /\{\{STATUS\}\}.*\{\{STATUS_KIND\}\}|\{\{STATUS_KIND\}\}.*\{\{STATUS\}\}/,
                'the skill names both plain-text status placeholders'
            );
        }
    },
    {
        name: '[html-report] TC-HRQ-005 release-doc: six gates, real-screen and comprehension among them, all reported',
        fn: () => {
            const procedure = RELEASE_PROCEDURE();
            assert.match(procedure, /## R8\. \[BLOCKING\] Gates — run ALL SIX before reporting done/);
            assert.match(procedure, /### R8\.4 \[BLOCKING\] Visual clarity gate/);
            assert.match(procedure, /### R8\.5 \[BLOCKING\] Real-screen evidence gate/);
            assert.match(procedure, /### R8\.6 \[BLOCKING\] Comprehension & layered-reading gate/);
            const report = section(procedure, 'R10. Report to the user');
            for (const gate of ['accuracy', 'fidelity', 'audience', 'visual', 'real-screen', 'comprehension']) {
                assert.match(report, new RegExp(`Release ${gate}: PASS`), `R10 reports the ${gate} gate`);
            }
            const skill = RELEASE_SKILL();
            for (const record of [
                'Release visual: PASS|PASS (source-only)|FAIL',
                'Release real-screen: PASS|PASS (mock-ups only)|PASS (mixed pair)|FAIL|N/A (UI surface: none)',
                'Release comprehension: PASS|FAIL'
            ]) {
                assert.ok(skill.includes(record), `the skill names the "${record}" gate record`);
            }
        }
    },
    {
        name: '[html-report] TC-HRQ-006 release-doc: with no renderer the visual gate records source-only, never a plain PASS',
        fn: () => {
            const procedure = RELEASE_PROCEDURE();
            const r65 = procedure.slice(procedure.indexOf('### R6.5'), procedure.indexOf('## R7.'));
            assert.match(r65, /\*\*No renderer available\*\*[^\n]*source-only[^\n]*never a plain PASS/, 'R6.5.11 states the no-renderer path');
            const r84 = procedure.slice(procedure.indexOf('### R8.4'), procedure.indexOf('## R9.'));
            assert.match(r84, /Record: `Release visual: PASS \| PASS \(source-only — \{reason\}\) \| FAIL`\./);
            assert.match(r84, /source-only runs list this item as unverified/, 'the screenshot check is listed as unverified, not passed');
        }
    },
    {
        name: '[html-report] TC-HRQ-007 release-doc: UI changes lead with real screens and ordered story steps, mock-ups only as a labelled fallback',
        fn: () => {
            const procedure = RELEASE_PROCEDURE();
            const r45 = procedure.slice(procedure.indexOf('### R4.5'), procedure.indexOf('## R5.'));
            assert.match(r45, /Capture REAL screens and story steps/);
            assert.match(r45, /Where you start/);
            assert.match(r45, /What you do/);
            assert.match(r45, /What changed/);
            assert.match(r45, /e2e-demo/, 'the E2E demo storyboard is the capture owner');
            assert.match(r45, /`data:` URIs/, 'real captures are embedded offline');
            assert.match(r45, /Real-screen: N\/A — \{reason\}/, 'capture exceptions are recorded');
            const r63 = procedure.slice(procedure.indexOf('### R6.3'), procedure.indexOf('### R6.4'));
            assert.match(r63, /alt text/, 'real captures carry alt text');
            assert.match(r63, /#### R6\.3\.1 Real captures — the default for a UI highlight/);
            assert.match(r63, /#### R6\.3\.2 Mock-ups — a labelled fallback only/);
            assert.match(r63, /📷 Real screen — \{revision\} · \{run\/attempt\}/);
            assert.match(r63, /⚠ Illustrative mock-up — not a live screenshot/);
        }
    },
    {
        name: '[html-report] TC-HRQ-008 release-doc: two readers, layered reading, sticky contents, priority visual and glossary',
        fn: () => {
            const procedure = RELEASE_PROCEDURE();
            const r60 = procedure.slice(procedure.indexOf('### R6.0'), procedure.indexOf('### R6.1'));
            assert.match(r60, /non-technical/i, 'the primary reader is non-technical');
            assert.match(r60, /junior developer/i, 'the secondary reader is a junior developer');
            assert.match(r60, /30-second/, 'the first layer is a 30-second answer');
            assert.match(r60, /deep dive/i, 'the document supports a deep dive');
            const r62 = procedure.slice(procedure.indexOf('### R6.2'), procedure.indexOf('### R6.3'));
            assert.match(r62, /sticky table of contents \(`Contents`\)/);
            assert.match(r62, /reading paths/);
            assert.match(r62, /priority visualization/);
            assert.match(r62, /Terms & acronyms/);
            const r65 = procedure.slice(procedure.indexOf('### R6.5'), procedure.indexOf('## R7.'));
            assert.match(r65, /Layered reading, each layer complete/);
            for (const label of ['Why it matters', 'How it works', 'How to use / turn off', 'Example']) {
                assert.ok(r65.includes(label), `the card anatomy includes "${label}"`);
            }
        }
    },
    {
        name: '[html-report] TC-HRQ-009 rich-report: non-technical and junior readers, layered summary-to-detail, priority visual and comprehension gate',
        fn: () => {
            const skill = RICH_REPORT_SKILL();
            assert.match(skill, /## Reader contract/);
            assert.match(skill, /non-technical reader/i);
            assert.match(skill, /junior developer/i);
            assert.match(skill, /At a glance \/ big picture/);
            assert.match(skill, /priority visualization/i);
            assert.match(skill, /30-second summary/);
            assert.match(skill, /## Comprehension gate/i);
            assert.match(skill, /Comprehension: PASS \| FAIL/);
            assert.match(section(skill, 'Frame the report'), /Before drafting prose, map each key question/);
            const gate = section(skill, 'Verify and hand off').split('### Comprehension gate')[1];
            assert.match(gate, /wide and narrow widths.+every key idea.+visuals, labels and short captions/);
            assert.match(gate, /Record each section.+reason for a brief text exception/);
            assert.match(gate, /Comprehension: FAIL.+depends on long prose/);
            assert.match(skill, /explain the answer, the why and the how back to someone else/);
        }
    },
    {
        name: '[html-report] TC-PVD-001 rich-report resolves one callable design direction before rendering on every route',
        fn: () => {
            const skill = RICH_REPORT_SKILL();
            const position = title => skill.indexOf(`\n## ${title}\n`);
            assert.ok(position('Choose the destination') >= 0);
            assert.ok(position('Choose the destination') < position('Resolve visual direction'));
            assert.ok(position('Resolve visual direction') < position('Build for readers'));
            const handoff = section(skill, 'Resolve visual direction');
            const owner = section(UI_DESIGN_SKILL(), 'Report direction handoff');
            const dispatch = section(UI_DESIGN_SKILL(), 'Arguments & Mode Dispatch');
            assert.match(handoff, /Before rendering on any destination[\s\S]+skill loader for `ui-design`/);
            assert.match(handoff, /current author applies the returned Design Plan/);
            assert.match(owner, /references\/direction\.md/);
            assert.match(dispatch, /Report direction handoff[\s\S]+return before default dispatch[\s\S]+default to `--mode=fast`/);
            const direction = UI_DESIGN_DIRECTION();
            assert.match(direction, /The handoff does not create, render, publish or export the report/);
            assert.match(section(skill, 'Build for readers'), /Place the priority visual beside or immediately after the answer/);
            assert.match(section(skill, 'Verify and hand off'), /priority visual or its compact version are visible before scrolling/);
            assert.match(section(skill, 'Verify and hand off'), /rendered first screen and every deeper section with the chosen direction/);
        }
    },
    {
        name: '[html-report] TC-PVD-002 a denied design handoff cannot enable another loader or authorize delivery',
        fn: () => {
            const skill = RICH_REPORT_SKILL();
            const handoff = section(skill, 'Resolve visual direction');
            const delivery = section(skill, 'Choose the destination');
            assert.match(handoff, /denied, disabled or unavailable[\s\S]+only through an authorized report route/);
            assert.match(
                handoff,
                /continue only through an authorized report route\. Use the style already selected above and the report-types guidance for content/
            );
            assert.match(handoff, /disclose that the design handoff was unavailable/i);
            assert.match(handoff, /identify any unreadable design authority/);
            assert.match(handoff, /Do not load a denied skill another way/);
            assert.match(delivery, /Honor requested local-only, preview-only, or save-only delivery/);
            assert.match(delivery, /Keep native output private by default/);
        }
    },
    {
        name: '[html-report] TC-PVD-003 UI authority and report style opt-in share one default reference',
        fn: () => {
            const skill = UI_DESIGN_SKILL();
            const introduction = skill.slice(0, skill.indexOf('\n## Quick Summary'));
            for (const reminder of [introduction, section(skill, 'Closing Reminders')]) {
                assert.match(reminder, /Consumer project design system first/);
                assert.match(reminder, /[Rr]ead the applicable design-system reference/);
                assert.match(reminder, /Framework defaults fill only verified gaps for new needs/);
            }
            const firstStep = section(skill, 'Shared First Step');
            assert.match(firstStep, /Doc Lookup or docs index[^\n]+read the applicable design-system reference[^\n]+when no canonical path is configured/);
            assert.match(firstStep, /unreadable, record it as unavailable and retain the known project choices/);
            assert.match(
                firstStep,
                /Before using a default[^\n]+verify that no existing token, component, documented pattern or composition of them serves it/
            );
            const modes = section(skill, 'Mode Branches');
            for (const mode of ['fast', 'good']) {
                const start = modes.indexOf(`\n### ` + '`--mode=' + mode + '`');
                const end = modes.indexOf('\n### ', start + 5);
                assert.ok(start >= 0 && end > start);
                const body = modes.slice(start, end);
                assert.match(body, /design-intelligence searches[^\n]+references\/direction\.md[^\n]+free axes before building/);
                assert.match(body, /ui-ux-designer[^\n]+selected visual direction for its Design Plan/);
            }
            const direction = UI_DESIGN_DIRECTION();
            assert.match(direction, /If every choice is covered, carry the existing system into the Design Plan without choosing a catalog style/);
            assert.match(direction, /When the brief and project leave style open, keep the palette and typography from the shared/);
            const reportStyle = section(RICH_REPORT_SKILL(), 'Resolve visual direction');
            const uiStyleLink = direction.match(/\[Default visual style\]\(([^)]+)\)/)?.[1];
            const reportStyleLink = reportStyle.match(/\[Default visual style\]\(([^)]+)\)/)?.[1];
            assert.ok(uiStyleLink && reportStyleLink, 'Both skills must point to the shared default visual style');
            const sharedStyle = path.join(CLAUDE_DIR, 'skills', 'shared', 'default-visual-style.md');
            assert.equal(path.resolve(CLAUDE_DIR, 'skills', 'ui-design', 'references', uiStyleLink), sharedStyle);
            assert.equal(path.resolve(CLAUDE_DIR, 'skills', 'rich-report', reportStyleLink), sharedStyle);
            assert.match(read('skills', 'shared', 'default-visual-style.md'), /\| Role \| Default \| Use \|/);
            assert.match(reportStyle, /If the user explicitly requests project-reference styling, locate and read/);
            assert.match(reportStyle, /A project style applies to a report only at the user's explicit request/);
            const reportDirection = section(direction, 'Report direction handoff');
            assert.match(reportDirection, /Read additional project design sources only when the user requested project-reference styling/);
            assert.match(reportDirection, /Keep the selected palette and typography as the layout adapts/);
            assert.match(direction, /Pick one direction when the user delegates taste/);
            assert.match(direction, /Never replace a pinned choice to fit a recipe/);
            assert.match(direction, /Use the existing explore procedure if the user wants options/);
        }
    }
];

module.exports = { name: 'HTML Report Quality', tests };
