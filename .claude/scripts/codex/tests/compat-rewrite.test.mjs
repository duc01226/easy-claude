import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { buildSkillReferenceMap, prependCodexCompatibilityNote, rewriteClaudeToolTermsForCodex, rewriteSkillMentionsForCodex } from '../compat-rewrite.mjs';

const require = createRequire(import.meta.url);
const { readCanonicalProtocol } = require('../../lib/canonical-protocol.cjs');
const bundleRoot = fileURLToPath(new URL('../../../../', import.meta.url));

// Intent: a discovered Codex skill executes normally without a Claude-only tool.
test('Codex skill loading activates instructions without a separate Skill tool', () => {
    // Given a selected skill; when its Codex execution preamble is generated.
    const output = prependCodexCompatibilityNote('# Review\nKeep every required gate.\n');
    // Then loading and execution proceed without a foreign-host tool or extra approval.
    assert.match(output, /load the registered `\.agents\/skills\/<name>\/SKILL\.md` and execute it with Codex tools/);
    assert.match(output, /no separate `Skill` tool or Claude mode switch is needed/);
    assert.match(output, /A name mismatch needs no approval/);
    assert.ok(output.endsWith('# Review\nKeep every required gate.\n'));
});

// Intent: reading canonical source never changes the current host's capabilities.
test('Codex execution paths remain distinct from canonical authoring paths', () => {
    // Given a selected skill; when its execution paths are explained for Codex.
    const output = prependCodexCompatibilityNote('# Review\n');
    // Then authoring-source inspection cannot change the active host.
    assert.match(output, /load the registered `\.agents\/skills\/<name>\/SKILL\.md`/);
    assert.match(output, /Author `\.claude\/\*\*`; mirrors are generated/);
    assert.match(output, /no separate `Skill` tool or Claude mode switch is needed/);
});

// Intent: normal host adaptation cannot waive an actually missing capability or gate.
test('real missing capabilities still require an evidenced escalation', () => {
    // Given a required gate; when normal host adaptation is explained.
    const output = prependCodexCompatibilityNote('# Review\n');
    // Then a real capability failure still blocks and requires evidence.
    assert.match(output, /Map foreign tool names to available host capabilities/);
    assert.match(output, /an actually unavailable required capability stops with its step\/evidence/);
    assert.match(output, /a user question before adaptation/);
    assert.match(output, /gates stay fixed/);
});

test('Claude tool translation preserves the required operation and gate constraints', () => {
    // Given Claude tool terms alongside an immutable gate; when translated for Codex.
    const output = rewriteClaudeToolTermsForCodex(
        'Execute the `Skill` tool. Gate steps ALWAYS run; NEVER skip a gate. Ask via `AskUserQuestion` only for a missing required capability.'
    );
    // Then only tool vocabulary changes; execution and gate constraints remain.
    assert.equal(
        output,
        'Execute the skill invocation. Gate steps ALWAYS run; NEVER skip a gate. Ask using ask user question tool only for a missing required capability.'
    );
});

// Read only the shipped canonical protocol, never an adopter's config/docs/git state.
// Windows/macOS/Linux use the same URL-to-path API; no shell or home-dir dependency.
test('universal workflow guidance supports every host while preserving authority', () => {
    // Given the shipped canonical protocol, independent of adopter config or state.
    const protocol = readCanonicalProtocol(bundleRoot, 'workflow-step-advancement');
    assert.ok(protocol, 'The shipped universal workflow protocol must exist');
    // When read by a native host or translated into the Codex mirror.
    for (const guidance of [protocol, rewriteClaudeToolTermsForCodex(protocol)]) {
        // Then host identities, native execution, capability checks and authority survive.
        assert.match(guidance, /registered skill loader in Claude Code or OpenCode/);
        assert.match(guidance, /load and follow the registered `SKILL\.md` in Codex/);
        assert.match(guidance, /Author in `\.claude\/\*\*`/);
        assert.match(guidance, /Native execution and equivalent tracking need no deviation approval/);
        assert.match(guidance, /Check for an equivalent host operation before asking/);
        assert.match(guidance, /Name the step and evidence when a required operation is unavailable/);
        assert.match(guidance, /Follow the canonical sequence, gates and authority limits/);
    }
});

// Intent: generic ask-user instructions retain explicit tool use in every mirror.
test('user-question instructions use the ask user question tool', () => {
    const output = prependCodexCompatibilityNote('# Review\nAsk the user before proceeding.\n');
    assert.match(output, /Use the native question tool for required questions\./);
    assert.ok(output.endsWith('Ask the user before proceeding.\n'));
    for (const input of [
        'via `AskUserQuestion`',
        'via AskUserQuestion',
        '`AskUserQuestion` decision',
        'Use `AskUserQuestion`',
        'Use AskUserQuestion',
        'Use ask user question tool'
    ]) {
        const rewritten = rewriteClaudeToolTermsForCodex(input);
        assert.match(rewritten, /ask user question tool/);
        assert.doesNotMatch(rewritten, /AskUserQuestion|ask the user directly/);
        assert.equal(rewriteClaudeToolTermsForCodex(rewritten), rewritten);
    }
});

test('shared question guidance is available to all harnesses', () => {
    const protocol = readCanonicalProtocol(bundleRoot, 'question-quality-gate');
    assert.match(protocol, /Claude Code `AskUserQuestion`/);
    assert.match(protocol, /Codex `request_user_input`/);
    assert.match(protocol, /OpenCode `question`/);
    assert.match(protocol, /Antigravity `ask_question`/);
});

// Intent: Codex names one tracking concept; a list label and a prose mention of the same tool read alike.
test('a task-creation label and a task-creation mention are both rewritten to todo tracking', () => {
    // Given a source line that labels a list entry with the Claude tool and one that mentions it in prose.
    const output = rewriteClaudeToolTermsForCodex('TaskCreate: "Review the change"\nUse TaskCreate before the first step.\n');
    // Then both carry the same words, and no second name for the concept appears.
    assert.equal(output, 'Todo tracking: "Review the change"\nUse todo tracking before the first step.\n');
});

// Intent: path segments whose basename matches a skill name must never be corrupted into `$skill` mentions.
test('skill mention rewriting preserves file paths and placeholder paths while rewriting real slash commands', () => {
    const map = buildSkillReferenceMap(['voiceover', 'plan']);
    assert.equal(
        rewriteSkillMentionsForCodex('--audio=tmp/voiceover/<run>/voiceover.wav and docs/<id>/plan.md and <dir>/voiceover/raw', map),
        '--audio=tmp/voiceover/<run>/voiceover.wav and docs/<id>/plan.md and <dir>/voiceover/raw'
    );
    // Bare terminal placeholder paths (no file extension or trailing slash) must also stay intact.
    assert.equal(rewriteSkillMentionsForCodex('out=<dir>/voiceover and save <run>/plan ', map), 'out=<dir>/voiceover and save <run>/plan ');
    assert.equal(rewriteSkillMentionsForCodex('Use /voiceover. Or run `/plan`.\n> /voiceover\n', map), 'Use $voiceover. Or run `$plan`.\n> $voiceover\n');
});
