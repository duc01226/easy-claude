---
name: changes-review
description: '[Code Quality] Use when a workflow step or the user asks for a focused code-change review: staged, unstaged, branch diff or simple pull request. --fix-loop fixes and re-reviews. Complex pull request: workflow-review-changes; rationale: why-review.'
---

> Codex compatibility note:
> - Invoke `$skill-name`: load the registered `.agents/skills/<name>/SKILL.md` and execute it with Codex tools; no separate `Skill` tool or Claude mode switch is needed. When a workflow step or another skill names a skill, read that file in full yourself (every line, with no line limit; in parts only when output is cut off): a skill whose implicit invocation is off is never loaded for you. Author `.claude/**`; mirrors are generated.
> - Track steps before execution and keep progress/evidence current. Explicit skill requests execute their protocol. Use the native question tool for required questions.
> - Map foreign tool names to available host capabilities. A name mismatch needs no approval; an actually unavailable required capability stops with its step/evidence and a user question before adaptation.
> - Subagent authorization: when a skill is user-invoked or AI-detected and its protocol requires subagents, that skill activation authorizes use of the required `spawn_agent` subagent(s) for that task.
> - Preserve protocol order unless the user approves a deviation. Workflows use `$start-workflow`: gates stay fixed; other steps may flex with logged reasons and evidence.
## Quick Summary

**Goal:** Find real defects in the requested diff and, when requested, converge its fixes without losing coverage or quality.

**Summary:** Triage every changed file and write a short plan → create review tasks, including harness opportunities, test review on every pass and domain entity quality when entities change → check connected behavior and applicable concerns → validate findings → report once or fix and freshly re-review. Choose review depth and delegation from risk and available context.

**Workflow:** Resolve scope → plan/tasks → review, with the whole-target `$why-review` rationale pass, the whole-target `$test-review` pass and a `$performance-review` pass when the change can affect performance → validate → review-only report or fix/re-review → final checks and recap.

**Key Rules:** Always invoke `$why-review` and `$test-review` on the whole target alongside applicable specialist reviews, even when there are no findings. Review-only is the standalone default; `--fix-loop` enables the shared ten-round loop. `--loop-owner=caller` returns a read-only pass to its fixing coordinator. Use the carried `review-policy` protocol for completion and user-approved extensions.

> **Todo first:** create tasks for triage, review, validation, fixes, fresh re-review and final checks before execution; keep one task in progress and attach evidence when completed.

## Contents

