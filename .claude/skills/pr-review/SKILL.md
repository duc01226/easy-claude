---
name: pr-review
description: '[Code Quality] Use when asked for a final or full review of a pull request or branch, or to check a branch before marking its PR Ready. Reviews the whole branch against its target, fixes findings in at most five rounds, then lists the Ready checklist. One commit: commit-review.'
metadata:
  instruction-profile: concise
---

Final whole-branch review. It reviews, fixes and reports; it never marks a PR Ready, merges or arms auto-merge.

1. **Load project rules.** Reuse project instructions already in context (including root `CLAUDE.md`) and apply any project overlay matching `pr-review`. Resolve only the configuration keys and linked reference sections needed for the reviewed diff; honor project section pointers instead of loading whole reference documents. These rules add checks and the Ready checklist, never authority.
2. **Scope.** Fetch the target branch (an open PR's base, else `pullRequest.targetBranch`, else `main`) and review `$(git merge-base HEAD origin/<target>)..HEAD` plus uncommitted changes: the whole diff that will merge, never only the last commit. Read every changed file and the callers of changed functions.
3. **Review** the project's rules first, then correctness, security, test strength and needless complexity. Report each finding with file, line, severity and a concrete failure. A behavior change on an observable surface whose PR carries no runtime or test evidence, or whose evidence predates the reviewed tree (its `Runtime evidence` tree is not the reviewed `HEAD^{tree}`), is a finding — unless the PR body records the user's explicit skip (`Runtime evidence: skipped at the user's request`) or a clearly marked `UI verification: UNVERIFIED` handoff naming the attempted check, missing proof, reason and next owner under the shared acceptance contract. The UNVERIFIED handoff is not a user skip and needs no bypass question; actual failed checks and stricter project gates still block. For a UI-changing PR, the `UI verification` line must name the three lens statuses or the explicit UNVERIFIED gap for each, and the checked scope. A doc the change can make stale is a finding when `node .claude/scripts/docs-staleness-check.cjs --base=origin/<target>` fails, unless the PR body records the user's bypass (`Docs staleness: bypassed at user request`). Run `/test-review` over the whole branch (caller-owned inside the fix loop): an untested changed behavior, a weak or flaky test, or spec ↔ tests ↔ code drift it reports is a finding.
4. **Fix loop.** Fix validated findings inside the branch's scope, then review the whole updated diff again. Five rounds at most. Do not reopen decisions the user accepted, do not raise a finding already fixed, and stop early when a round finds only LOW or repeated findings.
5. **Report** briefly: findings fixed, findings left with severity, rounds used, the `Test review:` and `Spec sync:` lines, and each Ready checklist item the project's instructions name, with its state — done, skipped or missing.

Then stop and wait for an explicit yes before `gh pr ready`, merging or auto-merge.

<!-- SYNC:test-review-gate:reminder -->

**IMPORTANT MUST ATTENTION** every review of a change runs `/test-review` on the whole target — static, `N/A` with the inspected paths when nothing testable changed: a per-layer coverage matrix of each changed behavior (unit, integration, E2E, performance, seed data and, for a feature that calls a model, evals; applicable only from evidence), each layer judged by its one owner's review mode, every covering test naming its intent and the break it catches, flaky patterns fixed at their cause (never a retry, skip or longer timeout), and spec ↔ tests ↔ code triangulated. An untested changed behavior is HIGH, and so is a flaky pattern in a new or changed test or in the only proof of a changed behavior.

<!-- /SYNC:test-review-gate:reminder -->

<!-- SYNC:core-engineering-principles:reminder -->

**MUST ATTENTION** Core Engineering Principles — every plan, implementation and review must be **Easy to change** (purpose: one place per change — reuse first, one owner per rule, interface/DI at volatile boundaries, adapter/wrapper for libraries, factory/strategy for real variants, no speculative abstraction) · **Easy to scale** (extend by addition, bounded growth, explicit boundaries, sized to the project's real profile) · **Easy to maintain** (intent-named tests that fail when the rule breaks across happy/error/edge paths; harness green locally and in CI). **Choosing between options** (brainstorms, business or spec choices and any choice you put to the user included; a project or more specific rule that sets them still decides): drop any that fails a must-have, then favor long-term gain, coverage of every real domain case, flexible configuration with safe defaults, fit with the current project plus a safe fallback, old and new versions side by side, and rollback at each step; no speculative machinery. Before done: next change → how many edit sites? 10× → what breaks? which test goes red? Full gate: `.claude/skills/shared/protocols/core-engineering-principles.md`.

<!-- /SYNC:core-engineering-principles:reminder -->

<!-- PROTOCOL-GUIDES:START -->

- `experience-acceptance-contract` — Review and evidence contract for a user-facing or observable surface; a change creates or changes a user-facing or observable surface → .claude/skills/shared/protocols/experience-acceptance-contract.md

<!-- PROTOCOL-GUIDES:END -->

<!-- SYNC:experience-acceptance-contract:reminder -->

**MUST ATTENTION** UI changes require source design/UX review, real changed-journey E2E and opened final-candidate screenshots/logs, even when no E2E file changed. Plan the matrix; defer runtime to the named final verifier; reuse its exercise. Unavailable proof permits a clearly marked UNVERIFIED handoff with reason and next owner, never PASS or N/A; actual failures and stricter project gates remain blocking. Classify surfaces, poll readiness, use native waits, capture/read logs and evidence, preserve expectations and keep OBSERVED/JUDGED/HUMAN-ACCEPTED distinct. Structural `ui-evidence` completeness is not design or human approval. Runtime ERRORs are defects; warnings advisory. Never silence logs, invent measurements, upload media without consent or auto-promote baselines; ordinary tests stay model-free.

<!-- /SYNC:experience-acceptance-contract:reminder -->
