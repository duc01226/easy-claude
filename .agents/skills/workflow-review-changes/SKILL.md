---
name: workflow-review-changes
description: '[Workflow] Use when reviewing a pull request or changes that are complex, risky or cross-module and need specialist reviewers: reviews, applies validated fixes, re-reviews. Defaults to --fix-loop; --review-only reports. Simple PR: changes-review.'
---

> Codex compatibility note:
> - Invoke `$skill-name`: load the registered `.agents/skills/<name>/SKILL.md` and execute it with Codex tools; no separate `Skill` tool or Claude mode switch is needed. When a workflow step or another skill names a skill, read that file in full yourself (every line, with no line limit; in parts only when output is cut off): a skill whose implicit invocation is off is never loaded for you. Author `.claude/**`; mirrors are generated.
> - Track steps before execution and keep progress/evidence current. Explicit skill requests execute their protocol. Use the native question tool for required questions.
> - Map foreign tool names to available host capabilities. A name mismatch needs no approval; an actually unavailable required capability stops with its step/evidence and a user question before adaptation.
> - Subagent authorization: when a skill is user-invoked or AI-detected and its protocol requires subagents, that skill activation authorizes use of the required `spawn_agent` subagent(s) for that task.
> - Preserve protocol order unless the user approves a deviation. Workflows use `$start-workflow`: gates stay fixed; other steps may flex with logged reasons and evidence.
**Enforced proposal validation.** Require separate whole-branch code and test, security and performance judgments, even for documentation. Pass the same repair batch through every child and corrective push. Return evidence to the trusted producer described in `.claude/docs/configuration/pr-validation.md`.

<!-- WORKFLOW-CALLS:START -->
## Workflow Calls and Todo Bootstrap

Read [the registry](../../../.claude/workflows.json) → `workflows.workflow-review-changes` together with this skill. Call [`$start-workflow workflow-review-changes`](../start-workflow/SKILL.md) to resolve the selected mode, pre-actions and fingerprint.

**Todo FIRST:** before triage, analysis or step execution, create one todo per phase of the selected mode, in order, listing every occurrence of that phase as a line, including conditional/optional ones (a mode that declares no phases gets one todo per occurrence); preserve occurrence IDs, roles and barrier groups. Use native todo tools or an equivalent persistent ledger. Then mark the first todo `in_progress`; close each step line with its run or skip evidence, and complete a phase todo only when every line is closed and its applicable exit gates hold.
Mode selection and registry loading prepare tracking; any 'first action' below means the first substantive action after this bootstrap.

**Call each step skill:** start its linked SKILL.md through the active host's skill call with the registry args. When the host refuses that call (a user-only skill) or has no skill call, read the SKILL.md in full yourself (every line, with no line limit; in parts only when output is cut off) and follow it with the same args; that is the same execution, not a bypass. Naming a skill alone is not execution. After a context compaction, re-read the SKILL.md of the step in progress before continuing: compaction can drop or truncate a loaded skill. Required gates and core/optional flex follow the linked start-workflow Step Execution Protocol; keep this skill's quality gates, loops and evidence requirements.

**Conditions:** load each occurrence's registry `applicability.when` and `skipReason` verbatim, and record its run/skip evidence through the linked start-workflow protocol. Do not silently omit a todo or turn a conditional skill into an unconditional call; close, in one batch at triage, the todos whose condition is already false there. Declared parallel groups retain their all-return barrier.

Explicit step-skill calls by mode (registry order; roles and conditions remain owned by the registry):

- Mode `review-only`: [`$changes-review --defer=specialists,tests,entities,harness-opportunities --review-only`](../changes-review/SKILL.md) (gate) → [`$harness-opportunities`](../harness-opportunities/SKILL.md) (gate) → [`$architecture --mode=review --review-only`](../architecture/SKILL.md) (optional; conditional) → [`$domain-analysis --mode=review --review-only`](../domain-analysis/SKILL.md) (optional; conditional) → [`$performance-review --review-only`](../performance-review/SKILL.md) (optional; conditional) → [`$db-migrate --mode=review`](../db-migrate/SKILL.md) (optional; conditional) → [`$logging-monitoring --mode=review`](../logging-monitoring/SKILL.md) (optional; conditional) → [`$test-review --prove-tests --review-only`](../test-review/SKILL.md) (gate) → [`$security-audit --review-only`](../security-audit/SKILL.md) (optional; conditional) → [`$production-readiness-review --review-only`](../production-readiness-review/SKILL.md) (optional; conditional) → [`$ui-design --mode=review --review-only`](../ui-design/SKILL.md) (optional; conditional) → [`$ai-engineering-review --review-only`](../ai-engineering-review/SKILL.md) (optional; conditional) → [`$experience-review --review-only --tests=defer`](../experience-review/SKILL.md) (optional; conditional) → [`$why-review --validate-findings`](../why-review/SKILL.md) (optional; conditional) → [`$workflow-end`](../workflow-end/SKILL.md) (optional; conditional) → [`$watzup`](../watzup/SKILL.md) (optional; conditional)
  Phase todos: Review (14; exit review-converged, tests-pass) → Close (2; exit run-closed)
