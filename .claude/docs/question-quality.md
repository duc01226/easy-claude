# Question Quality

Read this when changing how the assistant asks the user a question, adding a question prompt, or reviewing a question that felt hard to answer. The binding rule is the universal `SYNC:question-quality-gate` in `.claude/skills/shared/sync-inline-versions.md`; this page records the host matrix, templates and limits.

## The rule in one screen

Before a question, put a **context brief** in normal message text — not only inside the option descriptions:

1. **Decision** — what is being decided, in one sentence.
2. **Why now** — what needs it and what it blocks.
3. **Evidence** — 2–4 bullets with a file, metric or source.
4. **After the answer** — what changes.
5. **No answer** — the default, or the blocked consequence.

Then offer **2–4 real, mutually exclusive options**. Each states:

- what it **gives** (a metric when possible);
- what it **costs or sacrifices**;
- **who pays**, and when;
- whether it is **reversible** or a one-way door.

Put the **recommended option first**, marked `(Recommended)`, with the reason and what would change it. If the evidence is genuinely 50/50 or the choice is a user preference, say so instead of inventing a recommendation.

Depth scales with stakes: one sentence of context for a trivial reversible choice; the full card for a material or one-way one. Never make the user open a file to answer.

## Host matrix

| Host | Tool | Limits | Where the detail goes |
| --- | --- | --- | --- |
| Claude Code | `AskUserQuestion` | 1–4 questions; 2–4 options; `header` ≤12 chars; option `{label, description}`; `multiSelect` for non-exclusive; free-text "Other" supplied by the UI/app; not available in subagents spawned via the Agent tool | Brief before the call; `description` = one-line gain + cost |
| Codex | `request_user_input` (Plan, blocking) or `request_user_input_async` (Default) | 1–3 questions (prefer 1); 2–3 options; `header` ≤12; one-sentence `question`; options `{label, description}` non-empty; recommended label suffixed `(Recommended)`; free-form via `isOther`; Default-mode async may auto-resolve | Brief before the call; `description` = gain + cost; silence is not an answer |
| OpenCode | `question` | One or more questions; `header` ≤30; options `{label, description}`; `multiple` for non-exclusive; "Type your own answer" automatic | Brief before the call; `description` = gain + cost |
| Antigravity | `ask_question` | `questions[]` with `question`, `options` (labels only) and `is_multi_select`; write-in automatic; no per-option description | Brief in its own message, then the tool call in a separate step with no long trailing prose; put gain/cost in the brief; do not add a manual "Other" |

**Why the brief is not optional:** Antigravity has no per-option description field, and Claude/Codex descriptions are short. The message before the tool is the only portable place for the full context and trade-offs.

## Templates

### Material one-way choice

```text
**Context** — We need to choose how to store the new audit trail before the migration.
**Why now** — The schema change blocks the deploy; choosing after the migration makes it a second migration.
**Evidence** — `db/schema.sql:42` has no append-only table; the audit query at `src/audit.ts:88` scans 4M rows.
**After the answer** — The selected design becomes the migration target; the other options are recorded as rejected.
**No answer** — The deploy is blocked; no schema change ships.

Options:
A. Append-only table (Recommended) — gain: one write path, simple replay; cost: a new table and a backfill; owner: platform team, this sprint; reversible: yes before backfill, no after.
B. Event stream — gain: replay and fan-out; cost: a broker and a new operational surface; owner: platform + ops, ongoing; reversible: no once consumers depend on it.
C. Reuse the existing audit log — gain: no new table; cost: the 4M-row scan stays and the migration does not fix it; owner: app team, every query; reversible: yes.
```

### Routine confirmation

```text
**Context** — The change touches the checkout copy. Run the translation sync before merge?
**Why now** — The release branch is ready; untranslated copy would ship.
**After the answer** — Either the sync runs and the branch waits, or the branch merges with the gap recorded.
**No answer** — The merge waits.

- Run the sync first (Recommended) — gain: complete UI copy; cost: one sync cycle.
- Proceed with explicit risk acceptance — gain: no delay; cost: untranslated copy ships, owner accepts the risk.
```

### Free-form question

```text
**Context** — The issue only reproduces on the customer's device; I cannot inspect it from the repository.
**Why now** — The next debugging step depends on the device state.
**Evidence** — The stack trace stops at `app/startup.ts:31`; no device or OS is recorded.
**After the answer** — I can pick the matching reproduction path.
**No answer** — The investigation stays blocked.

Question: What device model and OS version show the failure? (No options — this is genuinely free-form.)
```

## Failure modes

| Failure | Fix |
| --- | --- |
| Options list benefits only | Add the cost, who pays and reversibility; "no trade-off" needs the dimensions checked |
| Context lives only in the option description | Put the brief in normal message text; Antigravity cannot show descriptions |
| Several decisions in one "proceed?" | One decision per question; dependency-ordered rounds |
| A fact question the agent could look up | Look it up; ask only what the user owns |
| A one-option question | Either it is a confirmation with a real alternative, or it is not a question |
| A manual "Other" option | Remove it; the host supplies the write-in field |
| Silence treated as consent | A tool acknowledgement is not an answer; re-ask or use the fallback |
| A subagent asks the user | It cannot; return the brief and open cards to the caller |
| Asking in a review/audit where autonomy applies | Select the supported recommendation and record it; ask only what autonomy reserves |

## Enforcement and limits

- The universal gate is the rule; the `question-quality-remind.cjs` hook adds a broad prompt-time reminder and a gap-only post-question reminder. Both are advisory and fail open.
- Contract tests pin the rule text, the host matrix, the delivery bin and the reminder behavior. They prove the rule shipped and the hook behaves; they do **not** prove a model followed the brief.
- A blocking validator is deliberately absent: it cannot see the brief, and it would break legitimate free-form questions.
- The reminder can be disabled with `CK_QUESTION_QUALITY_REMIND=0` or by removing its hook registrations; the universal gate remains.

## Sources

- Claude Agent SDK, "Handle approvals and user input" — `https://platform.claude.com/docs/en/agent-sdk/user-input`
- Codex `request_user_input` schema — `https://github.com/openai/codex/blob/main/codex-rs/protocol/src/request_user_input.rs`
- OpenCode tools — `https://opencode.ai/docs/tools`
- Antigravity hooks and `/grill-me` — `https://antigravity.google/docs/hooks`, `https://antigravity.google/docs/commands/grill-me/`
