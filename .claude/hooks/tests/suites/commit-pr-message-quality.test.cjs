'use strict';

/**
 * Commit and pull-request message quality contract.
 *
 * Business intent: a commit message and a PR description are the permanent explanation of a
 * change. A reader who was not in the room — a non-technical colleague or a junior developer
 * new to the project — must be able to learn what changed, why, and how from the message
 * alone, starting with the summary and descending into detail. The rules live in prompt text,
 * so an edit can silently turn the message back into a one-line subject or a raw diff summary.
 *
 * Invariants guarded:
 *   - the commit skill points at the message guide and keeps its concise five-instruction budget;
 *   - the message guide defines summary-first structure, What changed / Why / How it works,
 *     a concrete example, zero-prior-knowledge terms and a quality gate;
 *   - the pull-request skill carries the same teaching contract for its commit and a reader-first
 *     PR body with summary, why, what, how, example, reading paths, risk/migration and a gate.
 *
 * Portability: reads only files that ship inside `.claude/`, resolved from this file's own
 * location. It spawns no process and reads no environment, home dir, project config or git state.
 */

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const CLAUDE_DIR = path.resolve(__dirname, '..', '..', '..');
const read = (...parts) => fs.readFileSync(path.join(CLAUDE_DIR, ...parts), 'utf8').replace(/\r\n/g, '\n');

const COMMIT_SKILL = () => read('skills', 'commit', 'SKILL.md');
const MESSAGE_GUIDE = () => read('skills', 'commit', 'references', 'message-guide.md');
const PR_SKILL = () => read('skills', 'pull-request', 'SKILL.md');

const tests = [
    {
        name: '[message-quality] TC-MQG-001 commit: the concise skill routes every message through the teaching guide',
        fn: () => {
            const skill = COMMIT_SKILL();
            assert.match(skill, /references\/message-guide\.md/, 'the commit skill names its message guide');
            assert.match(skill, /teaching body/, 'the body is explicitly a teaching body');
            assert.match(skill, /references\/trailers\.md/, 'configured trailers keep their owner');
            const body = skill
                .split(/^---\r?$/m)
                .slice(2)
                .join('---')
                .trim();
            assert.equal(body.split(/\r?\n/).length, 5, 'the concise commit budget stays five instructions');
            assert.ok(Buffer.byteLength(body) <= 1500, 'the five instructions stay within the 1500-byte budget');
        }
    },
    {
        name: '[message-quality] TC-MQG-002 message guide: summary first, then What changed / Why / How it works, with an example and zero-knowledge terms',
        fn: () => {
            const guide = MESSAGE_GUIDE();
            for (const label of ['What changed', 'Why', 'How it works', 'Example', 'Terms', 'Quality gate']) {
                assert.match(guide, new RegExp(label), `the guide defines "${label}"`);
            }
            assert.match(guide, /Summary first, detail second/);
            assert.match(guide, /summary first/i);
            assert.match(guide, /What, why and how in that order/i);
            const shape = guide.slice(guide.indexOf('## Shape'), guide.indexOf('## Rules'));
            assert.ok(
                shape.indexOf('What changed') < shape.indexOf('Why') && shape.indexOf('Why') < shape.indexOf('How it works'),
                'the guide shape orders What changed → Why → How it works'
            );
            assert.match(guide, /junior developer who knows general programming but nothing about this project/i);
            assert.match(guide, /non-technical reader/i);
            assert.match(guide, /Define before use/);
            assert.match(guide, /one concrete example/i);
            assert.match(guide, /≤72 characters/);
            assert.match(guide, /explain the change back after one read/i);
        }
    },
    {
        name: '[message-quality] TC-MQG-003 pull-request: the commit body follows the guide and the PR body is reader-first from summary to detail',
        fn: () => {
            const skill = PR_SKILL();
            assert.match(skill, /commit\/references\/message-guide\.md/, 'the PR skill reuses the commit message guide');
            assert.match(skill, /Required teaching commit message/);
            assert.match(skill, /summary first/i);
            for (const label of ['What changed', 'Why', 'How it works']) {
                assert.match(skill, new RegExp(`\\*\\*${label}\\*\\*`), `the teaching commit body names "${label}"`);
            }
            const prBody = skill.slice(skill.indexOf('5. **PR body**'), skill.indexOf('**Runtime evidence.**'));
            assert.ok(prBody.length > 0, 'Step 7 item 5 is the PR body contract');
            for (const label of [
                'Summary / what this PR does',
                'Why',
                'What changed',
                'How it works',
                'Example / how to verify',
                'Reading paths',
                'Risk, compatibility and migration',
                'Terms',
                'Reviewer guide'
            ]) {
                assert.ok(prBody.includes(`**${label}**`), `the PR body defines "${label}"`);
            }
            const order = [
                '**Summary / what this PR does**',
                '**Why**',
                '**What changed**',
                '**How it works**',
                '**Example / how to verify**',
                '**Reading paths**',
                '**Risk, compatibility and migration**',
                '**Terms**',
                '**Reviewer guide**'
            ];
            const positions = order.map(label => prBody.indexOf(label));
            assert.ok(
                positions.every((position, index) => position >= 0 && (index === 0 || positions[index - 1] < position)),
                'the PR body presents its sections in the required order'
            );
            assert.match(prBody, /PR comprehension: PASS/);
            assert.match(prBody, /summary → detail/i);
            assert.match(prBody, /non-technical reader/i);
            assert.match(prBody, /junior developer/i);
        }
    }
];

module.exports = { name: 'Commit and PR Message Quality', tests };
