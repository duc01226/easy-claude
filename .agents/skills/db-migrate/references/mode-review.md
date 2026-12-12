# `$db-migrate --mode=review` — migration safety review

> Read in full on `$db-migrate --mode=review [--review-only|--fix-loop] [--loop-owner=caller] [--scope=harness] [target]`. This mode is always a read-only pass: it never applies, edits or creates a migration. Standalone defaults to review-only; `--fix-loop --loop-owner=caller` returns the validated report to the caller that owns fixes and re-review. This mode has one pass and no second round budget.

## Quick Summary

**Goal:** Decide whether a migration surface is safe to ship by judging each change against the migration-safety contract, with evidence and a consequence-based severity.

**Summary:** Resolve the surface → classify each migration and its header → run the eight checks once → validate findings → report or hand off → stop. This mode never changes a migration.

**Workflow:** Resolve scope and baseline → read each migration's SQL and header → run the eight checks → classify and deduplicate findings → validate (terminal) → report `CLEAN` or `HAS ISSUES` and route depth.

**Key Rules:**

- **Read-only:** no apply, no edit, no create, no generated artifact beyond the report. Repairs run through `add`, `update`, `adopt`, or the caller.
- Every finding carries severity, trigger, consequence, `file:line`, confidence and the recommended remedy.
- No migration surface means `Migration review: SKIPPED — no migration surface in <paths>`; a clean pass is `Migration review: CLEAN — <paths>`.
- Missing evidence or a failed scan is `NOT VERIFIABLE`, never `CLEAN`.
- Report paths, line numbers and signal names only — never a credential, customer value or copied source block.

## Contents

