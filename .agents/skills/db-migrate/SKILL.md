---
name: db-migrate
description: '[DevOps] Use when a workflow step or the user asks for creating, running or reviewing database migrations. --mode=review audits migration safety read-only; init and adopt set up greenfield and brownfield projects.'
disable-model-invocation: false
---

> Codex compatibility note:
> - Invoke `$skill-name`: load the registered `.agents/skills/<name>/SKILL.md` and execute it with Codex tools; no separate `Skill` tool or Claude mode switch is needed. When a workflow step or another skill names a skill, read that file in full yourself (every line, with no line limit; in parts only when output is cut off): a skill whose implicit invocation is off is never loaded for you. Author `.claude/**`; mirrors are generated.
> - Track steps before execution and keep progress/evidence current. Explicit skill requests execute their protocol. Use the native question tool for required questions.
> - Map foreign tool names to available host capabilities. A name mismatch needs no approval; an actually unavailable required capability stops with its step/evidence and a user question before adaptation.
> - Subagent authorization: when a skill is user-invoked or AI-detected and its protocol requires subagents, that skill activation authorizes use of the required `spawn_agent` subagent(s) for that task.
> - Preserve protocol order unless the user approves a deviation. Workflows use `$start-workflow`: gates stay fixed; other steps may flex with logged reasons and evidence.
<!-- PROMPT-ENHANCE:STEP-TASK-ANCHOR:START -->

> **[BLOCKING]** Execute skill steps in declared order. NEVER skip, reorder, or merge steps without explicit user approval. Inside a workflow run, `$start-workflow` → Workflow-step mode bounds this rule.
> **[BLOCKING]** Before each step or sub-skill call, update todo tracking: set `in_progress` when step starts, set `completed` when step ends.
> **[BLOCKING]** Every completed/skipped step MUST include brief evidence or explicit skip reason.
> **[BLOCKING]** If Task tools are unavailable, create and maintain an equivalent step-by-step plan tracker with the same status transitions.

<!-- PROMPT-ENHANCE:STEP-TASK-ANCHOR:END -->

> **[BLOCKING] Mode routing — detect FIRST.** Select `--mode=init|adopt|add|update|list|rollback|review`; the legacy positional `add <name>`, `update`, `list` and `rollback` keep the same meaning, and no argument shows status. Read the selected mode's section before acting ([Mode Dispatch](#mode-dispatch)). Every mode works directly without a workflow.

## Quick Summary

**Goal:** Own the migration lifecycle for greenfield and brownfield projects — set up the project, classify and create a migration, apply it with evidence, roll back, or review migration safety read-only.

**Summary:** Detect the mode → resolve engine, paths and project policy → apply the migration-safety contract → classify before creating → get explicit approval before files and before a non-local apply → prove the result. `--mode=review` is a read-only pass that never applies or edits a migration.

**Workflow:**

1. **Route** — detect the mode, engine, migration paths, baseline and envelope from project config and repository evidence.
2. **Design** — classify every statement from its SQL, choose the migration shape and write the required header before files exist.
3. **Approve** — present the design; create files only after explicit user approval.
4. **Apply and verify** — dry-run/plan, backup advice, non-local `database-admin` review, apply, then verify and record evidence.
5. **Review** — `--mode=review` runs the eight checks once, validates findings and returns `CLEAN` or `HAS ISSUES`.

**Key Rules:**