- [Quick Summary](#quick-summary)
- [Scope and plan](#scope-and-plan)
- [Review concerns](#review-concerns)
- [Validation, fixes and re-review](#validation-fixes-and-re-review)
- [Closing Reminders](#closing-reminders)

## Scope and plan

Default scope is current working changes: `git status`, `git diff`, `git diff --cached`, and relevant untracked files. Honor staged-only, unstaged-only and named-file requests exactly. Current branch/PR review includes `git diff <base>...HEAD` plus local changes; pin the merge-base before reviewing. A PR caller passing `--target=branch --staged` selects the [staged branch snapshot](references/fix-loop.md) for the entire pass. Historical commits compare their first parent (empty tree for a root); explicit ranges compare the named endpoints. Do not infer historical PR membership from current branch membership; a merged or squashed PR needs an explicit commit or verified range. Historical assessment is review-only: fixing current files requires an agreed current target, and cannot make an immutable historical diff converge.

Start from metadata and the stated task/plan/goal. Record intent, all target paths, risks, relevant rules, affected callers/tests and how coverage will be checked in `tmp/reports/changes-review-<run>.md`. Before review, read the run's deviation log (`tmp/workflow-runs/<runId>/skips.md`) when present. If the change touches a knowledge-pack subject, verify the pack was cited; a missing citation is a finding. Decide inline work or authorized reviewers and group related flows as useful; the adaptive planning protocol owns guidance, without fixed file/line limits.

## Review concerns

For touched paths governed by a deterministic check, read and apply the linked project rule during static review. When the diff adds or materially changes a check, use `.claude/skills/harness-setup/references/check-guidance.md` to verify the short guidance and its route against the actual check before judging the candidate.

**Harness and lesson opportunities:** Invoke [harness-opportunities](../harness-opportunities/SKILL.md) on the same pinned target as a separate read-only task. Start it alongside correctness review when the host supports independent work and the scope warrants delegation. For a small review or a host without delegation, run the same task inline. Join all readers before any edits, carry the `Harness opportunities:` result into the report, and refresh affected conclusions after repairs. Only a named workflow caller with its own occurrence may take this duty via `--defer=harness-opportunities`. The standalone fixing owner may prepare drafts and routes approved enforcement through the owners named by that skill.

For every applicable changed behavior, inspect correctness against intent, supported success/error paths, null/empty/boundary states, resource cleanup and async/concurrency concerns. Trace callers and contracts across affected boundaries. Judge responsibility, reuse, naming and maintainability against the project's conventions and actual architecture; absence of a textbook pattern is not a defect.

For code changes, verify or reconstruct the reuse map from “Search Existing Code First”. Compare the diff with actual usage and cite any bypass of a fitting shared owner and its consequence.

Check spec/test/code consistency, meaningful test assertions and documentation drift. Treat secrets, authorization, privacy, public contracts, migrations, dependencies, operational behavior, hot paths, UI and AI features as risk signals for relevant deeper review. Skip inapplicable concerns with evidence; do not silently omit required gates.

**Fix quality (finding):** flag a test fix with no root-cause verdict naming the wrong side, test or source, against the governing spec or stated intent, including a test edited merely to match the code, and any fix that works around its cause instead of repairing it at its owner, such as special-casing, retries or sleeps, skipped or loosened checks or suppressed errors that hide it.

**Query scan gate (blocking):** every query, search or filter the change adds or alters on data that can grow large uses an index-backed, sargable access path with a bounded result. Apply `$performance-review`'s Query Scan Gate, the single owner of the patterns it blocks, the evidence it needs, its severity floor and its one exception (provably bounded data, or a plan shown cheap at production volume): read it in `performance-review/SKILL.md` and route depth there whenever the change touches data access.

**Migration review (conditional):** run `node .claude/scripts/migration-signal-scan.cjs --json` over the same target (`--staged`, `--unstaged`, `--base <base>` or `--files <paths>`). Also inspect changed project-owned schema, runner, journal, metadata, backfill and deployment paths. If either identifies a migration surface, invoke `$db-migrate --mode=review` read-only on that target and merge its findings. Record `Migration review: SKIPPED — no migration surface in <paths>` only when the evidence establishes absence. An `unknown` result requires conservative inspection and stays unverified if scope cannot be resolved. Route query/index depth to `$performance-review`, release rollout/rollback to `$production-readiness-review`, and lock/backup/permission depth to `database-admin`. With `--defer=specialists`, the named caller's `migration-review` step owns this assessment.

**Logging/monitoring review (conditional):** when the diff touches logging, monitoring, telemetry, error handling or middleware, metrics/tracing, or an error response, run `$logging-monitoring --mode=review` read-only and merge its findings. A no-surface diff records `Logging/monitoring review: SKIPPED — no logging, monitoring or error surface in <paths>`. Route query/index depth to `$performance-review`, logging security to `$security-audit`, and release readiness to `$production-readiness-review`; report each defect once. With `--defer=specialists`, the named caller's `logging-monitoring-review` step owns it; do not duplicate.

**Performance review (conditional step):** when the diff touches data access (queries, loops over collections, paging, indexes), hot paths, caching, concurrency, batch/job throughput, or render-heavy UI, run `$performance-review` on the changed code as its own step — `--review-only` in review-only mode, `--fix-loop --loop-owner=caller` inside this skill's fixing loop — and validate its findings with this review's. Otherwise record the skip with its evidence: "No data-access, hot-path, caching, concurrency or render-heavy change is in the diff; record the triage evidence." Skip it only when `--defer=specialists` assigns it to a named caller (`workflow-review-changes` runs it as its own conditional step).

**Whole-target rationale (mandatory skill call):** always invoke `$why-review --target=whole-review-target` on the complete review target so the change's necessity, alternatives and trade-offs are judged alongside correctness and applicable specialist reviews — read-only, as `--fix-loop --loop-owner=caller` in a fixing loop and `--review-only` otherwise. Run it once in every review/re-review pass, including caller-owned, documentation-only and zero-finding passes, before returning a completed verdict or issuing a receipt. Load and execute the skill through the active host; naming it, applying its mindset or running only `--validate-findings` does not satisfy this call. `--defer=whole-target` cannot defer or waive it; retain the caller's fixing owner and spent round budget.

**AI surface?** Invoke [`$ai-engineering-review`](../ai-engineering-review/SKILL.md) on the same target when AI code, AI feature documentation or an AI feature changes. Skip with evidence when none applies. With `--defer=specialists`, the named caller's `ai-engineering-review` occurrence owns the call.

Inspect the exact diff, including prompts, configuration and docs that define AI behavior, design, evaluation or operations. Incidental mentions of AI do not trigger a specialist review. Use `node .claude/scripts/ai-signal-scan.cjs --json` for supported live scopes with matching scope flags. Inspect historical and staged branch snapshots directly. Scanner `clean` cannot override diff evidence, and unresolved `unknown` retains the specialist review. Pass the evidence and use `--review-only` or `--fix-loop --loop-owner=caller` to match this review. Merge the specialist's findings once.

Route other specialist depth only where applicable: architecture, domain-analysis, security-audit, production-readiness-review and UI design review.

When a diff affects public publish output or effective serving behavior, include the affected release in the security-audit and production-readiness-review brief. Follow their scope rules even for a content-only diff.

**Test review (mandatory skill call):** always invoke `$test-review` on the complete review target in every review and re-review pass — `--review-only` in review-only mode, `--fix-loop --loop-owner=caller` inside a fixing loop — including documentation-only and zero-finding passes, where it records `N/A — no testable change` with the inspected paths. It is the single owner of test-layer routing (`SYNC:test-review-gate`): it maps each changed behavior to its tests per layer and routes each applicable layer to its owner's review mode — the integration owner's eight test-quality gates included — so this skill dispatches no layer review itself. Merge its findings, its `Test review:` line and its `Spec sync:` result into this review. `--defer=tests` may hand the call only to a named caller step that runs it as a gate (`workflow-review-changes` → `tests-review`); deferral never waives it, and naming the skill or applying its checklist inline does not satisfy the call.

**UI verification (conditional on actual UI effects):** inspect changed behavior and callers, including templates, assets and configuration; filename patterns are discovery hints. Run `$ui-design --mode=review` for the source lens unless a named specialist caller owns it. A UI-changing task requires real changed-journey E2E and `$experience-review --rounds=0` of current screenshots/logs even if no E2E file changed. Reuse the final exercise. With `--tests=defer`, keep this pass static and name the final verifier for both runtime lenses. Report unavailable proof as UNVERIFIED with attempted check, gap, reason and next owner; known failures and stricter gates stay blocking. Apply the shared acceptance contract, never infer a visual pass from runner success.

Executable E2E/browser/user-flow test quality is judged by `$test-review`'s E2E layer under `.claude/skills/shared/e2e-quality-protocol.md`; a document merely naming E2E is not a trigger. When this skill owns execution, invoke `$e2e-test --mode=verify` report-only for applicable executable E2E changes and run the required test proof. With `--defer=tests` or `--tests=defer`, keep static coverage review and record the named verifier for the required proof. Required checks that cannot run stay unavailable, never PASS.

### Domain entity quality (conditional task)

Inspect domain meaning and affected write/load paths during triage. New or updated entities, VOs or aggregates → create `[Review] Domain entity quality` and read [the shared gate](../shared/protocols/domain-entity-change-gate.md), then [the quality criteria](../domain-analysis/references/entity-quality.md) only when relevant. No applicable surface → record an explicit skip with inspected paths. Apply project/paradigm fit; simple CRUD does not require rich DDD.

Use one inline pass or the named caller's `domain-entities-design-review` occurrence. Incorporate its current evidence/findings, return uncovered duties from leaves, and complete applicable checks before the verdict; no duplicate pass or opt-in prompt. Existing review-only/fix-loop authority stays intact.

## Validation, fixes and re-review

Report each finding with severity, reachable trigger, consequence, `file:line` and confidence. Keep observations separate. Consolidate duplicate causes while retaining every report and conflicting claim. Any surviving finding requires `$why-review --validate-findings <report>` before fixes or handoff; with `--loop-owner=caller`, the caller's single validation of the merged report satisfies this. Resolve the configured canonical owner, profile-declared canonical scenario/case identity and executing test assertion/result. Carry behavior-changing findings into both the governing spec and guarding tests; adjudicate intended changes rather than rewriting either side merely to pass.

Review-only returns the validated report without source changes. Fix-loop follows `review-policy`: trace the owning cause, apply authorized fixes, then freshly review the whole updated target and affected interactions. Create an explicit re-review task even for a small fix. The fix-loop reference owns the conditional standalone documentation step and its handoff to the workflow caller. Update relevant specs/docs before the final pass so no terminal edit escapes review.

`--defer=<duties>` may assign specialists, tests, entities, harness opportunities or simplification to a named caller; read [references/caller mode](../workflow-review-changes/references/caller-mode.md) when using it. The mandatory whole-target `$why-review` call remains with this skill, including when a legacy caller passes `--defer=whole-target`. Every deferred duty needs an owner and evidence. The workflow passes `--fix-loop --loop-owner=caller` so all readers join its loop without concurrent writers.

On a `workflow-review-changes` rerun, reconcile previous specialist evidence and fresh proof in the whole-target review. Apply the caller's [one-time occurrence rules](../workflow-review-changes/SKILL.md#fix-and-fresh-review) to nested specialist calls too. Check changed or newly affected coverage and return any required proof the current pass cannot establish.

Read [references/fix-loop.md](references/fix-loop.md) before running a standalone `--fix-loop` or issuing a full-candidate review receipt. Receipt freshness never grants Git authority.

<!-- PROTOCOL-GUIDES:START -->

> **Protocol guides** — Apply each protocol only when its read-when condition holds. If a protocol's text is not in your context, read its file below before you act on it.

- `atomic-ui-system-gate` — Atomic UI system and layout shells AU-1 to AU-9: tokens, primitives to organisms, registered page shells for every page kind, thin reusable pages, enforcement and brownfield migration; designing, building or reviewing a user-facing UI with reusable components, layout shells or pages → .claude/skills/shared/protocols/atomic-ui-system-gate.md
- `bug-detection` — Four bug-detection categories checked on every review; reviewing code for defects → .claude/skills/shared/protocols/bug-detection.md
- `category-review-thinking` — Derive review concerns per category of changed files from domain knowledge; reviewing a changeset that spans several file categories → .claude/skills/shared/protocols/category-review-thinking.md
- `complexity-prevention` — Change-cost lens on complexity (Ousterhout); designing or reviewing code → .claude/skills/shared/protocols/complexity-prevention.md
- `core-engineering-principles` — Core quality gate: easy to change, easy to scale, easy to maintain, and how to choose between options, judged by future change cost; planning, implementing or reviewing any change, or choosing between options, technical or business → .claude/skills/shared/protocols/core-engineering-principles.md
- `cross-service-check` — Scan producers, consumers, sagas and shared contracts for cross-service impact; concluding an investigation, plan or spec in a service-based system → .claude/skills/shared/protocols/cross-service-check.md
- `cross-stack-impact-trace` — Trace the changed area end to end across the client-server seam before judging files; starting a review of a diff that touches more than one tier → .claude/skills/shared/protocols/cross-stack-impact-trace.md
- `design-patterns-quality` — Design quality: one owner per rule, fitted patterns, no speculative abstraction; designing or reviewing code structure → .claude/skills/shared/protocols/design-patterns-quality.md
- `design-review-checklist` — Executable front-end design review protocol CL-1 to CL-6; reviewing, planning or building front-end work → .claude/skills/shared/protocols/design-review-checklist.md
- `domain-entity-change-gate` — DDD entity, value object and aggregate change gate; planning, implementing or reviewing a domain model change → .claude/skills/shared/protocols/domain-entity-change-gate.md
- `end-to-start-debugger-trace` — Walk backward from the observed end state through every feeder path before fixing; investigating non-trivial bugs or failed verification, changing code behavior, or tracing unclear code flow → .claude/skills/shared/protocols/end-to-start-debugger-trace.md
- `experience-acceptance-contract` — Review and evidence contract for a user-facing or observable surface; a change creates or changes a user-facing or observable surface → .claude/skills/shared/protocols/experience-acceptance-contract.md
- `goal-contract-satisfaction-loop` — Save the goal in a file and loop until every saved criterion passes; executing work against a user goal → .claude/skills/shared/protocols/goal-contract-satisfaction-loop.md
- `graph-assisted-investigation` — Optional hint: a code-graph query can add callers and dependents when grep may miss a high-risk blast radius, and it can be stale; a high-risk change where grep and reading alone may miss the blast radius → .claude/skills/shared/protocols/graph-assisted-investigation.md
- `integration-test-sync-check` — Changed business logic has matching tests; reviewing changed business logic → .claude/skills/shared/protocols/integration-test-sync-check.md
- `logic-and-intention-review` — Check that what the code does matches why it changed, with happy and error path traces; reviewing a code change against its stated intent → .claude/skills/shared/protocols/logic-and-intention-review.md
- `measured-capacity-engineering` — Model demand, reduce measured work safely and prove capacity before scaling; planning, building, testing or reviewing hot paths, caches or capacity → .claude/skills/shared/protocols/measured-capacity-engineering.md
- `migration-safety-gate` — Migration safety for schema and data changes: envelope, growth class, expand-contract, writer safety, resumability and evidence; planning, writing, running or reviewing a database migration, backfill or schema change → .claude/skills/shared/protocols/migration-safety-gate.md
- `observability-gate` — Logging and monitoring quality: one structured facade, request context, error reference IDs, expected vs unexpected errors, query slow and spam monitoring, metrics and alerts; setting up, auditing or reviewing logging, monitoring, observability or error diagnostics → .claude/skills/shared/protocols/observability-gate.md
- `output-quality-principles` — Readable guidance and verified contents for long skill/doc files; writing, updating or auditing a skill or reference document, or another Markdown artifact over 200 lines → .claude/skills/shared/protocols/output-quality-principles.md
- `review-decision-autonomy` — Choose supported review decisions and ask before extending the round budget; running any review or audit skill or mode → .claude/skills/shared/protocols/review-decision-autonomy.md
- `review-policy` — Review-only or a ten-round fix loop with explicit extension and fresh post-fix evidence; deciding round eligibility, blocking findings or review state → .claude/skills/shared/protocols/review-policy.md
- `review-principle-awareness` — Classify the change context first, then apply the current principles that fit it; starting any review → .claude/skills/shared/protocols/review-principle-awareness.md
- `review-protocol-injection` — Verbatim template and protocol blocks for every fresh sub-agent review prompt; spawning a fresh sub-agent to review → .claude/skills/shared/protocols/review-protocol-injection.md
- `security-harness-gate` — Practical security controls with boundary proof, proportional CI checks and safe brownfield adoption; creating foundations or changing code, dependencies, data, execution or trust → .claude/skills/shared/protocols/security-harness-gate.md
- `sequential-thinking-protocol` — Structured multi-step reasoning with revision, branch and hypothesis markers; planning, debugging or reviewing complex or ambiguous work → .claude/skills/shared/protocols/sequential-thinking-protocol.md
- `severity-rubric` — One consequence-based Critical, High, Medium, Low scale for every finding and gate; classifying a finding or deciding whether a review round passes → .claude/skills/shared/protocols/severity-rubric.md
- `source-test-drift-check` — When source behavior changes, reconcile the affected tests from evidence; code, fix, test or review work changes behavior → .claude/skills/shared/protocols/source-test-drift-check.md
- `spec-drift-adjudication` — Decide code-wrong versus spec-stale from evidence, never silently; behavior diverges from its spec → .claude/skills/shared/protocols/spec-drift-adjudication.md
- `systematic-review-batching` — Triage all files and plan adaptive review with complete coverage and no fixed size caps; choosing review assignments or handling working-set overflow → .claude/skills/shared/protocols/systematic-review-batching.md
- `task-tracking-external-report` — Task breakdown before the work and report files written incrementally; starting any multi-step skill, plan or review → .claude/skills/shared/protocols/task-tracking-external-report.md
- `test-review-gate` — Every review of a change reviews its tests per layer through one owner; reviewing a change, a branch, a pull request or a commit, or the tests of one → .claude/skills/shared/protocols/test-review-gate.md
- `test-spec-verification` — Map changed code to its test specifications; reviewing or verifying changed behavior → .claude/skills/shared/protocols/test-spec-verification.md
- `trade-off-interrogation-gate` — Three trade-off questions before any verdict, score or recommendation; rendering a verdict or recommending an option → .claude/skills/shared/protocols/trade-off-interrogation-gate.md
- `translation-sync-check` — Multilingual UI changes must include translation updates or an explicit user decision; reviewing a change that touches user-visible text in a multilingual project → .claude/skills/shared/protocols/translation-sync-check.md
- `understand-code-first` — Read and trace the target and existing patterns before changing code; planning or editing code → .claude/skills/shared/protocols/understand-code-first.md
- `web-app-mobile-experience-gate` — Web-app native mobile experience PM-1 to PM-10: installable PWA shell, service worker and cache strategies, persisted data/UI stores, background refresh and sync with idempotent outbox, mobile performance, isolation and proof; creating, reviewing or auditing a web application with user-facing UI, especially mobile or offline-capable apps → .claude/skills/shared/protocols/web-app-mobile-experience-gate.md
- `whole-diff-correctness` — Read a behavior-changing diff once as one change and hunt cross-file defects through real situations; reviewing a behavior-changing diff → .claude/skills/shared/protocols/whole-diff-correctness.md

<!-- PROTOCOL-GUIDES:END -->

<!-- SYNC:whole-diff-correctness:reminder -->

**MUST ATTENTION** Trace the complete changed behavior, including success/error paths and cross-file interactions. Adapt grouping to context, preserve complete coverage and evidence, and verify the settled post-fix target before PASS.

<!-- /SYNC:whole-diff-correctness:reminder -->

<!-- SYNC:domain-entity-change-gate:reminder -->

**MUST ATTENTION** only for relevant entity/VO/aggregate changes, read `domain-analysis/references/entity-quality.md`: establish fit → plan owned decisions/proof → implement through all write/load paths → review the same rules. Keep simple models simple; unresolved material decisions or required proof block. Use one caller-owned review pass.

<!-- /SYNC:domain-entity-change-gate:reminder -->

<!-- SYNC:understand-code-first:reminder -->

**IMPORTANT MUST ATTENTION** for code work, read the target and relevant conventions before planning or editing; seek 3+ fitting examples when available and record fewer/none. Do not impose code discovery on work with no code surface. The code graph is optional, stale-able advice for high-risk impact, never a requirement.

<!-- /SYNC:understand-code-first:reminder -->

<!-- SYNC:evidence-based-reasoning:reminder -->

**IMPORTANT MUST ATTENTION** cite `file:line` evidence for every claim; never speculate. Confidence >80% to act, <60% = do NOT recommend; "not enough evidence" is valid output.

<!-- /SYNC:evidence-based-reasoning:reminder -->

<!-- SYNC:design-patterns-quality:reminder -->

**IMPORTANT MUST ATTENTION** select patterns from project evidence and real needs; keep one owner per rule, justify abstractions by change cost, and grep affected scope for dangling references after extraction, move, or rename.

<!-- /SYNC:design-patterns-quality:reminder -->

<!-- SYNC:complexity-prevention:reminder -->

**IMPORTANT MUST ATTENTION** assess change amplification, cognitive load, coupling, leaked detail and invariant ownership from project evidence. Extract only when a real owner or consumer lowers change cost; no universal layer order or numeric threshold.

<!-- /SYNC:complexity-prevention:reminder -->

<!-- SYNC:graph-assisted-investigation:reminder -->

**Optional advice:** the code graph (`.code-graph/graph.db`) can hint at a high-risk blast radius grep misses; it can be stale, so verify by reading files. Never required.

<!-- /SYNC:graph-assisted-investigation:reminder -->

<!-- SYNC:logic-and-intention-review:reminder -->

**IMPORTANT MUST ATTENTION** verify WHAT the code does matches WHY it changed, and every changed file serves the stated purpose. Trace happy + error paths. Flag scope creep.

<!-- /SYNC:logic-and-intention-review:reminder -->

<!-- SYNC:bug-detection:reminder -->

**IMPORTANT MUST ATTENTION** check null safety, boundary conditions, error handling, resource management for every review.

<!-- /SYNC:bug-detection:reminder -->

<!-- SYNC:test-review-gate:reminder -->

**IMPORTANT MUST ATTENTION** every review of a change runs `$test-review` on the whole target — static, `N/A` with the inspected paths when nothing testable changed: a per-layer coverage matrix of each changed behavior (unit, integration, E2E, performance, seed data and, for a feature that calls a model, evals; applicable only from evidence), each layer judged by its one owner's review mode, every covering test naming its intent and the break it catches, flaky patterns fixed at their cause (never a retry, skip or longer timeout), and spec ↔ tests ↔ code triangulated. An untested changed behavior is HIGH, and so is a flaky pattern in a new or changed test or in the only proof of a changed behavior.

<!-- /SYNC:test-review-gate:reminder -->

<!-- SYNC:test-spec-verification:reminder -->

**IMPORTANT MUST ATTENTION** map every changed function/endpoint/code path to a test case. Search for the project's test spec format near changed files. Flag untested paths and coverage gaps; recommend test creation.

<!-- /SYNC:test-spec-verification:reminder -->

<!-- SYNC:integration-test-sync-check:reminder -->

**Review/audit invocations:** follow `SYNC:review-decision-autonomy` for every decision prompt; choose supported recommendations without asking, preserve round-extension approval and actual authority.

**IMPORTANT MUST ATTENTION** check changed logic files for matching tests. Surface missing tests via `ask user question tool` — mandatory, not advisory.

<!-- /SYNC:integration-test-sync-check:reminder -->

<!-- SYNC:translation-sync-check:reminder -->

**Review/audit invocations:** follow `SYNC:review-decision-autonomy` for every decision prompt; choose supported recommendations without asking, preserve round-extension approval and actual authority.

**IMPORTANT MUST ATTENTION** for multilingual UI text changes, verify translation updates are present or explicitly accepted by the user as risk (`ask user question tool` when missing) before PASS.

<!-- /SYNC:translation-sync-check:reminder -->

<!-- SYNC:cross-stack-impact-trace:reminder -->

**MUST ATTENTION** FIRST review action — note change context + holistically trace full pipeline of main affected area across client↔server seam (BE→FE forward, FE→BE backward). Verify both tiers still agree on route/DTO/field/type/nullability/auth; any mismatch = BREAKING finding. Skip only for single-tier / docs-only changes (state so).

<!-- /SYNC:cross-stack-impact-trace:reminder -->

<!-- SYNC:cross-service-check:reminder -->

**IMPORTANT MUST ATTENTION** microservices/event-driven: scan producers, consumers, sagas, contracts in task scope. Per touchpoint: owner · message · consumers · risk (NONE/ADDITIVE/BREAKING). Missing consumer = silent regression.

<!-- /SYNC:cross-service-check:reminder -->

<!-- SYNC:sequential-thinking-protocol:reminder -->

**MUST ATTENTION** use structured reasoning for complex or ambiguous work, implicitly when visible markers would clutter. Verify hypotheses, revise assumptions, and close with confidence, assumptions, open questions and a concrete next action.

<!-- /SYNC:sequential-thinking-protocol:reminder -->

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

<!-- SYNC:systematic-review-batching:reminder -->

**MUST ATTENTION** Triage all files, write a short review plan and create review/validation/fix/re-review tasks first. Choose inline work or authorized specialists from risk, relationships and context headroom; no fixed file/line/byte caps. Persist coverage, reconcile interactions and validate findings before fixes or PASS.

<!-- /SYNC:systematic-review-batching:reminder -->

<!-- SYNC:severity-rubric:reminder -->

- **MANDATORY** Classify every finding Critical/High/Medium/Low by consequence using the affected asset, shipped impact, exposure, reversibility, evidence location, and confidence; Critical/High/MEDIUM remain actionable under the round bar, while LOW is recorded/deferred from round 2 onward.
- **MANDATORY** A finding names a reachable trigger path (caller, input, state or event that reaches the defect) and a consequence; an unreachable concern is an observation, and unsettled reachability is `NOT VERIFIABLE` only when the concern would be MEDIUM or higher (an observation otherwise) — never a speculative LOW.
- **MANDATORY** Keep binary gates separate from severity: a failed test, security must-fix, required artifact, or parity check blocks at every round and is never relabeled LOW.
- **MANDATORY** Score-based skills (sre 0-2, perf two-axis) map onto the same four tiers — no parallel severity vocabulary.

<!-- /SYNC:severity-rubric:reminder -->

<!-- SYNC:category-review-thinking:reminder -->

- **MANDATORY** Derive review categories from file language + directory semantics + change nature; create a sub-task per category.
- **MANDATORY** Derive each category's concerns from first principles with `file:line` evidence — never a fixed checklist.

<!-- /SYNC:category-review-thinking:reminder -->

<!-- SYNC:trade-off-interrogation-gate:reminder -->

**Review/audit invocations:** follow `SYNC:review-decision-autonomy` for every decision prompt; choose supported recommendations without asking, preserve round-extension approval and actual authority.

- **MANDATORY MUST ATTENTION ALWAYS ASK THE 3 TRADE-OFF QUESTIONS** — on the thing under review AND on every recommendation you make: (1) **what does it SACRIFICE?** name the dimensions checked (change cost · complexity · perf · coupling · reversibility · migration · ops load · blast radius · security · testability · delivery time · UX) — "none"/"pure win" is an unfinished analysis; (2) **is it worth it?** gain (with a metric) vs cost, WHO pays, WHEN → emit **WORTH IT / NOT WORTH IT / UNCLEAR**; NOT WORTH IT → withdraw or replace it; (3) **is it MATERIAL enough to confirm with the user?** irreversible/one-way door · cost shifted onto another team/ops/maintainer/user · one quality attribute traded for another · a tier/service/event/library boundary crossed · auth/money/data-integrity/breaking-change/High-or-Medium-risk path · verdict UNCLEAR → **STOP and confirm via `ask user question tool` BEFORE the verdict**.
- **MANDATORY** A MATERIAL trade-off with no user confirmation can NEVER be PASS; never bury one as a Low-severity note, never decide it silently, and never let delivery or convergence pressure authorize a one-way door — an un-walked-back one-way door is the user's call, not the reviewer's.
- **MANDATORY — a context that cannot ask escalates BY HANDOFF, never by silence.** `ask user question tool` reaches only the main interactive agent, so a sub-agent or a terminal/verdict-only mode cannot ask. There the duty is REDIRECTED, not waived: still name the trade-off, still decide materiality, record `confirmed? = NO — cannot ask from this context`, and **state the unconfirmed MATERIAL trade-off in your RETURNED verdict so the CALLER escalates it** (a note only in an on-disk report is not a handoff); never emit an unqualified PASS. If you CAN ask, you MUST ask.

<!-- /SYNC:trade-off-interrogation-gate:reminder -->

<!-- SYNC:design-review-checklist:reminder -->

- **MUST ATTENTION** when the change/plan/artifact has an applicable user-facing UI surface, READ `.claude/docs/design-review-checklist.md` and run it: `CL-1` establish context first (platform · user · task · metric · constraints · scope · artifacts — state missing context and its confidence impact) · `CL-2` evidence or nothing, cite a location per finding, NEVER invent a measurement (unmeasurable → `NOT VERIFIABLE`), tag `MEASURED`/`OBSERVED`/`HEURISTIC` · `CL-3` rank `P0`–`P4`, cap at top 10 by severity, NEVER pad, concrete fix on every `P0`/`P1` · `CL-4` sweep §A–§N plus §R over whole surfaces (changed files → affected views, composition reconstructed, render or `ENVIRONMENT-BLOCKED`), including surface load B12–B16, action forms C14–C20, container fit E9–E11, §H by usage, Field Necessity Matrix for input, applying only relevant platform/product sections and the WCAG 2.2 AA web baseline plus any stricter applicable legal/project requirement, or the documented standard for other platforms · `CL-5` short on time → use the §P prompts · `CL-6` report in the §O shape · for source code, assess component ownership, base abstractions, reuse, and duplication using the project's documented taxonomy or observed boundaries. Project design-system docs and ADRs OUTRANK the checklist; report a defect ONCE across `UI-*`/`AD-*`/`DD-*`/`CL-*`. For a plan, bind only applicable sections and states to acceptance criteria, and name each UI view's primary task, container, information priority, and creation-vs-deferred inputs; a plan review flags a UI phase that omits them. Skip when the work has no user-facing UI surface, and state why.

<!-- /SYNC:design-review-checklist:reminder -->

<!-- SYNC:review-principle-awareness:reminder -->

**IMPORTANT MUST ATTENTION** Every review first checks the change context and routes only applicable principles to their detailed protocols: scale-ready foundation, test intent in the project's native format (GWT is one option), AI-agent-as-user access, and UI/component design when relevant. Record evidence-backed apply/adapt/defer/N/A/block/unverified status with owner and next step; do not invent unrelated findings or expand scope.

<!-- /SYNC:review-principle-awareness:reminder -->

<!-- SYNC:measured-capacity-engineering:reminder -->

**MUST ATTENTION** capacity work: model demand/SLO and distinguish sessions from RPS/in-flight work; disclose load model and offered vs achieved demand; reduce measured work at a safe owner; preserve cache authorization/freshness/bounds; prove cold-state, overload recovery and justified headroom before scaling. Static review returns a verification plan, not invented throughput. Retain the hosting skill's scores, gates and authority.

<!-- /SYNC:measured-capacity-engineering:reminder -->

<!-- SYNC:review-decision-autonomy:reminder -->

**MUST ATTENTION** Decide supported review choices and recommendations, record the rationale, and finish without routine user questions. Keep round-limit extension, indispensable facts and actual action authority; preserve source coverage, validation, tests, read-only boundaries and budgets. Review decisions do not accept open risks or make a failed gate pass.

<!-- /SYNC:review-decision-autonomy:reminder -->

<!-- SYNC:core-engineering-principles:reminder -->

**MUST ATTENTION** Core Engineering Principles — every plan, implementation and review must be **Easy to change** (purpose: one place per change — reuse first, one owner per rule, interface/DI at volatile boundaries, adapter/wrapper for libraries, factory/strategy for real variants, no speculative abstraction) · **Easy to scale** (extend by addition, bounded growth, explicit boundaries, sized to the project's real profile) · **Easy to maintain** (intent-named tests that fail when the rule breaks across happy/error/edge paths; harness green locally and in CI). **Choosing between options** (brainstorms, business or spec choices and any choice you put to the user included; a project or more specific rule that sets them still decides): drop any that fails a must-have, then favor long-term gain, coverage of every real domain case, flexible configuration with safe defaults, fit with the current project plus a safe fallback, old and new versions side by side, and rollback at each step; no speculative machinery. Before done: next change → how many edit sites? 10× → what breaks? which test goes red? Full gate: `.claude/skills/shared/protocols/core-engineering-principles.md`.

<!-- /SYNC:core-engineering-principles:reminder -->

<!-- SYNC:review-policy:reminder -->

**MUST ATTENTION** Triage all targets, plan and create review/validation/fix/fresh re-review tasks first. Review-only reports without edits; fix-loop freshly reviews every repair under one fixing owner. Default cap ten rounds: disclose deferred LOWs, ask and wait before a bounded extension for MEDIUM+ or failed required checks. Preserve scope, coverage and actual operation authority.

<!-- /SYNC:review-policy:reminder -->



<!-- SYNC:output-quality-principles:reminder -->

**IMPORTANT MUST ATTENTION** lead with useful guidance and readable priorities; preserve action-changing conditions/numbers and required structures. When writing, updating or auditing Markdown skill/doc content, verify top, heading-linked contents over 200 lines (stricter owner thresholds remain); refresh after edits and report gaps in read-only audits. Remove report bulk; judge semantic value rather than word counts.

<!-- /SYNC:output-quality-principles:reminder -->

<!-- SYNC:web-app-mobile-experience-gate:reminder -->

- **MUST ATTENTION** web app UI → apply `PM-1`–`PM-10` (`.claude/docs/web-app-mobile-experience.md`): strongly recommended full native-like PWA baseline — installable manifest/app shell (`PM-1`), versioned service worker + per-resource cache strategy + offline fallback (`PM-2`), separate query/data cache + persisted UI state with migration/logout wipe (`PM-3`), refresh coordinator (focus/visibility/online/SWR) + idempotent offline outbox/conflict resolution combined with SW (`PM-4`), mobile-first touch/safe-area + p75 Core Web Vitals budgets (`PM-5`), cache-auth/tenant isolation + replay security (`PM-6`), versioned releases/rollback/observability (`PM-7`), tests incl. offline→online/update/cache isolation (`PM-8`). Greenfield: decision matrix + ADRs + scaffold hand-off, warranted omission needs explicit approval (`PM-9`). Brownfield audit: advisory prioritized matrix with owners/next steps; never edit source in a read-only audit (`PM-10`). Skip ONLY when the target is not a browser web app with user-facing UI, stated.

<!-- /SYNC:web-app-mobile-experience-gate:reminder -->

<!-- SYNC:atomic-ui-system-gate:reminder -->

- **MUST ATTENTION** UI surface → apply `AU-1`–`AU-9` (`.claude/docs/atomic-ui-system.md`): one atomic system — tokens (`AU-2`), atoms/primitives → molecules → organisms (`AU-1`), registered layout shells for every page kind (auth, onboarding, dashboard, collection, detail, form, settings, search, profile, inbox, error/offline/empty, content) with regions/states/responsive/a11y (`AU-3`, `AU-5`), thin pages composing shell + shared components only, no copies/overrides/raw styles (`AU-4`), documented design standard + mechanical/review enforcement (`AU-6`). Greenfield: design + scaffold hand-off verified by foundation review (`AU-7`). Brownfield: inventory, ratchet new/changed pages, own migration plan, preserve existing system (`AU-8`); audit emits advisory prioritized matrix with owners/next steps, no source edits (`AU-9`). Skip ONLY when no user-facing UI, stated.

<!-- /SYNC:atomic-ui-system-gate:reminder -->

## Closing Reminders

**Goal:** Find real diff defects and converge authorized fixes with complete coverage.

**Main steps:** scope → triage/plan/tasks → connected review and mandatory whole-target `$why-review` and `$test-review`, plus domain entity quality when entities change and `$performance-review` when the diff can affect performance → findings validation → report or fix/fresh re-review → final checks.

Preserve exact scope, evidence and applicable gates. Default review-only; fix-loop has ten rounds, accepts deferred LOWs and asks about bounded extension for remaining MEDIUM+ or failed checks. Never accept stale pre-fix evidence.

<!-- SYNC:security-harness-gate:reminder -->

**Security harness:** protect authority and secrets; prove controls at their boundary; keep checks proportionate (`SH-1`–`SH-8`). Reuse project tools and warranted local/CI/full checks. A baseline never silently accepts live secrets or exploitable risk; configured/skipped/unverified is not PASS. Read `.claude/docs/security-harness-catalog.md` for selection, cadence and exact expiring exceptions. Coding-agent containment applies without an AI product; AE/AF owns model-feature depth.

<!-- /SYNC:security-harness-gate:reminder -->

<!-- SYNC:experience-acceptance-contract:reminder -->

**MUST ATTENTION** UI changes require source design/UX review, real changed-journey E2E and opened final-candidate screenshots/logs, even when no E2E file changed. Plan the matrix; defer runtime to the named final verifier; reuse its exercise. Unavailable proof permits a clearly marked UNVERIFIED handoff with reason and next owner, never PASS or N/A; actual failures and stricter project gates remain blocking. Classify surfaces, poll readiness, use native waits, capture/read logs and evidence, preserve expectations and keep OBSERVED/JUDGED/HUMAN-ACCEPTED distinct. Structural `ui-evidence` completeness is not design or human approval. Runtime ERRORs are defects; warnings advisory. Never silence logs, invent measurements, upload media without consent or auto-promote baselines; ordinary tests stay model-free.

<!-- /SYNC:experience-acceptance-contract:reminder -->