<!-- workflow-mode:review-only fingerprint:810446f2f2b02cbdeb0a5dcd062ae8924539205ec3687a1aa9a49dc95b67b932 -->
- Mode `fix-loop`: [`$changes-review --defer=specialists,tests,entities,harness-opportunities --fix-loop --loop-owner=caller`](../changes-review/SKILL.md) (gate) → [`$harness-opportunities`](../harness-opportunities/SKILL.md) (gate) → [`$code-simplifier --report-only`](../code-simplifier/SKILL.md) (optional; conditional) → [`$architecture --mode=review --fix-loop --loop-owner=caller`](../architecture/SKILL.md) (optional; conditional) → [`$domain-analysis --mode=review --fix-loop --loop-owner=caller`](../domain-analysis/SKILL.md) (optional; conditional) → [`$performance-review --fix-loop --loop-owner=caller`](../performance-review/SKILL.md) (optional; conditional) → [`$db-migrate --mode=review --fix-loop --loop-owner=caller`](../db-migrate/SKILL.md) (optional; conditional) → [`$logging-monitoring --mode=review --fix-loop --loop-owner=caller`](../logging-monitoring/SKILL.md) (optional; conditional) → [`$test-review --fix-loop --loop-owner=caller`](../test-review/SKILL.md) (gate) → [`$security-audit --fix-loop --loop-owner=caller`](../security-audit/SKILL.md) (optional; conditional) → [`$production-readiness-review --fix-loop --loop-owner=caller`](../production-readiness-review/SKILL.md) (optional; conditional) → [`$ui-design --mode=review --fix-loop --loop-owner=caller`](../ui-design/SKILL.md) (optional; conditional) → [`$ai-engineering-review --fix-loop --loop-owner=caller`](../ai-engineering-review/SKILL.md) (optional; conditional) → [`$experience-review --fix-loop --loop-owner=caller --tests=defer`](../experience-review/SKILL.md) (optional; conditional) → [`$why-review --validate-findings`](../why-review/SKILL.md) (optional; conditional) → [`$investigate --mode=debug`](../investigate/SKILL.md) (optional; conditional) → [`$fix --target=review`](../fix/SKILL.md) (optional; conditional) → [`$fix --mode=prevent`](../fix/SKILL.md) (optional; conditional) → [`$scan --target=domain-entities`](../scan/SKILL.md) (optional; conditional) → [`$docs-manager --mode=update`](../docs-manager/SKILL.md) (core) → [`$integration-test --mode=verify`](../integration-test/SKILL.md) (optional; conditional) → [`$workflow-end`](../workflow-end/SKILL.md) (optional; conditional) → [`$watzup`](../watzup/SKILL.md) (optional; conditional)
  Phase todos: Review (20; exit review-converged, root-cause-traced, recurrence-guarded) → Verify (1; exit tests-pass) → Close (2; exit run-closed)
<!-- workflow-mode:fix-loop fingerprint:98dab73cf9e16eaca5d5c3cafd7551e924ffbeddf0f0abb85d41f9f4527d3112 -->

Regenerate this block with `node .claude/scripts/lib/workflow-skill-contract.cjs --write` after registry edits; [`$sync-codex`](../sync-codex/SKILL.md) refreshes it before mirroring.
<!-- WORKFLOW-CALLS:END -->

> **Work tracking:** Keep the project's tracked work current in the same change, as its root instructions (`CLAUDE.md` or `AGENTS.md`) say. When the project uses the portable tracker (`taskTracking.mode` is `observe` or `linked`), read [the linked work integration guide](../task-track/references/integration-guide.md) at capture, start, saved-work, verification, handoff and close-out checkpoints. Use the actual linked producer and exact items; retain the primary outcome and record optional upkeep once through the common owner. Continue untracked when no link exists; acceptance remains explicit.

## Quick Summary

**Goal:** Review the requested changes, fix validated findings and re-review until the shared quality bar clears.

**Summary:** This workflow defaults to `--fix-loop`. Triage all files → run changes-review, including its whole-target rationale pass, and applicable specialists once → validate findings, repair and update docs → rerun changes-review and test-review on the settled target and validate findings as needed → verify required tests once. One coordinator owns repairs and the round budget.

**Workflow:** Activate `$start-workflow workflow-review-changes`; resolve the registry and selected occurrences, create their todo tasks, and execute the dependencies below.

