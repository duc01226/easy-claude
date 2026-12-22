---
name: harness-setup
description: '[Quality] Use when a workflow step or the user asks for an agent quality harness with project guidance and automated/review feedback. --mode=readiness checks it at task start.'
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

## Quick Summary

Select [Audit Mode](#audit-mode) or [Readiness Mode](#readiness-mode) before the setup phases when requested.

**Goal:** Wire every feedforward guide and feedback sensor into the greenfield project so all later AI coding agents operate with maximum guidance and self-correct against quality gates BEFORE human review — raising first-attempt quality and catching defects at the earliest, cheapest stage.

**Summary:**
- **Purpose:** complete the outer harness—feedforward guidance plus computational and inferential feedback—so later agents self-correct before human review.
- **Testability contract:** resolve Unit/Integration/System/E2E and warranted Performance/Scale applicability from runner/config evidence; record owner/root/data, copy-ready full/focused commands, zero-match behavior, CI/simple Windows/macOS/Linux entry, unique run/data identity, and repeat proof. Block unresolved applicable fields; record evidence-backed `N/A` for non-applicable tiers.
- **Ordered path:** 1 Guards → 2 Phase A Stack Detection → 3 Phase B Feedforward Guides → 4 Phase C Computational Sensors → 5 Phase D Inferential Sensors → 6 Phase E Behaviour Harness → 7 Phase F Inventory Report → 8 Next Steps. Each phase blocks the next; feedforward and sensor choices require `ask user question tool`.
- **Existing projects:** stack and sensor facts come from the repository (manifests, tool configs, CI, the project config) instead of plan or architecture reports; missing computational sensors route to `$linter-setup --mode=brownfield`, whose baselines keep the existing tree green.
- **Quality boundary:** `$linter-setup` supplies computational sensors; this skill never installs them. Require intent-protecting evidence selected by profile, risk, tooling and budget; mutation/property sensors are optional, line coverage diagnostic; append inventory after every phase and keep it living.

**Readiness mode (`--mode=readiness`):** the optional first step of `workflow-feature`, `workflow-bugfix` and `workflow-implement-spec`, and the route `$integration-test` takes when no test project exists. Read `references/readiness-mode.md` and follow only it: run `node .claude/scripts/harness-readiness.cjs --json`, then end proven (set up after one plain-language yes), proposed (a team-owned repository: nothing written) or declined (recorded), and hand back to the task. The phases below do not run in this mode.

**Main steps (run in order — each BLOCKS the next):**

1. **Guards** — verify the local commands, pre-commit and applicable CI wiring. Reuse any existing inventory.
2. **Phase A — Stack Detection** — read plan / `architecture --mode=design` / tech-stack reports; write `stack-profile.md`; use `ask user question tool` for undetectable fields.
3. **Phase B — Feedforward Guides** — when `portability.generateClaudeMd` is `false`, the project owns `CLAUDE.md` and `AGENTS.md`: propose their additions for the owner to make by hand and never edit them; otherwise author/enhance CLAUDE.md/AGENTS.md (architecture patterns, anti-patterns, naming, boundaries), skill-activation rules, `docs/architecture/*` notes, and pattern catalog; confirm via `ask user question tool`.
4. **Phase C — Computational Sensors** — apply [Harness Engineering](../shared/protocols/harness-setup.md) across correctness, security and performance. Confirm commands, scope and proof or name the verifier.
5. **Phase D — Inferential Sensors** — wire review skills to lifecycle gates (`$why-review` pre-impl · `$test-review` on every change and pull request, through the required change review · `$code-quality-review` pre-commit · `$domain-analysis --mode=review` post-impl · `$production-readiness-review` + `$security-audit` pre-release · `$scan-codebase-health` recurring · `$integration-test --mode=review` feature-area TC audit BOTH pre-release AND recurring, catching orphaned Section-8 TCs and uncovered behavior); record under `## Review Gates`.
6. **Phase E — Behaviour Harness** — choose spec format, profile-fit test tiers, fixtures and intent-protecting evidence, and `test-strategy.md`; NEVER gate on line `%`.
7. **Phase F — Inventory Report** — write the committed harness inventory (`references/harness-inventory.md`: path, detection, runtime row, format) with all sensors and gaps; present it via `ask user question tool`.
8. **Next Steps** — use `ask user question tool` to choose `$feature-implement` (recommended), `$why-review`, or skip.

**Produces:**

- Feedforward guides: CLAUDE.md/AGENTS.md conventions, architecture docs, pattern catalogs, skill-activation rules
- Computational feedback sensors: `$linter-setup` linters, formatters, pre-commit hooks, and CI gates
- Inferential feedback sensors: AI review skills wired to lifecycle stages
- Harness inventory: `harness-inventory.md` under the project-reference root (path and format: `references/harness-inventory.md`)

**When invoked:** After `$scaffold` + `$linter-setup` in greenfield workflow; scaffolding must be complete. On an existing project, directly or from `$project-init`'s harness offer: the existing code is the scaffold.

**Does NOT do:** Install linters or configure formatters; `$linter-setup` owns that work.

---

## Contents

- [Quick Summary](#quick-summary)
- [Readiness Mode](#readiness-mode)
- [Audit Mode](#audit-mode)
- [Activation Guards](#activation-guards)
- [Phase A — Stack Detection](#phase-a--stack-detection)
- [Phase B — Feedforward Guide Setup (Inferential)](#phase-b--feedforward-guide-setup-inferential)
- [Phase C — Computational Feedback Sensors](#phase-c--computational-feedback-sensors)
- [Phase D — Inferential Feedback Sensors](#phase-d--inferential-feedback-sensors)
- [Phase E — Behaviour Harness (Spec + Test Strategy)](#phase-e--behaviour-harness-spec--test-strategy)
- [Phase F — Harness Inventory Report](#phase-f--harness-inventory-report)
- [Next Steps](#next-steps)
- [Prompt-Enhance Closing Anchors](#prompt-enhance-closing-anchors)
- [Closing Reminders](#closing-reminders)

## Readiness Mode

With `--mode=readiness`, read `references/readiness-mode.md` and follow it instead of the guards and phases below. The readiness check owns detection (`.claude/scripts/harness-readiness.cjs`; it reads the inventory Summary this skill writes); the reference owns the consent, the ownership guard, the decline record and the hand-back.

## Audit Mode

With `--mode=audit` or an explicit request to audit/review the harness, enter this read-only mode before setup guards. Apply [Harness Engineering](../shared/protocols/harness-setup.md) and the [Local quality checks inventory](references/harness-inventory.md#local-quality-checks). Inspect correctness, security and performance using repository declarations and available prior results. Report configured coverage, observed candidate results and enforcement separately. Missing or stale proof stays unverified. Reconstruct the rows when no inventory exists and name the smallest local follow-up and owner for each warranted gap. Return the assessment without setup, installs, executions, uploads or changes to project files. Use `test-review --scope=harness` to assess existing lane selection, executed cases and fixture ownership. For an applicable migration-managed database, include the existing evidence or gaps from `db-migrate --mode=review --scope=harness`.

## Activation Guards

**Check 1 — `$linter-setup` prerequisite (BLOCK if missing):** Identify the project-owned local verification command and its rule, pre-commit and applicable CI wiring. A config file alone supplies no execution proof. If required tooling or wiring is missing, offer `$linter-setup` before Phase A. On an existing project, recommend `$linter-setup --mode=brownfield` and explain how its ratchet preserves existing coverage. A recorded no lets an existing project continue with `declined` gaps.

**Check 2 — Existing harness inventory:** Check the committed inventory named in `references/harness-inventory.md`, and the legacy `tmp/harness/harness-inventory.md`, which is merged into it once. If found → `ask user question tool`: "Harness inventory already exists — re-run to enhance existing harness, or skip?" Existing `CLAUDE.md`/`AGENTS.md` are feedforward guides to enhance, NEVER skip signals.

---

## Phase A — Stack Detection

Read, in order: `plan.md` frontmatter → `architecture --mode=design` report → tech-stack-comparison report → repository evidence (manifests, lockfiles, tool configs, CI files, the project config), which is the primary source on an existing project. Extract:

- Primary language(s) and framework(s)
- Test framework and test runner
- CI provider/tooling
- Package manager and monorepo structure (if any)
- Module system and build tooling

Write detection result to `tmp/harness/stack-profile.md`.

If any field is undetectable → `ask user question tool` before proceeding.

---

## Phase B — Feedforward Guide Setup (Inferential)

Read `.claude/skills/shared/protocols/context-engineering-principles.md` when creating or changing persistent instruction files; apply its **Instruction-file audit** before finalizing those outputs, including later review-gate additions. Preserve generated ownership and existing confirmation gates.

For each guide type, check existence; create it or enhance an existing guide:

1. **CLAUDE.md / AGENTS.md — Architecture conventions:** add "Architecture Patterns" (choices from `$architecture --mode=design`, e.g., Clean Architecture, CQRS, Repository), "Anti-Patterns" (stack-specific), "Naming Conventions" (language-idiomatic), and "Module Boundaries" (allowed imports and dependency direction).
2. **Skill activation rules:** document CLAUDE.md auto-activation for common stack tasks, e.g., domain-entity changes → `$domain-analysis --mode=review`; before commits → `$code-quality-review`.
3. **Architecture notes:** create `docs/architecture/` with `bounded-contexts.md` (boundaries/ownership), `dependency-rules.md` (allowed layer imports), and `naming-conventions.md` (project-specific file/class/function names).
4. **Pattern catalog:** create `docs/architecture/pattern-catalog.md`, document each `$architecture --mode=design` choice with DO/DON'T examples, and anchor examples to actual project files once scaffolding produces them.
5. **Discovery gate:** every created or enhanced guide leads with its purpose, when to read it and its critical rules, ends with closing reminders when long, and is routed from the root instruction file or docs index by a `read <path> when <situation>` trigger — a guide nothing routes to is never read. Put generated root-context changes through `$ai-context-refresh`, not a hand-edit of a generated section; run `$prompt-enhance` on each hand-owned guide that changed.

Present created/updated guides via `ask user question tool`: "Feedforward guides above will be created/enhanced. Confirm or adjust?"

---

## Phase C — Computational Feedback Sensors

Read [check guidance](references/check-guidance.md) when adding or materially changing a deterministic check. Connect each such check to its concise rule, compliant example and existing pre-action discovery route as part of setup.

Read `.claude/docs/security-harness-catalog.md` when selecting security controls. Inventory Secret scan, Dependency scan and Security analysis, plus applicable CI/IaC/container/AI checks; reuse existing tools. Record scope/cadence/owner/budget and actual evidence, including failed/unverified results. Task-start security rows are informational; the owning setup/review gate decides enforcement. Security exceptions follow SH-7, never silent blanket baselines.

For an applicable public release, read the [public exposure release gate](../../../.claude/docs/security-harness-catalog.md#public-exposure-release-gate). Add separate inventory rows for the publish-output check and the served-exposure check. Name each scope, owner, stage, candidate identity and blocking evidence. Reuse the project's commands and authorized target. Route promotion wiring to the release owner and keep proof UNVERIFIED until the checks run on the release candidate.

Resolve the [Local quality checks inventory](references/harness-inventory.md#local-quality-checks) from the design or repository. Confirm each warranted local command, scope, provisioning and enforcement evidence, or record its gap. Route missing mechanical and static controls to `$linter-setup` within the setup authority. Use F5 to select the warranted workload and budget. Reuse an existing bounded-work check for the small-profile floor when it fits. If a warranted performance runner is missing and setup is authorized, route its setup to `$performance-test --mode=init`. Record deferred proof with the final verifier and keep its status unverified until it runs. Preserve the performance skill's execution authority.

For an applicable migration wiring gap, route authorized setup to `db-migrate --mode=setup`. When the caller has a dedicated migration setup occurrence, hand it the gap and expected proof. If wiring is already in place, record missing runner results with the existing local verifier.

---

## Phase D — Inferential Feedback Sensors

Configure AI review skills by lifecycle stage. Present via `ask user question tool`: "Which inferential sensors should be mandatory vs optional for this repository?"

- **Pre-implementation:** `$why-review` validates design rationale before the implementation approach is committed.
- **Every change and pull request (mandatory):** `$test-review` is the per-change test sensor (`SYNC:test-review-gate`). The required change review calls it on every pass: coverage of each changed behavior per applicable test layer, test quality and flaky patterns, and spec ↔ tests ↔ code sync. Record the project's applicable layers and their review owners, and list it in the harness inventory; a project with no test layer yet still records it, and each layer reads `N/A` with evidence.
- **Pre-commit:** document in CLAUDE.md that significant changes run `$code-quality-review`.
- **Post-implementation:** `$domain-analysis --mode=review` when domain entity files are in the changeset.
- **Pre-release (mandatory):** `$production-readiness-review` for reliability/operations and `$security-audit` for production security.
- **Recurring drift:** schedule `$scan-codebase-health` quarterly or on CI schedule. Also wire `$integration-test --mode=review`'s Missing Integration Test / Spec-Coverage Gate feature-area TC audit (Phase 3 addendum), which catches orphaned Section-8 TCs and uncovered behavior, both pre-release alongside the two mandatory gates and on the same recurring cadence; a diff-scoped run cannot catch a Section-8 TC whose test regressed outside the current changeset.

Add the agreed sensor configuration to CLAUDE.md under "## Review Gates".

---

## Phase E — Behaviour Harness (Spec + Test Strategy)

Define the project behaviour harness:

- **Functional spec:** `ask user question tool`: "Feature documentation format?" Options: feature-spec (8-section tech-free), TDD specs only, lightweight ADRs. Establish the business spec root (default `docs/specs`; a `specRoots.business.path` entry in `docs/project-config.json` overrides the path) or an equivalent spec home.
- **Test tiers:** Select boundaries from the accepted design and real project surfaces. Unit may cover pure rules. Integration exercises applicable production boundaries, and system/E2E cover warranted user and runtime paths. Record N/A only when the tier itself does not apply.
- **Approved fixtures:** follow the project’s supported data/isolation policy; share only immutable reference snapshots. Preserve persistent/additive data and prove repeatability without destructive reset. After evidence capture, supported cleanup may remove only current-run ephemeral resources, never shared/user-owned or another run’s data.

### Testability & Execution Matrix (write to `test-strategy.md`)

Copy the `architecture --mode=design` contract into `test-strategy.md`; resolve every tier from verified project/configuration evidence before choosing tools:

| Tier | Applicability + evidence | Owner | Runner/framework + config | Test root | Data/fixture policy | Full command | Focused/partial command | Zero-match behavior | CI gate | Simple Windows/macOS/Linux entry point | Repeat proof |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Unit | `APPLICABLE` / `N/A — {evidence}` | {owner} | {runner/config} | {root} | {fixtures/factories} | `{command}` | `{filter}` | `{non-zero behavior}` | {gate} | `{command, or .cmd + .sh pair}` | `{result or planned owner}` |
| Integration/System | `APPLICABLE` / `N/A — {evidence}` | {owner} | {runner/config} | {root} | {public-path + additive data} | `{command}` | `{filter}` | `{non-zero behavior}` | {gate} | `{command, or .cmd + .sh pair}` | `{two no-reset runs}` |
| E2E | `APPLICABLE` / `N/A — {evidence}` | {owner} | {configured browser/config} | {root} | {reachable journey data} | `{command}` | `{filter}` | `{non-zero behavior}` | {gate} | `{command, or .cmd + .sh pair}` | `{result or evidence-backed N/A}` |

Required tiers remain `APPLICABLE` when their runner, config, root or command is missing. Record the setup gap with its owner. Apply the same rule to E2E without assuming a browser stack. Full/focused commands must be copy-ready, report exact counts/exit status, and fail invalid or zero-match selection.

### Run, Data, Isolation & Repeat Policy (write beside the matrix)

For each applicable persistent-state tier, record run/test identity generation and unique business-data suffix, supported public paths, realistic valid data, count-before-create idempotent/restart-safe reference setup, keyed additive accumulation with integrity checks, mutable-root/parallel-worker isolation, immutable shared data, realistic actor pacing, observable arrange barriers, and exact results. Require two consecutive no-reset full runs for an integration tier and one fresh green full run for any other tier; until executed, mark proof `planned — {owner}`, not PASS. Keep property/invariant, mutation, change, and behavior coverage meaningful; line coverage remains diagnostic only.

**Test-strength sensors (NOT a line-coverage gate):**

- **Line coverage is a diagnostic only — NEVER gate a build on it.** Low coverage is a useful NEGATIVE signal (an area is untested → investigate); high coverage is NOT evidence of quality (lines can execute with no meaningful assertion). Report it as a diagnostic; do not fail CI on a coverage %.
- **Test-strength evidence:** Follow the shared Harness Engineering owner and F4. Select assertion-intent review, contract checks, targeted mutation/fault injection, property/metamorphic checks or a focused defect probe according to invariant risk, stack and budget. Record the protected outcome and a concrete break the assertion catches. No mutation tool, property tool or score threshold is universally required. Ask before installing an optional sensor; when selected, document its meaningful maintained threshold and limits.
- **Property checks (optional sensor):** choose them for broad-input invariants when tooling and risk justify them; otherwise record the alternate assertion/contract evidence. Tool absence alone is not a gap.
- **Keep behavior/change-coverage (meaningful, not a %):** every behavior-changing file must have a test that asserts the changed outcome — see `$integration-test --mode=review` Gate 7. This is the right notion of "coverage"; the line-% is not.

Document the agreed strategy in `docs/architecture/test-strategy.md`.

---

## Phase F — Harness Inventory Report

Review the configured test lanes and fixture owners against the shared Test Architecture & Execution Contract. Record the expected collection and local execution evidence for each required lane. Name the final verifier when evidence is pending.

Read `references/harness-inventory.md` and write or update the committed inventory it names: the Summary, Local Quality Checks for all three areas, testability contract copied from `test-strategy.md`, feedforward guides, both sensor tables and open gaps. Missing or placeholder evidence stays an open gap, never a PASS.

Present inventory to user for review via `ask user question tool`.

---

## Next Steps

> **Inside a workflow:** when this skill runs as a step of an active workflow, skip the prompts in this section and return the result — the workflow's next step decides what runs (`$start-workflow` → Step Execution Protocol, Workflow-step mode).

**Standalone setup:** If a required local check lacks current passing evidence, use the configured local verifier for authorized checks. Finish tracked inventory changes before this run and record results in the candidate receipt or local run report. Preserve each specialist's execution authority. If required proof is still missing, failed or stale, report the blocker and its verification owner. Offer implementation only after required local proof is current and passing.

`ask user question tool`:

- **"$feature-implement (Recommended)"** — Begin implementing the project plan with full harness in place
- **"$why-review"** — Review harness design rationale before proceeding
- **"Skip"** — Proceed manually without workflow guidance

---

> **[IMPORTANT]** Use todo tracking to break ALL work into small tasks BEFORE starting. This prevents context loss from long files. Keep task depth proportional to the work.

<!-- PROTOCOL-GUIDES:START -->

> **Protocol guides** — Apply each protocol only when its read-when condition holds. If a protocol's text is not in your context, read its file below before you act on it.

- `engineering-foundation-gate` — Seven engineering-foundation dimensions judged by project profile; creating or reviewing how a project is built, run, tested or checked → .claude/skills/shared/protocols/engineering-foundation-gate.md
- `harness-setup` — Local quality harness for correctness, security and performance; designing, setting up or auditing a project quality harness → .claude/skills/shared/protocols/harness-setup.md
- `measured-capacity-engineering` — Model demand, reduce measured work safely and prove capacity before scaling; planning, building, testing or reviewing hot paths, caches or capacity → .claude/skills/shared/protocols/measured-capacity-engineering.md
- `security-harness-gate` — Practical security controls with boundary proof, proportional CI checks and safe brownfield adoption; creating foundations or changing code, dependencies, data, execution or trust → .claude/skills/shared/protocols/security-harness-gate.md
- `test-architecture-execution-contract` — Testability as an architecture condition: required test types and execution modes; setting up or reviewing a test architecture → .claude/skills/shared/protocols/test-architecture-execution-contract.md
- `test-review-gate` — Every review of a change reviews its tests per layer through one owner; reviewing a change, a branch, a pull request or a commit, or the tests of one → .claude/skills/shared/protocols/test-review-gate.md

<!-- PROTOCOL-GUIDES:END -->

<!-- PROMPT-ENHANCE:STEP-TASK-CLOSING:START -->

## Prompt-Enhance Closing Anchors

**IMPORTANT MUST ATTENTION** follow declared step order for this skill; NEVER skip, reorder, or merge steps without explicit user approval; inside a workflow run, `$start-workflow` → Workflow-step mode bounds this
**IMPORTANT MUST ATTENTION** for every step/sub-skill call: set `in_progress` before execution, set `completed` after execution
**IMPORTANT MUST ATTENTION** every skipped step MUST include explicit reason; every completed step MUST include concise evidence
**IMPORTANT MUST ATTENTION** if Task tools unavailable, maintain an equivalent step-by-step plan tracker with synchronized statuses

<!-- PROMPT-ENHANCE:STEP-TASK-CLOSING:END -->

<!-- SYNC:test-review-gate:reminder -->

**IMPORTANT MUST ATTENTION** every review of a change runs `$test-review` on the whole target — static, `N/A` with the inspected paths when nothing testable changed: a per-layer coverage matrix of each changed behavior (unit, integration, E2E, performance, seed data and, for a feature that calls a model, evals; applicable only from evidence), each layer judged by its one owner's review mode, every covering test naming its intent and the break it catches, flaky patterns fixed at their cause (never a retry, skip or longer timeout), and spec ↔ tests ↔ code triangulated. An untested changed behavior is HIGH, and so is a flaky pattern in a new or changed test or in the only proof of a changed behavior.

<!-- /SYNC:test-review-gate:reminder -->

<!-- SYNC:test-architecture-execution-contract:reminder -->

**MUST ATTENTION** Each assertion-bearing test names the behavior or technical contract it protects and asserts an outcome it owns. Use the project's configured/native test format — Given/When/Then is one valid format, never a framework-wide requirement. When `specArtifacts` is valid, link configured owner/case/variant identity and `intent/contracts` evidence; when absent, name the guarded business intent or technical contract. A malformed declared profile BLOCKS without fallback. Broad test-format migration → assign an owner and next step, never rewrite cases outside scope.

**MUST ATTENTION** Discover the managed test lanes, fixture owners and full/focused commands before implementation. Missing required lanes are gaps. An explicit zero-match filter fails verification. Report what collected, what executed and what passed, failed, skipped, was blocked or passed on retry. Preserve first-failure evidence and prove repeatability where state persists. Use run-owned fixtures and observable readiness. Exercise the declared modes and environments, and report unavailable required capabilities as `ENVIRONMENT-BLOCKED`.

<!-- /SYNC:test-architecture-execution-contract:reminder -->

<!-- SYNC:engineering-foundation-gate:reminder -->

**IMPORTANT MUST ATTENTION** evidence-backed lifecycle/scale/criticality/repo/runtime profile; unknowns take lower tiers. Judge all 7 outcomes: **F1** reproducible build/run/test · **F2** exercise supported/required modes; dual modes only when warranted · **F3** applicable local/CI/production-shaped test portability · **F4** test-strength proof; no universal mutation tool · **F5** measured performance at warranted scale/risk · **F6** build/test/CI cost grows with the change: measured stage times, affected-only scope, whole-app stages named; the current layout never justifies `N/A` · **F7** stack/profile-fit mechanical checks. Evidence-backed `N/A-by-profile` is valid; prevent over-engineering. Creation blocks warranted omissions; brownfield advises without score changes, with smallest next steps. Catalog: `.claude/docs/engineering-foundation-catalog.md`; update first, re-run `inject_engineering_foundation_gate.py`.

<!-- /SYNC:engineering-foundation-gate:reminder -->


<!-- SYNC:measured-capacity-engineering:reminder -->

**MUST ATTENTION** capacity work: model demand/SLO and distinguish sessions from RPS/in-flight work; disclose load model and offered vs achieved demand; reduce measured work at a safe owner; preserve cache authorization/freshness/bounds; prove cold-state, overload recovery and justified headroom before scaling. Static review returns a verification plan, not invented throughput. Retain the hosting skill's scores, gates and authority.

<!-- /SYNC:measured-capacity-engineering:reminder -->

## Closing Reminders

**IMPORTANT MUST ATTENTION Goal:** Wire every feedforward guide and feedback sensor into the greenfield project so all later AI coding agents operate with maximum guidance and self-correct against quality gates BEFORE human review — raising first-attempt quality and catching defects at the earliest, cheapest stage.
**IMPORTANT MUST ATTENTION** Testability contract: resolve evidence-backed Unit/Integration/System/E2E and warranted Performance/Scale rows, copy-ready full/focused commands, explicit-filter zero-match failures, owner/root/data, CI/simple Windows/macOS/Linux entry, supported host/container modes and environment reach, unique run identity, isolation, and repeat proof before claiming setup, review, or test completion.

**IMPORTANT MUST ATTENTION Protocols in force (concise digest of the SYNC/shared blocks this skill carries):**

- **Harness Engineering:** feedforward + feedback loops; require profile-fit intent evidence, never line-coverage %, keep quality left.

**IMPORTANT MUST ATTENTION Main steps (in order — each BLOCKS the next):** Guards (verify `$linter-setup`) → A Stack Detection (`stack-profile.md`) → B Feedforward Guides (CLAUDE.md patterns/anti-patterns/naming/boundaries + skill-activation rules + pattern catalog) → C Computational Sensors (confirm linter/hook/CI) → D Inferential Sensors (wire `$why-review`, `$code-quality-review`, `$domain-analysis --mode=review`, `$production-readiness-review`, `$security-audit`, `$scan-codebase-health`, `$integration-test --mode=review` missing-test/spec-coverage gate to gates) → E Behaviour Harness (spec format + profile-fit test tiers + intent evidence + `test-strategy.md`) → F Inventory Report (`harness-inventory.md`) → Next Steps. NEVER skip or reorder — why: each phase consumes the prior phase's verified output.

**IMPORTANT MUST ATTENTION** Before setup phases, verify the local command and applicable wiring. Proof requires observed results. Audit mode uses existing evidence and returns owned gaps without setup.
**IMPORTANT MUST ATTENTION** NEVER auto-decide feedforward-guide or sensor content — present the draft and confirm via `ask user question tool` — why: harness conventions bind every future agent; silent choices propagate to all later sessions
**IMPORTANT MUST ATTENTION** write the committed harness inventory (`references/harness-inventory.md`) incrementally (append after each phase) — NEVER hold findings in memory — why: long context drifts and silently drops findings, and later sessions read the committed file
**IMPORTANT MUST ATTENTION** walk phases A→F as a hard barrier sequence — NEVER skip or reorder; each phase BLOCKS the next until its guard passes — why: a later phase consumes the prior phase's verified output
**IMPORTANT MUST ATTENTION** require profile-fit intent-protecting evidence for the behaviour harness — NEVER fail a build on a line-coverage % — why: lines execute without asserting intent, so coverage % is a diagnostic only, never a quality gate
**IMPORTANT MUST ATTENTION** wire `$integration-test --mode=review`'s feature-area-wide TC audit as a Phase D sensor BOTH pre-release AND on the SAME recurring cadence as `$scan-codebase-health` — never pre-release only — why: a diff-scoped-only run cannot see a §8 TC whose covering test regressed outside the current change set; only a periodic feature-area sweep catches it
**IMPORTANT MUST ATTENTION** research tool choices per detected stack — NEVER hardcode a linter/formatter/mutation tool — present top 2-3 options, enforce strictest defaults, loosen only with explicit approval — why: harnessability depends on the actual stack, not a default
**IMPORTANT MUST ATTENTION** harness inventory is a LIVING document — update it when new sensors are added later — why: a stale inventory misrepresents the active feedback loop
**IMPORTANT MUST ATTENTION** grep 3+ existing guides/sensors before authoring a new one; verify fit (same stack, gate stage, lifecycle) before copying a nearby pattern — why: closest example ≠ matching preconditions
**IMPORTANT MUST ATTENTION** cite `file:line` / config-path evidence for every detected sensor and stack fact (confidence >80% to act, <60% DO NOT recommend) — NEVER speculate a tool exists; grep the config to confirm — why: a hallucinated sensor leaves a real gap unguarded
**IMPORTANT MUST ATTENTION** bootstrap task tracking before phases — todo tracking one todo per phase, mark `in_progress`/`completed` as you go; on context loss the current task list first — why: resume work, never duplicate phases

**Anti-Rationalization:**

| Evasion                                         | Rebuttal                                                                                  |
| ----------------------------------------------- | ----------------------------------------------------------------------------------------- |
| "Linter probably set up — skip the prereq check" | Trace the local command and wiring. Record execution proof separately. |
| "I'll pick the obvious linter myself"            | NEVER auto-decide — present top 2-3 via `ask user question tool`; the user owns binding conventions. |
| "High line coverage means tests are strong"      | Coverage is a diagnostic, not a gate. Choose profile-fit intent evidence; lines run without asserting. |
| "Inventory's small, I'll hold it in memory"      | Append per phase to the inventory file — context loss silently drops findings.            |
| "CLAUDE.md exists, harness already done"         | CLAUDE.md is a feedforward guide to ENHANCE, never a signal to skip phases.               |

**IMPORTANT MUST ATTENTION** BLOCK on `$linter-setup` before any phase · NEVER auto-decide harness content (`ask user question tool`-gate) · require profile-fit intent evidence, NEVER a universal mutation tool or line-coverage % gate.

<!-- SYNC:security-harness-gate:reminder -->

**Security harness:** protect authority and secrets; prove controls at their boundary; keep checks proportionate (`SH-1`–`SH-8`). Reuse project tools and warranted local/CI/full checks. A baseline never silently accepts live secrets or exploitable risk; configured/skipped/unverified is not PASS. Read `.claude/docs/security-harness-catalog.md` for selection, cadence and exact expiring exceptions. Coding-agent containment applies without an AI product; AE/AF owns model-feature depth.

<!-- /SYNC:security-harness-gate:reminder -->