- [Quick Summary](#quick-summary)
- [Modes and Round Ownership](#modes-and-round-ownership)
- [Scope and Surface](#scope-and-surface)
- [Single Review Pass — Eight Checks](#single-review-pass--eight-checks)
- [Finding Validation and Verdict](#finding-validation-and-verdict)
- [Report Shape and Hygiene](#report-shape-and-hygiene)
- [Depth Routes](#depth-routes)
- [Mode protocols](#mode-protocols)
- [Closing Reminders](#closing-reminders)

## Modes and Round Ownership

Create the review, validation and hand-off tasks before the pass. Apply the entrypoint's `review-policy` and `review-decision-autonomy`; read their published files when their text is not in context. This mode's read-only authority replaces `review-policy`'s local repair phase with the caller or doing-route handoff.

- `--review-only` (default; `--report-only` alias) reviews and validates once, writes the report and stops.
- `--fix-loop --loop-owner=caller` performs the same read-only pass, returns validated findings, coverage and the recommended remedy; the caller repairs and starts any fresh review.
- A bare `--fix-loop` without a caller owner normalizes to review-only for this mode: it returns the validated findings and names the doing route (`add`, `update`, `adopt`) that owns repairs.
- **No second round budget in this mode.** Re-review after a repair is a new invocation owned by the caller or the doing route.
- Do not ask the user for review choices, trade-off confirmation or a bounded extension; decide supported choices, record the rationale and return the evidence. A round extension is the caller's decision under `review-policy`.

## Scope and Surface

Read the published `.claude/skills/shared/protocols/migration-safety-gate.md` contract before the pass; the contract owns the invariants and this reference owns the review checks.

1. **Target:** use an explicit path, migration directory or diff range when given. Without a target, review the changed files against the configured base plus the working tree, and every configured migration path.
2. **Surface:** migrations, `.sql` files under migration paths, runner/config changes and data-migration code. Read each migration's full SQL and header — not only the changed hunks — because a later check depends on ordering and prior shape. Trace project-declared runner, workflow, journal, metadata and backfill paths outside a conventional directory. With `--scope=harness`, review the applicable project setup and evidence even when the diff is empty.
3. **Baseline and policy:** read `databases.migrations` and any legacy-risk baseline record. A missing or malformed required legacy-risk record is a finding with the named field. A fresh chain with no legacy risk to accept records N/A for that record. Every applicable project still compares pinned prior and candidate versioned history and native journal evidence, including an evidenced empty starting chain for greenfield. A legacy-risk ledger cannot excuse altered applied bytes, reordered history, or regenerated applied metadata.
4. **No surface:** report the skip string once when there is no migration surface, runner change or baseline in scope. For `--scope=harness`, also establish that the project has no evidenced or approved migration-managed database foundation before skipping. An applicable foundation with missing runner, history or verification evidence remains a gap.
5. **Scan failure:** a failed git/file read, unknown history or missing required execution evidence is `NOT VERIFIABLE` with the exact missing evidence. Audits consume existing proof and never connect to databases or invoke doing modes.

The scanner's status is lowercase `clean`; this review's verdict is uppercase `CLEAN`. They are different owners and never substitute for each other.

## Single Review Pass — Eight Checks

Run every check once over the whole surface. Record `PASS`, `FAIL` or `N/A — <reason>` per check; a check that cannot be evaluated is `NOT VERIFIABLE`.

1. **Destructive change without expand/contract.** Signal: drop, rename, narrow, type rewrite, or a non-nullable add without a default/backfill, shipped in the same release that introduces its replacement. Valid: expand → backfill → verify → switch → contract later, with evidence that old readers and writers have drained. Check grants, constraints, triggers and defaults for each serving app/worker at each relevant committed boundary. Consequence: irreversible data loss is CRITICAL; a blocked safe-release path is HIGH.
2. **Unbounded data work in the deploy path.** Signal: a statement classified data/O(n) — row update/delete, index build, constraint scan, type rewrite, `INSERT … SELECT` — running under the deploy runner's clock without batching, limits or a checkpointed job. Valid: bounded metadata work in the deploy path, based on engine, runner, locks, scans and rewrites. Data-dependent and unknown-cost work use a controlled job with checkpoints or a rehearsed native recovery boundary. Consequence: HIGH when it can time out or abort mid-way without resumption; MEDIUM when the runner bounds it and resumption is proven.
3. **Missing writer-safety plan for a copy.** Signal: a copy or backfill running beside live writes with no `captured`, `frozen` or `stopped` declaration; `captured` claimed without evidence that capture covers updates, deletes, ordering and replay. Valid: a declared mode, a dedicated error or maintenance window, and no silently dropped write. Consequence: HIGH — silent data loss or corruption.
4. **Missing verify or finalize evidence.** Signal: data work with no verify query, expected result or finalize marker; a contract/drop planned without a completeness proof. Valid: verify query, expected outcome, finalize state and resume semantics. Inspect [local runner proof](local-runner-proof.md) at the reviewed candidate for fresh install, supported upgrades and recovery, including representative populated data, applicable committed prefixes and interrupted execution. A planned command or dry-run cannot prove a case ran. Consequence: HIGH — the release cannot tell complete from partial.
5. **Missing rollback or recovery.** Signal: no `rollback` header, no backup for a destructive change, no restore or forward-fix owner, or "rollback not needed". Valid: separate application rollback from safe database recovery, with a named owner and current local rehearsal proof. Verify a restore before destructive persistent work. Reconcile nontransactional or ambiguous commits from the journal and catalog before retry. Check target-bound approvals for shared execution. Consequence: CRITICAL for irreversible destruction without recovery; HIGH otherwise.
6. **Missing lock-cost recipe.** Signal: no lock/query timeout budget, no online or concurrent-index option, no statement budget, no throttling, or retries wider than transient errors. Valid: bounded lock wait, the engine's online recipe or a maintenance window, and retries restricted to transient failures. Consequence: MEDIUM or HIGH by table reach and exposure; route lock/index depth to `database-admin`.
7. **Ordering, immutability and envelope.** Signal: an applied migration edited in place; ordering that breaks deploy or starter dependencies; the effective clock not named or larger than the smallest enforced clock; startup migration without an envelope. Valid: preserve integrated and applied identities, dependencies, bytes and metadata, then append a repair. For transactional runners check that effects and the journal commit together where supported. Record the measured envelope. Consequence: HIGH when it can abort or reorder a release; MEDIUM otherwise.
8. **Brownfield baseline and touched-file rule.** Signal: integrated/applied versions are altered, removed, reordered or rehashed after a legacy-risk exception. Valid: frozen versioned history and unchanged hashes. Legacy risk records may document an untouched file; restore altered history and use a new migration. Unpublished history follows its runner's native conflict model. Classify drift by reach and consequence.

## Finding Validation and Verdict

- Keep only findings with an affected migration, a reachable deploy/run path, a consequence and `file:line` evidence; deduplicate by root cause.
- When findings exist, run `$why-review --validate-findings <report-path>` as terminal validation within this pass. When the skill invocation is unavailable, run the adversarial self-validation pass — re-trace each finding, look for the compensating control, drop every finding without a reachable trigger path — and record `Validation: self adversarial re-read — caller runs $why-review --validate-findings`. Terminal validation never fixes and opens no round. A clean pass re-reads each check's evidence before claiming `CLEAN`.
- **Pre-verification handoff:** only within an active verify-last workflow with an explicitly named final verifier, return `PROOF PENDING` for otherwise conforming cases where the sole open item is the deferred local run. Include the exact remaining cases and verifier. This is a static handoff only. At final audit, apply or promotion pending proof is an evidence blocker. Any independent finding still returns `HAS ISSUES`.
- **Verdict:** `CLEAN` when no validated finding and no `NOT VERIFIABLE` required check remains; `HAS ISSUES` when a validated finding or an evidence blocker remains. A required check that could not run keeps the verdict `HAS ISSUES`.
- **Round record:** `Review rounds: 1/1 (single pass)`. State reviewed paths, the baseline state and every check's `PASS`/`FAIL`/`N/A`/`NOT VERIFIABLE` result.

## Report Shape and Hygiene

Write `tmp/reports/db-migrate-review-<run>.md` before recording findings; `<run>` is a date-time and short slug. Keep it short:

- Scope: reviewed paths, base revision, baseline file and state, checks skipped with reasons.
- Verdict and the round receipt.
- Findings: severity · check · trigger · consequence · `file:line` · confidence · recommended remedy.
- Local runner proof results by case, with candidate and target identity, journal, cohorts, lock/work budgets, writer strategy and the recovery owner. Quote outcome and sanitized evidence paths only.
- `NOT VERIFIABLE` evidence and depth routes.
- A final `Bias check:` line naming the strongest alternative reading and what would change the verdict.

**Hygiene:** record paths, line numbers and signal names (for example `DROP COLUMN`, `index build`, `header missing`). Never copy source blocks, credentials, connection strings, customer data or production values into the report.

## Depth Routes

| Concern                                                               | Route                         |
| --------------------------------------------------------------------- | ----------------------------- |
| Lock behavior, index impact, backup/restore, replication, permissions | `database-admin`              |
| Query and index access-path depth                                     | `performance-review`          |
| Release rollout, rollback strategy, seed-versus-migration             | `production-readiness-review` |

Report a depth route once with the finding it belongs to; do not duplicate the specialist's analysis inside this review.

## Mode protocols

The entrypoint carries `review-policy`, `review-decision-autonomy` and `severity-rubric` guide entries; read a published file when its text is absent. The severity body is embedded below so this reference stays self-contained; its round-budget language describes the caller's loop, while this mode's fixed single pass is set above.

<!-- SYNC:severity-rubric -->

> **Severity Rubric** — Use one consequence-based scale across reviews, skills, agents, workflows and hosts. Choose the highest credible tier supported by evidence; never lower it to pass a round. Effort, cost, preference, annoyance, frequency alone and round-budget pressure do not determine severity.
>
> **Finding vs observation:** admit a finding only with an affected user/system/data/contract, shipped consequence, reachable supported trigger (caller, input, state or event sequence), evidence location and confidence percentage. Assess exposure/likelihood and reversibility/detectability before assigning a tier.
>
> **Keep as observations:** advice, preference, duplicates, unsupported concerns, unreachable paths, issues already reported by this change’s compiler/type checker/linter/tests, intended behavior changes, reasoned suppressions predating the change, and pre-existing issues neither touched nor made reachable. Review newly added suppressions. Observations/INFO do not reopen loops.
>
> | Tier | Consequence and boundary examples | Action |
> | --- | --- | --- |
> | CRITICAL | Immediate material security, safety or authority harm; auth bypass; secrets/PII exposure; irreversible destruction; data loss/corruption; critical-path silent failure. | Block immediately; escalate. |
> | HIGH | Material supported-path correctness, invariant, privacy/authority, public-contract or compatibility failure; likely user/downstream harm; missing proof for a behavior-changing fix. | Fix before PASS/merge. |
> | MEDIUM | Bounded consequential edge, resilience, observability, testability, maintainability or architectural gap; credible future defect. | Clear this round; escalate decisions needing an owner. A follow-up is not a clean pass. |
> | LOW | Proven non-blocking polish with no credible present correctness, security, privacy, authority, availability or data-integrity impact: wording, formatting, minor docs/conventions, optional cleanup, cosmetics. | Record/defer; alone never opens another round from round 2 or increases the budget. |
>
> **Consequence decision tree:** check binary gates separately, then select the first evidenced tier from CRITICAL → HIGH → MEDIUM → LOW. Missing evidence is **NOT VERIFIABLE**, not a fifth tier or a LOW fallback: name the missing proof. Unsettled reachability is NOT VERIFIABLE for potential MEDIUM+ impact and an observation for polish. Claims potentially affecting required behavior, security, privacy, authority, availability, data integrity or a gate remain evidence blockers until proved or explicitly owner-accepted with scope, rationale and residual risk. Owner acceptance does not make an open MEDIUM a clean pass or a failed gate pass.
>
> **Hard gates and rounds:** failed tests, required artifacts, security must-fix checks, generated parity and policy compliance block every round, independently of finding severity. The executable helper carries failures as synthetic CRITICAL blockers; reports name the gate and failure evidence. Default review budget is five rounds; unresolved findings or failed required checks at the cap ask the user for a bounded extension under `SYNC:review-policy`. Failed checks never pass by severity deferral.
>
> **Domain-vocabulary normalization and scores:**
> - `BLOCKED`/`HARD FAIL`/`FAIL` are local blocking verdicts, not automatic CRITICAL; classify by consequence while preserving the owning gate. `WARN` can be any tier; `PASS`/compliant is not a finding. INFO/advisory remains observational unless material consequence is evidenced.
> - UI `P0/P1/P2/P3/P4` start at CRITICAL/HIGH/MEDIUM/LOW/LOW; raise only with evidence. P0/P1 accessibility or task-completion floors remain blocking gates.
> - Criterion `0/1/2` → CRITICAL or HIGH (unmet readiness)/MEDIUM (partial consequential gap)/pass; polish is LOW, never forced to `0`.
> - Impact × likelihood: high impact/exposure → CRITICAL/HIGH; material impact with bounded exposure → HIGH/MEDIUM; low impact/exposure → LOW. Record both axes and justify the highest credible tier.
> - Aggregate scorecards and `/20` verdict bands stay separate; sub-80 areas prompt investigation, not automatic severity. Keep advisory deductions separate from blockers. Emit numeric SRE/readiness or impact/likelihood scores with consequence and normalized tier.

<!-- /SYNC:severity-rubric -->

## Closing Reminders

**IMPORTANT MUST ATTENTION Goal:** Decide whether a migration surface is safe to ship, with evidence and consequence-based severity.

**MUST ATTENTION Route:** resolve scope and baseline → read each migration and header → eight checks → validate → report or hand off → stop.

- **MUST ATTENTION** this mode is read-only; a caller-owned pass returns findings and never edits or starts another round.
- **MUST ATTENTION** no surface reports `SKIPPED`; missing evidence reports `NOT VERIFIABLE` and can never be `CLEAN`.
- **MUST ATTENTION** report paths, line numbers and signal names only — never credentials, customer data or source text.
- **MUST ATTENTION** route lock/index/backup depth to `database-admin`, query/index depth to `performance-review` and release rollout to `production-readiness-review`.

**Anti-Rationalization:**

| Evasion                                       | Required action                                                                                       |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| "The header says data, so it is safe"         | Classify from the SQL; a header that contradicts the statement is a finding.                          |
| "The test environment is small, so O(n) fits" | The deploy clock bounds the work, not the data size; check the envelope and batching.                 |
| "Rollback is a separate ticket"               | A missing recovery path in this change is a finding; record the owner and evidence or fail the check. |
| "The scan failed, so nothing was found"       | A failed scan is `NOT VERIFIABLE`; return `HAS ISSUES`, never `CLEAN`.                                |
| "Fixing it here is quicker"                   | Repairs belong to `add`/`update`/`adopt` or the caller; this mode returns the validated remedy.       |