**Key Rules:** Default maximum ten rounds; stop earlier when current evidence clears the bar. LOW-only at the cap is acceptable with disclosure; MEDIUM/HIGH/CRITICAL, unresolved required evidence or failed required checks need an explicit extension decision before any round beyond the tenth. Review-only is available through `--review-only` or `--report-only`; both select mode `review-only`. Keep one fixing owner and preserve all applicable checks.

**Workflow budget:** The coordinator enforces the shared `review-policy` ten-round default through its eligibility helper; a round beyond it needs the user's explicit, bounded extension. All child lenses, repair re-reviews and resumed or nested invocations share the coordinator's spent budget; they never start a separate loop or reset it.

## Contents

- [Workflow Calls and Todo Bootstrap](#workflow-calls-and-todo-bootstrap)
- [Quick Summary](#quick-summary)
- [Scope, triage and tasks](#scope-triage-and-tasks)
- [Reviews and ownership](#reviews-and-ownership)
- [Fix and fresh review](#fix-and-fresh-review)
- [Final quality gates](#final-quality-gates)
- [Closing Reminders](#closing-reminders)

## Scope, triage and tasks

Run INLINE in the main session, including when nested in another workflow. Preserve the requested target and include fixes in subsequent rounds. Current branch/PR scope is the pinned merge-base contribution plus local work. A PR caller passing `--target=branch --staged` selects the [staged branch snapshot](references/fix-loop.md) for all children; historical assessment remains review-only unless a current fix target is agreed.

Before review, read the run's deviation log (`tmp/workflow-runs/<runId>/skips.md`) when present and include its justified deviations in the evidence.

Inventory every file, intent, risks, required rules, dependencies and mechanical outputs. Write a short review plan and coverage record under `tmp/reports/` before reviewing. Choose inline work or authorized specialists and how to group connected changes from risk, context headroom and cost. There are no fixed file/line/byte caps. After compaction, resume from persisted tasks and evidence.

Always create the phase todos, one row per occurrence, before running a skill, including conditional ones. Each round also has explicit validation, fix, fresh re-review and final-check tasks. Mark inapplicable specialist tasks with evidence; never discard their duties silently.

**IMPORTANT MANDATORY Steps:** $changes-review --defer=specialists,tests,entities,harness-opportunities --fix-loop --loop-owner=caller -> $harness-opportunities -> $code-simplifier --report-only -> $architecture --mode=review --fix-loop --loop-owner=caller -> $domain-analysis --mode=review --fix-loop --loop-owner=caller -> $performance-review --fix-loop --loop-owner=caller -> $db-migrate --mode=review --fix-loop --loop-owner=caller -> $logging-monitoring --mode=review --fix-loop --loop-owner=caller -> $test-review --fix-loop --loop-owner=caller -> $security-audit --fix-loop --loop-owner=caller -> $production-readiness-review --fix-loop --loop-owner=caller -> $ui-design --mode=review --fix-loop --loop-owner=caller -> $ai-engineering-review --fix-loop --loop-owner=caller -> $experience-review --fix-loop --loop-owner=caller --tests=defer -> $why-review --validate-findings -> $investigate --mode=debug -> $fix --target=review -> $fix --mode=prevent -> $scan --target=domain-entities -> $docs-manager --mode=update -> $integration-test --mode=verify -> $workflow-end -> $watzup

## Reviews and ownership

Execute registry calls through the active host. `changes-review` covers the complete target and invokes whole-target `why-review` once per pass in both modes. Applicable specialists add domain depth on their first invocation. Children passed `--fix-loop --loop-owner=caller` return read-only findings and coverage without a separate terminal validation call. The main session owns repairs and validates the merged findings for each pass that needs it.

The registry's `review-and-prevention` barrier starts initial correctness review and [harness opportunities](../harness-opportunities/SKILL.md) together on the pinned target in either mode. Pass triage evidence and any related documented follow-up to the assessor. A short, evidenced `no candidate` result completes the required assessment when the target warrants no deeper audit. In fix-loop mode, dispatch the applicable [`code-simplifier --report-only`](../code-simplifier/SKILL.md#report-only-mode---report-only) occurrence in the same batch. Give it the exact target and review scope with read-only authority and apply its report-only mode even when the host executes it inline. It can propose behavior-preserving changes from the pinned diff without waiting for other reviewers. When it does not apply, record the registry skip: "No source eligible for simplification changed in the pinned target."

Wait for every applicable batch member before moving on. Record the `Harness opportunities:` result with the merged review, including an evidenced no-candidate result when applicable. Use the assessor’s own candidate validation verdict when carrying forward advisory guard proposals. Combine simplification proposals with the remaining review findings for validation. Only the coordinator applies validated edits and re-reviews the settled target.

Other independent read-only reviews may run together: the applicable specialists and experience review. Choose the grouping from risk, dependencies and context headroom. Wait for every report before fixing. Choose specialists from the actual risks, preserve domain gates and reconcile cross-file interactions and coverage. Applicable spec compliance runs before code-quality judgment. Do not force subagents for tiny work; use the appropriate specialist when expertise or independent judgment is needed.

**High-risk change → a fresh-context reviewer.** When the change is high-risk (a one-way door, a public contract, data or schema, security, or a cross-module change), at least one reviewer in each pass is a fresh-context agent given only the diff, the governing spec and rules, and file paths, never the author's reasoning or summary, so its verdict does not inherit the author's framing. When the project configures verify commands, the verify receipt (`node .claude/hooks/lib/verify-receipt.cjs check`) is the author-independent test proof the reviewers read.

**Tests gate (`tests-review`).** Every pass runs `$test-review` on the whole target as a gate, in both modes: it owns test-layer routing (`SYNC:test-review-gate`) — the coverage matrix of each changed behavior, unit tests judged in place, and integration, E2E, performance and seed-data tests through their owners' review modes — plus the spec ↔ tests ↔ code sync. `changes-review` defers its test duty here with `--defer=tests`; the merged report carries the `Test review:` and `Spec sync:` lines a pull request records. A documentation-only target still runs it and records `N/A — no testable change`.

Read [references/caller-mode.md](references/caller-mode.md) when delegating duties or using `--tests=defer`; it defines child ownership and review-only precedence.

For entity/VO/aggregate or write/load/event-path changes, including indirect handler/import/job changes, `domain-entities-design-review` owns [the conditional quality task](../changes-review/SKILL.md#domain-entity-quality-conditional-task). Pass scope, project/paradigm fit, rules and affected callers/tests; merge evidence once. Otherwise record the registry skip: "No domain entity, value-object, aggregate or affected write/load/event path changes; record the inspected paths."

For migration changes, `migration-review` owns the [conditional migration assessment](../changes-review/SKILL.md#review-concerns) on the pinned target. Named migration paths can establish applicability even when the scanner reports clean. If execution is deferred, carry the required [local runner proof](../db-migrate/references/local-runner-proof.md) cases to the named final verifier. Missing required proof at final verification holds the gate open. When the surface is absent, record the registry skip: "No migration surface in the target; record the scanner status and the project-owned migration paths inspected."

**AI surface?** In either mode the registered [`ai-engineering-review`](../ai-engineering-review/SKILL.md) occurrence owns the call when AI code, AI feature documentation or an AI feature changes. Use the [diff assessment in changes-review](../changes-review/SKILL.md#review-concerns) and pass the pinned target and evidence. Merge findings once.

When the surface is absent, record the registry skip: "No AI-feature surface in the target after inspecting the diff, including documentation; record the inspected paths and scanner status when used."

## Fix and fresh review

Consolidate reports and validate findings through `$why-review --validate-findings` before edits. In fix-loop mode, run the applicable investigate and fix occurrences at most once for the initial findings. When that repair fixed a behavior defect (wrong behavior, crash, data error, security or performance fault), run `prevent-recurrence` (`$fix --mode=prevent`) once after it for the defect classes it fixed: its record satisfies the conditional `recurrence-guarded` gate, and its guard is part of the next review. A style, naming, documentation or coverage-only finding never triggers it; record the skip reason, and the fix step leaves the one-line `not-applicable` prevention record so the commit reminder stays quiet (`../fix/references/mode-prevent.md`). Run the conditional domain refresh and docs-manager once after that repair batch, or after the initial review when no repair is needed. Include their edits in the next review. Read-only mode returns the validated results without source edits.

**Repeat the whole-target review and test gate after repairs.** Any fix, simplification, spec/doc/test repair or validated blocking finding the fix step rejects needs this fresh re-review; a narrower spot check never replaces it. Re-invoke `initial-changes-review` as `rerun N` on the whole settled target. It includes the sole whole-target rationale call. Re-invoke `tests-review` as `rerun N` on that same target to refresh test coverage and spec sync. Repeat terminal findings validation only when the new report needs it. Refresh the harness assessment in the review barrier when repairs affect its intent, invariant, evidence or check coverage. Otherwise record why the previous conclusions apply to this target. All other occurrences run at most once per workflow invocation. The coordinator applies any later validated repairs directly at their evidenced owner and updates affected specs, tests and docs in that repair. A new defect with no traced owner stays blocked until the cause is established. Each full current-target pass counts toward the shared round budget. Preserve completed-round evidence on reruns and recovery.

Only the authorized coordinator can draft a candidate. Require owner approval and the proof named by the harness skill before activation. Reconcile any overlapping `prevent-recurrence` record by invariant. Keep the existing recurrence gate tied to defects repaired by the workflow. Drafts and deferred candidates never change the review verdict or the checks in force.

Carry specialist reports forward for unchanged coverage. During the fresh changes review, recheck affected conclusions against the new diff and any current targeted proof. A specialist that first becomes applicable may run once at its registered occurrence. A previously run specialist stays closed. If an affected required conclusion cannot be verified from current evidence, keep the gate blocked and name the proof needed. Record any such handoff before acceptance.

At ten rounds, stop cleanly when required checks pass and only LOWs remain; list them as deferred. Remaining MEDIUM/HIGH/CRITICAL, unresolved required evidence or failed checks require the host question tool: show the issues and ask whether to extend by a stated bounded number of rounds or stop with the unresolved report. Wait for an explicit answer before further fixes or review rounds; silence never extends the budget. Record approval and the extra-round limit, preserve spent rounds and inherited findings/scope, and ask again when that extension is exhausted. If the executable record is exhausted, use a linked bounded run only after approval. A child returns this decision to the main session.

Read [references/fix-loop.md](references/fix-loop.md) for final evidence and receipt handling. `--fix-loop` is the default, not an extra wrapper around another loop.

## Final quality gates

Run the conditional UI source lens for actual web or native UI changes, including accessibility semantics, keyboard/focus, navigation or state feedback with no visual delta. When the UI lens is skipped, record the registry reason: “After inspecting the diff and affected callers, no actual UI surface changes; record NOT-APPLICABLE with the inspected paths.” Read `.claude/skills/shared/protocols/accessible-navigation.md` for the accessible-navigation checks. Pass the pinned affected journeys and any test deferral to the UI reviewer. Carry required runtime semantic evidence to the final verifier alongside the existing E2E, screenshot and log evidence.

Preserve intent, evidence-based severity, full-flow correctness, findings validation and spec/test/code consistency: resolve the configured canonical owner, profile-declared canonical scenario/case identity and executing test assertion/result. Inspect applicable E2E/browser/user-flow concerns under `.claude/skills/shared/e2e-quality-protocol.md`. Experience review runs only on applicable observable surfaces. UI applicability follows actual rendered effects and callers, including templates, assets and configuration, even without changed E2E files. The UI source lens belongs to `$ui-design --mode=review`; the final verifier reuses one real E2E exercise and `$experience-review` of its opened screenshots/logs. Unavailable UI proof permits an explicit UNVERIFIED handoff under the shared acceptance contract; known failures and stricter parent/project gates stay blocking.

`--tests={prove|defer}`: `--tests=prove` is default for standalone review. In fix-loop mode the test review is static, and the verify phase runs the applicable test proof once on the settled target. A required failure blocks closure and goes to the caller with its evidence. In review-only mode the test review may prove the unchanged target in its one pass by passing `--prove-tests` to its integration owner. Deferred child calls run without `--prove-tests` and hand execution to the named later verifier. `--tests=defer` keeps this review static and assigns execution to the parent's later verification step; propagate it to child reviews. Tests, parity and required artifacts are binary checks and cannot be waived by LOW deferral. Changes from verification or doc sync require fresh review before acceptance.

With `--tests=defer`, the experience-review occurrence plans the matrix/capability and inspects any current existing evidence without launching the app or runner; assign missing exercise and image inspection to the named parent `*-e2e` final verifier for UI and `*-observable-review` for other observable surfaces. A static review result never declares the UI verified.

Include any required E2E or other test proof deferred by changes-review in the same verification handoff. Use the applicable configured runner for each required tier and cite current evidence. Missing proof keeps the gate open.

Refresh domain docs only when affected domain/data contracts justify it. Verify proof freshness after the last edit, then perform terminal workflow close only at the top level. Nested runs return control to their caller.

<!-- PROTOCOL-GUIDES:START -->

> **Protocol guides** — Apply each protocol only when its read-when condition holds. If a protocol's text is not in your context, read its file below before you act on it.

- `core-engineering-principles` — Core quality gate: easy to change, easy to scale, easy to maintain, and how to choose between options, judged by future change cost; planning, implementing or reviewing any change, or choosing between options, technical or business → .claude/skills/shared/protocols/core-engineering-principles.md
- `end-to-start-debugger-trace` — Walk backward from the observed end state through every feeder path before fixing; investigating non-trivial bugs or failed verification, changing code behavior, or tracing unclear code flow → .claude/skills/shared/protocols/end-to-start-debugger-trace.md
- `goal-contract-satisfaction-loop` — Save the goal in a file and loop until every saved criterion passes; executing work against a user goal → .claude/skills/shared/protocols/goal-contract-satisfaction-loop.md
- `incremental-persistence` — Persist results per file or section while the work proceeds; a sub-agent or heavy step processes more than three files → .claude/skills/shared/protocols/incremental-persistence.md
- `measured-capacity-engineering` — Model demand, reduce measured work safely and prove capacity before scaling; planning, building, testing or reviewing hot paths, caches or capacity → .claude/skills/shared/protocols/measured-capacity-engineering.md
- `parallel-phase-advancement` — Run a declared parallel batch together and advance only after every member returns; a workflow declares parallel steps → .claude/skills/shared/protocols/parallel-phase-advancement.md
- `review-decision-autonomy` — Choose supported review decisions and ask before extending the round budget; running any review or audit skill or mode → .claude/skills/shared/protocols/review-decision-autonomy.md
- `review-policy` — Review-only or a ten-round fix loop with explicit extension and fresh post-fix evidence; deciding round eligibility, blocking findings or review state → .claude/skills/shared/protocols/review-policy.md
- `review-principle-awareness` — Classify the change context first, then apply the current principles that fit it; starting any review → .claude/skills/shared/protocols/review-principle-awareness.md
- `review-protocol-injection` — Verbatim template and protocol blocks for every fresh sub-agent review prompt; spawning a fresh sub-agent to review → .claude/skills/shared/protocols/review-protocol-injection.md
- `security-harness-gate` — Practical security controls with boundary proof, proportional CI checks and safe brownfield adoption; creating foundations or changing code, dependencies, data, execution or trust → .claude/skills/shared/protocols/security-harness-gate.md
- `session-goal-ledger` — Keep the original goal and every user prompt of the session; running a long or multi-prompt session → .claude/skills/shared/protocols/session-goal-ledger.md
- `severity-rubric` — One consequence-based Critical, High, Medium, Low scale for every finding and gate; classifying a finding or deciding whether a review round passes → .claude/skills/shared/protocols/severity-rubric.md
- `subagent-return-contract` — Sub-agents return a structured envelope and a report path, never an inline report; spawning a sub-agent → .claude/skills/shared/protocols/subagent-return-contract.md
- `task-tracking-external-report` — Task breakdown before the work and report files written incrementally; starting any multi-step skill, plan or review → .claude/skills/shared/protocols/task-tracking-external-report.md
- `test-review-gate` — Every review of a change reviews its tests per layer through one owner; reviewing a change, a branch, a pull request or a commit, or the tests of one → .claude/skills/shared/protocols/test-review-gate.md
- `trade-off-interrogation-gate` — Three trade-off questions before any verdict, score or recommendation; rendering a verdict or recommending an option → .claude/skills/shared/protocols/trade-off-interrogation-gate.md
- `verify-last-order` — Build all phases and write tests, review statically, then verify once with a mutation check; planning or running any code-changing task → .claude/skills/shared/protocols/verify-last-order.md
- `whole-diff-correctness` — Read a behavior-changing diff once as one change and hunt cross-file defects through real situations; reviewing a behavior-changing diff → .claude/skills/shared/protocols/whole-diff-correctness.md
- `workflow-registry-binding` — Read the workflow registry entry and the workflow skill together, since they must agree; executing or editing a workflow → .claude/skills/shared/protocols/workflow-registry-binding.md

- `experience-acceptance-contract` — Review and evidence contract for a user-facing or observable surface; a change creates or changes a user-facing or observable surface → .claude/skills/shared/protocols/experience-acceptance-contract.md

<!-- PROTOCOL-GUIDES:END -->

<!-- SYNC:test-review-gate:reminder -->

**IMPORTANT MUST ATTENTION** every review of a change runs `$test-review` on the whole target — static, `N/A` with the inspected paths when nothing testable changed: a per-layer coverage matrix of each changed behavior (unit, integration, E2E, performance, seed data and, for a feature that calls a model, evals; applicable only from evidence), each layer judged by its one owner's review mode, every covering test naming its intent and the break it catches, flaky patterns fixed at their cause (never a retry, skip or longer timeout), and spec ↔ tests ↔ code triangulated. An untested changed behavior is HIGH, and so is a flaky pattern in a new or changed test or in the only proof of a changed behavior.

<!-- /SYNC:test-review-gate:reminder -->

<!-- SYNC:whole-diff-correctness:reminder -->

**MUST ATTENTION** Trace the complete changed behavior, including success/error paths and cross-file interactions. Adapt grouping to context, preserve complete coverage and evidence, and verify the settled post-fix target before PASS.

<!-- /SYNC:whole-diff-correctness:reminder -->

<!-- SYNC:task-tracking-external-report:reminder -->

- **MANDATORY** Bootstrap task tracking before target work; transition one task at a time.
- **MANDATORY** Persist plan/review findings to `tmp/reports/` incrementally and synthesize from disk.

<!-- /SYNC:task-tracking-external-report:reminder -->

<!-- SYNC:end-to-start-debugger-trace:reminder -->

**IMPORTANT MUST ATTENTION** for non-trivial bugs, failed verification, regression fixes, behavior-changing code or unclear code flow, trace backward from the observed output through every feeder path before fixing. Establish hypotheses, the authoritative invariant owner and forward proof; retain validation at untrusted boundaries. Ordinary artifact review or graph lookup alone does not trigger a debugging workflow.

<!-- /SYNC:end-to-start-debugger-trace:reminder -->

<!-- SYNC:goal-contract-satisfaction-loop:reminder -->

- **MANDATORY** Resolve the active Goal Contract BEFORE work (active plan `goal.md` → `<plans root>/goals/{YYMMDD-HHmm}-{slug}/goal.md`, plans root default `plans` and overridable via a `docsRoots.plans.path` entry in `docs/project-config.json` → create from current request) and read saved success criteria before editing.
- **MANDATORY** Append iteration evidence after execution; emit a Goal Satisfaction matrix (PASS/FAIL/BLOCKED) before reporting PASS; loop on validated FAIL; escalate repeated no-progress or blockers. NEVER store secrets in goal files.

<!-- /SYNC:goal-contract-satisfaction-loop:reminder -->

<!-- SYNC:trade-off-interrogation-gate:reminder -->

**Review/audit invocations:** follow `SYNC:review-decision-autonomy` for every decision prompt; choose supported recommendations without asking, preserve round-extension approval and actual authority.

- **MANDATORY MUST ATTENTION ALWAYS ASK THE 3 TRADE-OFF QUESTIONS** — on the thing under review AND on every recommendation you make: (1) **what does it SACRIFICE?** name the dimensions checked (change cost · complexity · perf · coupling · reversibility · migration · ops load · blast radius · security · testability · delivery time · UX) — "none"/"pure win" is an unfinished analysis; (2) **is it worth it?** gain (with a metric) vs cost, WHO pays, WHEN → emit **WORTH IT / NOT WORTH IT / UNCLEAR**; NOT WORTH IT → withdraw or replace it; (3) **is it MATERIAL enough to confirm with the user?** irreversible/one-way door · cost shifted onto another team/ops/maintainer/user · one quality attribute traded for another · a tier/service/event/library boundary crossed · auth/money/data-integrity/breaking-change/High-or-Medium-risk path · verdict UNCLEAR → **STOP and confirm via `ask user question tool` BEFORE the verdict**.
- **MANDATORY** A MATERIAL trade-off with no user confirmation can NEVER be PASS; never bury one as a Low-severity note, never decide it silently, and never let delivery or convergence pressure authorize a one-way door — an un-walked-back one-way door is the user's call, not the reviewer's.
- **MANDATORY — a context that cannot ask escalates BY HANDOFF, never by silence.** `ask user question tool` reaches only the main interactive agent, so a sub-agent or a terminal/verdict-only mode cannot ask. There the duty is REDIRECTED, not waived: still name the trade-off, still decide materiality, record `confirmed? = NO — cannot ask from this context`, and **state the unconfirmed MATERIAL trade-off in your RETURNED verdict so the CALLER escalates it** (a note only in an on-disk report is not a handoff); never emit an unqualified PASS. If you CAN ask, you MUST ask.

<!-- /SYNC:trade-off-interrogation-gate:reminder -->

<!-- SYNC:severity-rubric:reminder -->

- **MANDATORY** Classify every finding Critical/High/Medium/Low by consequence using the affected asset, shipped impact, exposure, reversibility, evidence location, and confidence; Critical/High/MEDIUM remain actionable under the round bar, while LOW is recorded/deferred from round 2 onward.
- **MANDATORY** A finding names a reachable trigger path (caller, input, state or event that reaches the defect) and a consequence; an unreachable concern is an observation, and unsettled reachability is `NOT VERIFIABLE` only when the concern would be MEDIUM or higher (an observation otherwise) — never a speculative LOW.
- **MANDATORY** Keep binary gates separate from severity: a failed test, security must-fix, required artifact, or parity check blocks at every round and is never relabeled LOW.
- **MANDATORY** Score-based skills (sre 0-2, perf two-axis) map onto the same four tiers — no parallel severity vocabulary.

<!-- /SYNC:severity-rubric:reminder -->

<!-- SYNC:review-principle-awareness:reminder -->

**IMPORTANT MUST ATTENTION** Every review first checks the change context and routes only applicable principles to their detailed protocols: scale-ready foundation, test intent in the project's native format (GWT is one option), AI-agent-as-user access, and UI/component design when relevant. Record evidence-backed apply/adapt/defer/N/A/block/unverified status with owner and next step; do not invent unrelated findings or expand scope.

<!-- /SYNC:review-principle-awareness:reminder -->

<!-- SYNC:session-goal-ledger:reminder -->

- **MANDATORY** Session goal ledger per the `Task Planning Rules`: pin `Original goal:`, keep `User prompts this session: P1…Pn`, and map the result to every prompt before claiming done; full text: `.claude/skills/shared/protocols/session-goal-ledger.md`.

<!-- /SYNC:session-goal-ledger:reminder -->

<!-- SYNC:measured-capacity-engineering:reminder -->

**MUST ATTENTION** capacity work: model demand/SLO and distinguish sessions from RPS/in-flight work; disclose load model and offered vs achieved demand; reduce measured work at a safe owner; preserve cache authorization/freshness/bounds; prove cold-state, overload recovery and justified headroom before scaling. Static review returns a verification plan, not invented throughput. Retain the hosting skill's scores, gates and authority.

<!-- /SYNC:measured-capacity-engineering:reminder -->

<!-- SYNC:review-decision-autonomy:reminder -->

**MUST ATTENTION** Decide supported review choices and recommendations, record the rationale, and finish without routine user questions. Keep round-limit extension, indispensable facts and actual action authority; preserve source coverage, validation, tests, read-only boundaries and budgets. Review decisions do not accept open risks or make a failed gate pass.

<!-- /SYNC:review-decision-autonomy:reminder -->

<!-- SYNC:core-engineering-principles:reminder -->

**MUST ATTENTION** Core Engineering Principles — every plan, implementation and review must be **Easy to change** (purpose: one place per change — reuse first, one owner per rule, interface/DI at volatile boundaries, adapter/wrapper for libraries, factory/strategy for real variants, no speculative abstraction) · **Easy to scale** (extend by addition, bounded growth, explicit boundaries, sized to the project's real profile) · **Easy to maintain** (intent-named tests that fail when the rule breaks across happy/error/edge paths; harness green locally and in CI). **Choosing between options** (brainstorms, business or spec choices and any choice you put to the user included; a project or more specific rule that sets them still decides): drop any that fails a must-have, then favor long-term gain, coverage of every real domain case, flexible configuration with safe defaults, fit with the current project plus a safe fallback, old and new versions side by side, and rollback at each step; no speculative machinery. Before done: next change → how many edit sites? 10× → what breaks? which test goes red? Full gate: `.claude/skills/shared/protocols/core-engineering-principles.md`.

<!-- /SYNC:core-engineering-principles:reminder -->

<!-- SYNC:verify-last-order:reminder -->

**IMPORTANT MUST ATTENTION** code-changing work runs tests ONCE, last: build all phases + write tests → static review fix-loop → verify once with mutation check → fix and re-run to green → re-review only if step 4 edited anything. No per-phase or in-review test runs.

<!-- /SYNC:verify-last-order:reminder -->

<!-- SYNC:review-policy:reminder -->

**MUST ATTENTION** Triage all targets, plan and create review/validation/fix/fresh re-review tasks first. Review-only reports without edits; fix-loop freshly reviews every repair under one fixing owner. Default cap ten rounds: disclose deferred LOWs, ask and wait before a bounded extension for MEDIUM+ or failed required checks. Preserve scope, coverage and actual operation authority.

<!-- /SYNC:review-policy:reminder -->

## Closing Reminders

**Goal:** Converge validated fixes on the complete current target.

**Main steps:** triage/plan/todo tasks → applicable reviews (domain entity quality when entities change; one specialist batch, simplifier lens included) → validate once → fix → domain/docs refresh → fresh whole-target and specialist re-review → final checks → close.

Default fix-loop includes all review children under one fixing coordinator. Maximum ten rounds by default, the shared review-policy ceiling; disclose LOWs, ask and wait before any additional round for MEDIUM+, unresolved required evidence or failed checks. Every extension is explicitly bounded. Preserve coverage and applicable gates; no stale verdict or hidden scope reduction.

<!-- SYNC:security-harness-gate:reminder -->

**Security harness:** protect authority and secrets; prove controls at their boundary; keep checks proportionate (`SH-1`–`SH-8`). Reuse project tools and warranted local/CI/full checks. A baseline never silently accepts live secrets or exploitable risk; configured/skipped/unverified is not PASS. Read `.claude/docs/security-harness-catalog.md` for selection, cadence and exact expiring exceptions. Coding-agent containment applies without an AI product; AE/AF owns model-feature depth.

<!-- /SYNC:security-harness-gate:reminder -->

<!-- SYNC:experience-acceptance-contract:reminder -->

**MUST ATTENTION** UI changes require source design/UX review, real changed-journey E2E and opened final-candidate screenshots/logs, even when no E2E file changed. Plan the matrix; defer runtime to the named final verifier; reuse its exercise. Unavailable proof permits a clearly marked UNVERIFIED handoff with reason and next owner, never PASS or N/A; actual failures and stricter project gates remain blocking. Classify surfaces, poll readiness, use native waits, capture/read logs and evidence, preserve expectations and keep OBSERVED/JUDGED/HUMAN-ACCEPTED distinct. Structural `ui-evidence` completeness is not design or human approval. Runtime ERRORs are defects; warnings advisory. Never silence logs, invent measurements, upload media without consent or auto-promote baselines; ordinary tests stay model-free.

<!-- /SYNC:experience-acceptance-contract:reminder -->