- `SYNC:migration-safety-gate` owns the invariants; this skill owns the procedure. Read the contract's published file when its text is not in context.
- No migration file is created without explicit user approval of its design, and no non-local apply runs without the `database-admin` review and a second explicit approval.
- Back up before every destructive migration; name the rollback or recovery path in the migration header.
- Engine syntax and commands come from the configured `framework.backendPatternsDoc`; when it is `N/A` or absent, use the configured tool's documentation and existing repository migrations, and state the fallback. Never invent engine-specific SQL.
- Never edit an applied migration file; create a new migration. A baselined legacy file follows the touched-file rule in [Brownfield Adoption](#brownfield-adoption----modeadopt).
- Review mode is read-only: no apply, no edit, no second round budget.

**Be skeptical. Apply critical thinking, sequential thinking. Every claim needs traced proof, confidence percentages (Idea should be more than 80%).**

Database migration: $ARGUMENTS

## Contents

- [Quick Summary](#quick-summary)
- [Mode Dispatch](#mode-dispatch)
- [Project Context](#project-context)
- [Migration Header](#migration-header)
- [Classify and Design](#classify-and-design)
- [Create — `add` / `--mode=add`](#create--add----modeadd)
- [Apply — `update` / `--mode=update`](#apply--update----modeupdate)
- [List and Status](#list-and-status)
- [Rollback — `rollback` / `--mode=rollback`](#rollback--rollback----moderollback)
- [Greenfield Setup — `--mode=init`](#greenfield-setup----modeinit)
- [Brownfield Adoption — `--mode=adopt`](#brownfield-adoption----modeadopt)
- [Review Mode — `--mode=review`](#review-mode----modereview)
- [Sub-Agent Type Override](#sub-agent-type-override)
- [Prompt-Enhance Closing Anchors](#prompt-enhance-closing-anchors)
- [Closing Reminders](#closing-reminders)

## Mode Dispatch

| Mode                                                                       | Purpose                                                                              | Read in full FIRST          |
| -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ | --------------------------- |
| _(none)_                                                                   | Status: engine, paths, pending migrations, baseline and envelope state               | —                           |
| `--mode=init`                                                              | Greenfield setup: config, class activation, first-migration and test-kit checklist   | —                           |
| `--mode=adopt`                                                             | Brownfield adoption: inventory, baseline record, class activation, touched-file rule | —                           |
| `--mode=add <name>` · `add <name>`                                         | Classify, design, approve and create one migration with its header                   | —                           |
| `--mode=update` · `update`                                                 | Plan/dry-run, evidence, approval and apply                                           | —                           |
| `--mode=list` · `list`                                                     | List migrations and status, including baseline state                                 | —                           |
| `--mode=rollback` · `rollback`                                             | Revert the last applied migration with recovery evidence                             | —                           |
| `--mode=review [--review-only\|--fix-loop] [--loop-owner=caller] [target]` | Read-only safety review through eight checks                                         | `references/mode-review.md` |

- **[BLOCKING]** `--mode=review` reads `references/mode-review.md` in full FIRST; it replaces every doing step with a read-only pass.
- Read the published `SYNC:migration-safety-gate` file before creating, changing or applying a migration; the guide entry names its path.

## Project Context

Resolve before any doing mode:

1. Read the project config (default `docs/project-config.json`) and repository evidence: `databases.migrations` (`enabled`, `engine`, `paths`, `baseline`, `commands`, `envelope`), manifests, and existing migration directories.
2. Resolve the engine syntax reference at `framework.backendPatternsDoc`. When it is `N/A` or absent, use the configured migration tool's documentation and existing repository migrations; record the fallback.
3. If config is absent, derive the engine and paths from evidence, state the assumption, and offer `--mode=init` (or `$project-config`) once. `list`, status and `review` may continue read-only; `add`, `update` and `rollback` need `init` first when no migration config or history exists.
4. An absent `databases.migrations` means disabled; a malformed declared block fails closed with the field named. Never guess a disabled project's engine.

## Migration Header

Every new or touched migration records these fields in its file header or migration metadata:

| Field                | Values                                     | Required when                                                                 |
| -------------------- | ------------------------------------------ | ----------------------------------------------------------------------------- |
| `growth`             | `metadata` (O(1)) · `data` (O(n))          | always                                                                        |
| `transactional`      | `yes` · `no — <reason>`                    | always                                                                        |
| `writer-safety`      | `none` · `captured` · `frozen` · `stopped` | any copy or backfill beside live writes                                       |
| `requires-finalized` | `yes` · `no`                               | yes when a later release or contract depends on completed backfill and verify |
| `verify`             | verify query or evidence pointer           | any data work                                                                 |
| `rollback`           | revert path or forward-recovery plan       | always                                                                        |

- A missing header is not ready to create: complete the design instead of creating the file.
- **Execution envelope:** name the four clocks — deploy/runner wait, statement timeout, start/job limit and lock/query timeout. Record the smallest enforced clock minus overhead; work that can exceed it is not deploy-path work.

## Classify and Design

Before `add`, the first greenfield migration, or a touched legacy file:

1. **Classify from the SQL, not from a size estimate:** metadata/O(1) versus data/O(n), and schema versus data versus contract. Never run O(n) work in the deploy path.
2. **Data work is batch-atomic:** keyset cursor, idempotent predicate, bounded batch, resume after a crash, and a final verify query. A failed file must not restart completed batches.
3. **Writer safety:** capture only when one source row maps to one target row in a new table or column; otherwise freeze with a dedicated error, or stop writers. Never silently drop a write made during the transition.
4. **Expand → backfill → switch reads → contract:** never drop, rename or narrow in the same release that introduces the replacement; contract only after verify proves completeness.
5. **Bound lock waits and retries:** retry only transient errors (lock timeout, deadlock, serialization, server restart); throttle background batches and stop after repeated identical failures.
6. **Ownership and reach:** one owning module; cover every tenant or partition, including inactive ones.
7. **Rollback or recovery:** name the revert path, or a restore/forward-fix with an owner when the change is irreversible.

## Create — `add` / `--mode=add`

1. **Design first:** growth class, migration shape, header, writer plan, verify, rollback and envelope — plus the lock-cost recipe for a lock-sensitive change.
2. **Approval before files:** present the design and wait for explicit user approval before creating any migration file.
3. **Create:** run the configured add command; for data/document migrations follow the executor and folder the project reference names.
4. **Verify the file:** header present, ordering safe, no applied file edited, no engine-specific invention.
5. **Record evidence:** command, path, classification and approval.

## Apply — `update` / `--mode=update`

1. **Show the plan:** pending migrations, their growth class, envelope and lock cost; run the tool's dry-run/plan when it supports one.
2. **Backup advice:** recommend a backup before destructive operations and require a verified backup before a destructive non-local apply.
3. **Non-local review (MANDATORY):** before staging or production, spawn the `database-admin` review below and present its findings.
4. **Approval, then apply:** get explicit user approval, run the configured apply command and capture what ran, duration, rows, quarantine and finalize state.
5. **Verify:** run the header's verify query and finalize check; confirm schema and data. A failure records its cause and recovery — do not retry data, constraint, syntax or statement-timeout errors.

## List and Status

`list` and no-argument status are read-only:

- Show the engine, migration paths, applied/pending migrations, baseline count and accepted risks, and the recorded envelope.
- `list` never applies or edits; report a missing or malformed config declaration as a finding, not as clean.

## Rollback — `rollback` / `--mode=rollback`

1. Identify the last applied migration and confirm the header's rollback or recovery path.
2. Recommend, and for data-destructive work verify, a backup before reverting.
3. Run the configured rollback command; verify schema and data afterwards.
4. Record the evidence and any irreversible step. Never rerun a failed rollback blindly.

## Greenfield Setup — `--mode=init`

Checklist; do not create migration files before the design and approval steps:

- [ ] Engine and migration tool detected from dependency and runner evidence; no migration history exists yet.
- [ ] `databases.migrations` written with `enabled`, `engine`, `paths`, `commands` and `envelope`.
- [ ] Detected-class activation: with user approval run `node .claude/hooks/lib/convention-merge.cjs --detect --merge --write --enable` so the first migration path receives the migration class. If the user declines, record `class not activated` and keep the protocol trigger as the route.
- [ ] First migration designed with its classification, header and envelope — greenfield enforces the contract from the first migration.
- [ ] Test kit: a check that fails when a new migration omits the header, a dry-run/plan command the project can run locally, and a checkpoint/resume test for data work or an explicit `N/A` with its owner.
- [ ] Report the engine, paths, config diff, activation state and next command.

## Brownfield Adoption — `--mode=adopt`

Checklist:

- [ ] Inventory every existing migration file: path, sha256, owner and date.
- [ ] Baseline config: `databases.migrations.baseline = { "path": "<project-owned path>", "format": "json" }`; the path is project-owned and no framework default is invented.
- [ ] Baseline file: `{ "version": 1, "files": [{ "path": "...", "sha256": "...", "acceptedRisk": "...", "owner": "...", "acceptedAt": "YYYY-MM-DD" }] }`. `acceptedRisk` names why the legacy file is exempt now; `owner` is accountable for it.
- [ ] Write `databases.migrations`, then with user approval run `node .claude/hooks/lib/convention-merge.cjs --detect --merge --write --enable`. If the user declines, record `class not activated`.
- [ ] Touched-file rule: editing a baselined file makes it subject to the current contract; keep an exemption only through an explicit accepted-risk entry (owner, date) and update its hash.
- [ ] Burn-down: new files never enter the baseline; report the accepted-risk count and the remaining owners. Untouched history is not blocked retroactively.
- [ ] Present the inventory, baseline diff and accepted risks for approval before writing the baseline file.

## Review Mode — `--mode=review`

Read `references/mode-review.md` in full first. It is read-only: no apply, no edit, no create. Standalone defaults to review-only; `--fix-loop --loop-owner=caller` returns the validated report to the caller that owns fixes and re-review. A clean pass reports `Migration review: CLEAN — <paths>`; no migration surface reports `Migration review: SKIPPED — no migration surface in <paths>`.

## Sub-Agent Type Override

> **MANDATORY for non-local migration apply:** Spawn `database-admin` sub-agent (`agent_type: "database-admin"`) for safety review BEFORE applying to staging or production.
> **Rationale:** `database-admin` specializes in query plans, index impact analysis, locking behavior, backup/restore, and replication — context the main agent lacks for production-safe migration decisions.

---

> **[IMPORTANT]** Use todo tracking to break ALL work into small tasks BEFORE starting. This prevents context loss from long files. Keep task depth proportional to the work.

**Prerequisites:** **MUST ATTENTION READ** before executing:

- `domain-entities-reference.md` under the reference-docs root (default `docs/project-reference`; `docsRoots.projectReference.path` in `docs/project-config.json` overrides) — Domain entity catalog, relationships, cross-service sync (read when task involves business entities/models)

<!-- PROTOCOL-GUIDES:START -->

> **Protocol guides** — Apply each protocol only when its read-when condition holds. If a protocol's text is not in your context, read its file below before you act on it.

- `evidence-based-reasoning` — Ground every material claim in file:line, config or source evidence, with stated confidence; making any claim, finding or recommendation → .claude/skills/shared/protocols/evidence-based-reasoning.md
- `migration-safety-gate` — Migration safety for schema and data changes: envelope, growth class, expand-contract, writer safety, resumability and evidence; planning, writing, running or reviewing a database migration, backfill or schema change → .claude/skills/shared/protocols/migration-safety-gate.md
- `review-decision-autonomy` — Choose supported review decisions and ask before extending the round budget; running any review or audit skill or mode → .claude/skills/shared/protocols/review-decision-autonomy.md
- `review-policy` — Review-only or a five-round fix loop with explicit extension and fresh post-fix evidence; deciding round eligibility, blocking findings or review state → .claude/skills/shared/protocols/review-policy.md
- `severity-rubric` — One consequence-based Critical, High, Medium, Low scale for every finding and gate; classifying a finding or deciding whether a review round passes → .claude/skills/shared/protocols/severity-rubric.md
- `source-test-drift-check` — When source behavior changes, reconcile the affected tests from evidence; code, fix, test or review work changes behavior → .claude/skills/shared/protocols/source-test-drift-check.md
- `sub-agent-selection` — Pick the sub-agent type from the routing guide; choosing which sub-agent to spawn → .claude/skills/shared/protocols/sub-agent-selection.md
- `understand-code-first` — Read and trace the target and existing patterns before changing code; planning or editing code → .claude/skills/shared/protocols/understand-code-first.md

<!-- PROTOCOL-GUIDES:END -->

<!-- SYNC:migration-safety-gate:reminder -->

- **MUST ATTENTION** migration work: name the smallest clock; keep only O(1) in the deploy path; expand → backfill → contract; batch + cursor + verify for data; capture or refuse writes; retry only transients; record the evidence. No migration surface = say skip.

<!-- /SYNC:migration-safety-gate:reminder -->

<!-- SYNC:review-decision-autonomy:reminder -->

**MUST ATTENTION** Decide supported review choices and recommendations, record the rationale, and finish without routine user questions. Keep round-limit extension, indispensable facts and actual action authority; preserve source coverage, validation, tests, read-only boundaries and budgets. Review decisions do not accept open risks or make a failed gate pass.

<!-- /SYNC:review-decision-autonomy:reminder -->

<!-- SYNC:review-policy:reminder -->

**MUST ATTENTION** Triage all targets, plan and create review/validation/fix/fresh re-review tasks first. Review-only reports without edits; fix-loop freshly reviews every repair under one fixing owner. Default cap five rounds: disclose deferred LOWs, ask and wait before a bounded extension for MEDIUM+ or failed required checks. Preserve scope, coverage and actual operation authority.

<!-- /SYNC:review-policy:reminder -->

<!-- SYNC:severity-rubric:reminder -->

- **MANDATORY** Classify every finding Critical/High/Medium/Low by consequence using the affected asset, shipped impact, exposure, reversibility, evidence location, and confidence; Critical/High/MEDIUM remain actionable under the round bar, while LOW is recorded/deferred from round 2 onward.
- **MANDATORY** A finding names a reachable trigger path (caller, input, state or event that reaches the defect) and a consequence; an unreachable concern is an observation, and unsettled reachability is `NOT VERIFIABLE` only when the concern would be MEDIUM or higher (an observation otherwise) — never a speculative LOW.
- **MANDATORY** Keep binary gates separate from severity: a failed test, security must-fix, required artifact, or parity check blocks at every round and is never relabeled LOW.
- **MANDATORY** Score-based skills (sre 0-2, perf two-axis) map onto the same four tiers — no parallel severity vocabulary.

<!-- /SYNC:severity-rubric:reminder -->

<!-- SYNC:understand-code-first:reminder -->

**IMPORTANT MUST ATTENTION** for code work, read the target and relevant conventions before planning or editing; seek 3+ fitting examples when available and record fewer/none. Do not impose code discovery on work with no code surface. The code graph is optional, stale-able advice for high-risk impact, never a requirement.

<!-- /SYNC:understand-code-first:reminder -->

<!-- SYNC:evidence-based-reasoning:reminder -->

**IMPORTANT MUST ATTENTION** cite `file:line` evidence for every claim; never speculate. Confidence >80% to act, <60% = do NOT recommend; "not enough evidence" is valid output.

<!-- /SYNC:evidence-based-reasoning:reminder -->

<!-- PROMPT-ENHANCE:STEP-TASK-CLOSING:START -->

## Prompt-Enhance Closing Anchors

**IMPORTANT MUST ATTENTION** follow declared step order for this skill; NEVER skip, reorder, or merge steps without explicit user approval; inside a workflow run, `$start-workflow` → Workflow-step mode bounds this
**IMPORTANT MUST ATTENTION** for every step/sub-skill call: set `in_progress` before execution, set `completed` after execution
**IMPORTANT MUST ATTENTION** every skipped step MUST include explicit reason; every completed step MUST include concise evidence
**IMPORTANT MUST ATTENTION** if Task tools unavailable, maintain an equivalent step-by-step plan tracker with synchronized statuses

<!-- PROMPT-ENHANCE:STEP-TASK-CLOSING:END -->

## Closing Reminders

**Protocols in force (concise digest of the SYNC/shared blocks this skill carries):**

- **Migration Safety:** name the smallest enforced clock, classify from SQL, expand before contract, declare writer safety, checkpoint data work, record verify and rollback.
- **Review Policy:** review-only reports once; a caller-owned pass stays read-only and owns no second round.
- **Review Decision Autonomy:** decide supported review choices, record the rationale, and retain the tool for round extensions and actual authority.
- **Severity:** classify by consequence with a reachable trigger; `NOT VERIFIABLE` is an evidence state, never a LOW.
- **Source/Test Drift:** When migration or runner behavior changes, reconcile its affected tests and verification evidence from the source.
- **Sub-Agent Selection:** Route specialized domains to matching specialist agent; NEVER `code-reviewer`.
- **Understand Code First:** Search 3+ patterns and read code before any modification.

- **MANDATORY IMPORTANT MUST ATTENTION** break work into small todo tasks using todo tracking BEFORE starting
- **MANDATORY IMPORTANT MUST ATTENTION** search codebase for 3+ similar patterns before creating new code
- **MANDATORY IMPORTANT MUST ATTENTION** cite `file:line` evidence for every claim (confidence >80% to act)
- **MANDATORY IMPORTANT MUST ATTENTION** add a final review todo task to verify work quality
- **Parallel Sub-Agent Dispatch:** Tag tasks PAR/SEQ, group PAR into disjoint-write-set waves, spawn each wave in ONE message, barrier before advancing.
  **MANDATORY IMPORTANT MUST ATTENTION** READ the following files before starting:

**[TASK-PLANNING]** Before acting, analyze task scope and systematically break it into small todo tasks and sub-tasks using todo tracking.

> **[IMPORTANT]** Analyze how big the task is and break it into many small todo tasks systematically before starting — this is very important.
