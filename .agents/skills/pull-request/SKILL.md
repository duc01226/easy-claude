---
name: pull-request
description: '[Git] Use when asked to create, open, finish, update or mark ready a pull request. Runs in the main session with mandatory changes review and automatic test and CI checks: branch, commit, open PR, CI to green.'
---

> Codex compatibility note:
> - Invoke `$skill-name`: load the registered `.agents/skills/<name>/SKILL.md` and execute it with Codex tools; no separate `Skill` tool or Claude mode switch is needed. When a workflow step or another skill names a skill, read that file in full yourself (every line, with no line limit; in parts only when output is cut off): a skill whose implicit invocation is off is never loaded for you. Author `.claude/**`; mirrors are generated.
> - Track steps before execution and keep progress/evidence current. Explicit skill requests execute their protocol. Use the native question tool for required questions.
> - Map foreign tool names to available host capabilities. A name mismatch needs no approval; an actually unavailable required capability stops with its step/evidence and a user question before adaptation.
> - Subagent authorization: when a skill is user-invoked or AI-detected and its protocol requires subagents, that skill activation authorizes use of the required `spawn_agent` subagent(s) for that task.
> - Preserve protocol order unless the user approves a deviation. Workflows use `$start-workflow`: gates stay fixed; other steps may flex with logged reasons and evidence.
**Automatic validation runs on every PR.** Read [automatic validation](references/automatic-validation.md) before Step 3.4. Run `node .claude/scripts/pr-validation.cjs plan <base-ref>` even with no configuration or provider mode off. Dispatch whole-branch code and test review, explicit security and performance reviews, business and UI impact planning and docs, spec and context review in parallel. Join before edits. On the settled candidate run business verification and applicable UI walkthroughs together. Run targeted and affected tests in parallel after repairs. Wait for both before local validation. Track all twelve decisions with actual start and finish times. Use the context revision from plan. Independently trace reuse and obsolete guidance, then route affected references to scan, eligible lessons to learn with confirmation and stale root pointers to ai-context-refresh. Verify what a fresh task lookup finds on the settled tree. Report overlap and explain each serial fallback. Verify every user exception separately before passing its exact named flag. Keep provider enforcement opt-in.

**Managed publication takes precedence.** Read `.claude/docs/configuration/pr-validation.md` when CK_PR_VALIDATION is configured. Every required outcome needs current evidence or an authorized disposition. In enforce mode use the trusted adapter for discovery, target, retarget, lifecycle, polling and protected admission instead of the vendor-specific steps below. Run `node .claude/hooks/lib/pr-validation/client.cjs run create` and resume after each dispatched workflow. Use `manage create` including drafts or `manage ready` only with operation authority. Check `poll merge` at each CI iteration. No absent-CI, all-skipped or small-change fallback. Stop on timeout. Retain independent native checks and commit rules. For already committed work, repair only DUE failures. Report BYPASSED failures and open findings without reopening their repair loops. Observe reports provider checks alongside automatic validation. A local completion never substitutes for provider approval.

## Requested Git operations

An explicit request to commit or push authorizes that operation once its required checks pass. Do not ask for a second commit/push confirmation, offer an unrequested commit/push, or end with an offer to perform the already requested operation. A commit request does not include push. Run required test and review decisions automatically; a failed gate reports the concrete blocker rather than asking to waive it. Scope ambiguities and destructive actions outside the request still need resolution. Native host permission prompts are separate from this skill.

## Quick Summary

**Goal:** Drive authorized work to a ready-to-merge PR with whole-branch changes review, current local test evidence and green CI; never ask the user whether to run tests or review, and stop with a report on a real blocker.

[Step 3.3](#step-33--work-tracking) keeps the project's tracked work current with the pull request, as the project's own work-tracking instruction says; it never gates the PR.

**Summary:**

- **Purpose:** one invocation creates a new PR, finishes the current PR, or flips a draft to ready. Invocation IS explicit authority for add/commit/push/PR operations on the selected branch — nothing more.
- **Main session, automatic checks:** read [Test and review decision policy](references/check-policy.md) before both gates and apply it to the whole branch. Never ask about tests or review: classify, decide, act and record; refresh checks automatically after CI repairs.
- **Review before commit:** every risk tier invokes `workflow-review-changes --fix-loop` over the whole branch and requires an exact commit-candidate receipt. New content invalidates evidence and is gated again.
- **Main steps:** (1) target → (2) fresh branch at the latest target → (3) stage + guard + docs sync + test decision → (4) whole-branch review decision → (5) verify final evidence → (6) `commit` skill → (7) push + create/ready PR → (8) CI loop until green → (9) mergeable check + report.

**Workflow:**

1. **Target** — base named in request → open PR's base → `pullRequest.targetBranch` (`docs/project-config.json`) → `main`.
2. **Branch** — a PR branch starts at the latest target. Already merged into target → `git switch --no-track -c <type>/<slug> origin/<target>`, no rebase. Otherwise on target or detached HEAD → new branch from HEAD. Behind the latest target and not yet pushed → stash, `git rebase origin/<target>`, pop; conflicts → `$git-conflict-resolve`. Already pushed → not updated here; it takes the target only when Step 9 finds it conflicting or behind, or the user asks: by merge, or by a rebase pushed with an explicit lease when `pullRequest.pushedBranchUpdate` is `rebase` and every replayed commit is yours ([Pushed-branch update](#step-2--choose-branch)).
3. **Stage + guard** — `git add -A` minus secrets; `doc-stamp-guard.cjs --staged` unstages stamp-only churn. Then update the project's tracked work in the PR (Step 3.3) and sync docs over the PR's changes (Step 3.4: `$docs-manager --mode=update`, then the docs-staleness check) before the test decision.
4. **Review decision** — classify the whole branch and run the selected review under the shared decision policy, without asking; full branch scope and exact-candidate receipts remain mandatory.
5. **Final evidence** — refresh affected checks/receipts after edits under the same policy; a blocker stops the run with a report.
6. **Commit** — via `commit`, with the required teaching message (Step 6) plus the recorded decisions, current evidence and receipt, so its gates reuse them instead of repeating the work.
7. **Push + PR** — verify the committed head, push it, then create or update the PR and mark it Ready.
8. **CI loop** — wait; failure → evidence → root cause → fix → review → commit → Step 7 → wait again, until all green.
9. **Mergeable** — not draft, no conflicts, `mergeStateStatus` clean (or blocked only by human review); report.

**Key Rules:**

- MUST ATTENTION run inline in the main session; NEVER hand the whole task to a sub-agent — why: the review fix-loop owns its convergence loop only in the main session.
- MUST ATTENTION apply the shared decision policy and never ask the user whether to run tests or review: classify the whole branch, decide, act and record. Never fabricate a user answer or a passed result.
- MUST ATTENTION commit only a candidate covered by a review receipt or a skip receipt. Require `workflow-review-changes --fix-loop` for the whole staged branch. Record a review skip only on an explicit user instruction and report skipped gates truthfully.
- MUST ATTENTION every content commit this skill creates carries the teaching body in Step 6 — summary first, then what changed, why, and how it works — written for a junior developer with no knowledge of this project or its domain, with terms defined and one concrete example when the effect is observable — why: the commit message is the change's permanent explanation, and a reader who was not in the room must be able to learn from it. The PR body in Step 7 follows its own reader-first structure (Step 7, item 5) for a non-technical reader as well as a junior developer. An administrative commit (the empty review-bypass commit from Step 4) and a clean integration merge carry only a one-line purpose plus their required trailers.
- MUST ATTENTION review the WHOLE branch: scope is always the staged branch candidate against its merge-base (the total diff that will merge into the target), never the latest commit or the current changes alone — why: a defect introduced in an earlier commit of the branch ships in the PR exactly like one in the last commit.
- NEVER merge the PR, enable auto-merge, push to the target branch, use a plain force-push (`--force`, `-f`, `+<refspec>`), amend a pushed commit, or run a destructive git command. Rebase a pushed commit only under `pullRequest.pushedBranchUpdate: "rebase"` with every **Pushed-branch update** condition met (Step 2), pushing with the explicit lease; otherwise rebase only commits no remote ref contains (Step 2's never-pushed test) and resolve drift on a pushed branch with `git merge --no-commit` + `$git-conflict-resolve`, then review and commit through the `commit` skill.
- MUST ATTENTION the required review runs `$test-review` on the whole branch in every round: coverage of each changed behavior per test layer, test quality and flaky patterns, and spec ↔ tests ↔ code sync. Record its final `Test review:` and `Spec sync:` lines in the PR body (Step 7); its gaps and drift are review findings, fixed or accepted by the user with an owner, never dropped.
- MUST ATTENTION run `$docs-manager --mode=update` over the PR's changes (branch plus local) on every run, before review and commit, and pass `node .claude/scripts/docs-staleness-check.cjs` before opening or readying the PR (Step 3.4). Bypass the check only when the user explicitly asks, and record their reason in the PR body.
- Work tracking (Step 3.3): keep the project's tracked work current in the PR, as the project's own instruction says. It is never a gate, and the instruction, not this skill, owns its rules.
- An automatic test skip or an explicit user-requested skip waives only that local gate for the named candidate. Review never skips automatically. NEVER weaken/delete tests or checks, bypass required CI, or describe skipped work as passed.

**Be skeptical. Apply critical thinking, sequential thinking. Every claim needs traced proof, confidence percentages (Idea should be more than 80%).**

## Contents

- [Requested Git operations](#requested-git-operations)
- [Quick Summary](#quick-summary)
- [Pull Request Skill](#pull-request-skill)
- [Authority](#authority)
- [Execution — main session, automatic tests and required changes review](#execution--main-session-automatic-tests-and-required-changes-review)
- [Procedure](#procedure)
- [User Choice Contract](#user-choice-contract)
- [Related](#related)
- [Closing Reminders](#closing-reminders)

# Pull Request Skill

## Authority

Invocation IS the user's explicit request for every Git/GitHub operation below, scoped to the current repository and the PR branch it selects or creates: `add`, `commit`, `push` of that branch, branch creation and `switch`, `stash push | pop`, `rebase` of that branch's own unpushed commits (Step 2), `gh pr create | edit | ready`. With `pullRequest.pushedBranchUpdate: "rebase"` it also covers `rebase` of that branch's pushed commits onto the target and `git push --force-with-lease=<branch>:<sha>` of that branch, only when every **Pushed-branch update** condition holds. NEVER authorizes merging the PR, enabling auto-merge, pushing to the target branch, a plain force-push (`--force`, `-f`, `+<refspec>`), rewriting pushed history outside that mode, or `reset --hard` / `clean -f` / `checkout -- <path>` / `restore <path>` / `stash drop`.

## Execution — main session, automatic tests and required changes review

- Run every step in the main session. The selected review fix-loop, `commit` and `fix` run inline via the skill invocation, or, when the host refuses that call for a user-only skill, by reading the skill's SKILL.md in full and following it; their own reviewer sub-agents still fan out per their skills. — why: a review fix-loop owns its convergence loop there, and `workflow-review-changes` MUST run inline in the main session, never as a sub-agent; this session owns the whole task end to end.
- Read `references/docs-sync.md` before Step 3.4 and before Step 7 opens or readies the PR; it owns the docs sync, the docs-staleness check and its bypass.
- Read `references/check-policy.md` before Steps 3.5/4 and each CI repair; it owns the PR risk tiers, test and review decisions and their limits. Tests and review raise no user question; the [User Choice Contract](#user-choice-contract) serves genuine choices that remain. Pass the recorded decisions to `commit`.
- Finish with one report: PR URL, state, target + branch, review rounds, local test result, CI result, deferred/blocked items.

## Procedure

Write `tmp/reports/pull-request-<date>-<branch>.md` from the first step; append after each step — why: a cut-off run still leaves evidence.

### Step 1 — Resolve target branch

1. Run `git remote` + `gh auth status`. No `gh` → use GitHub MCP tools if present. Neither → branch, commit and push still work, but opening a PR or watching CI does not → stop there, report a Blocker.
2. Find an open PR for the current branch: `gh pr list --head <current-branch> --state open --json number,baseRefName,isDraft,url`.
3. Target = first that applies:
   1. Base branch the user named in the request. Open PR has a different base → retarget: `gh pr edit <n> --base <target>`.
   2. Open PR's `baseRefName` — covers finishing an existing PR.
   3. `pullRequest.targetBranch` in `docs/project-config.json`.
   4. `main`.
4. Run `git fetch --prune origin`. Base ref `R` = `origin/<target>`, falling back to local `<target>` when no remote branch exists. Neither exists → config or request wrong → Blocker. — why: pruning drops the `origin/<branch>` ref of a branch deleted after its merge, which Step 2 reads as "not pushed".

### Step 2 — Choose branch

<!-- Branch-selection safeguards: preserve these command and reachability constraints.
1. `git switch -c --no-track <name> R` FAILS with "only one reference expected": `-c` consumes the next word as the branch name. Write `git switch --no-track -c <name> R`.
2. Every "merged" test must exclude HEAD == R: a zero-commit branch cut from an up-to-date R satisfies both `--is-ancestor` and the `merge-tree` tree comparison, and would be replaced, dropping the user's branch name.
3. "No `origin/<branch>` ref" does NOT mean never pushed (a branch cut a moment ago, a detached HEAD on a pushed commit, and a branch deleted after its merge all lack one). Test the commits themselves against the remote refs.
4. `--is-ancestor` cannot see squash or rebase merges (they get new SHAs); with no `gh` (Azure DevOps Server remotes) use the `merge-tree` tree comparison.
5. `git rebase --continue` reopens the commit-message editor after a conflict; `git -c core.editor=true …` avoids it in every shell (`GIT_EDITOR=true` is POSIX-only). -->

A PR branch starts at the latest `<target>` (`R` from Step 1.4). Name for a new branch: `<type>/<slug>` — `<type>` = conventional-commit type of the work (`feat`, `fix`, …); `<slug>` = kebab-case, ≤40 chars, from the change's intent; name exists locally or on `origin` → append `-2`, `-3`, ….

1. **Merged already?** Never when `git rev-parse HEAD` equals `git rev-parse R`: that is a branch just cut from `R` (or the target itself, level with `R`), not a merged one → it falls to item 2 and stays — why: `--is-ancestor` is also true for a branch just created at `R`, and replacing it would drop the user's branch name. Otherwise yes when any of these holds:
   - `HEAD` is an ancestor of `R`: `git merge-base --is-ancestor HEAD R` succeeds (also true on a local `<target>` behind `R`, and on a named branch whose commits `R` already contains).
   - Squash or rebase merge, git-only: `git merge-tree --write-tree R HEAD` prints a tree equal to `git rev-parse R^{tree}` (git ≥ 2.38; skip this test when unsupported or when it reports conflicts) — the content is already in `R` under other SHAs, which `--is-ancestor` cannot see.
   - `gh pr list --head <branch> --base <target> --state merged --json number,headRefOid` returns a PR whose `headRefOid` equals HEAD.
   - **Yes** → `git status --short` first: a clean tree means nothing to PR — report and stop, creating no branch. Otherwise `git switch --no-track -c <name> R` (flag order matters: `-c` takes the next word as the branch name). No rebase — nothing on this branch is left to carry over.
   - **Merged PR head is a proper ancestor of HEAD** (work added after the merge; needs `gh` for `headRefOid`) → `git switch -c <name>` from HEAD, then rebase with `--onto R <headRefOid>` only when the replayed commits pass the never-pushed test of item 2; otherwise stay.
2. **Not merged** → on target or HEAD detached: `git switch -c <name>` from HEAD (pending work and local commits ahead of `R` come along; report that local `<target>` still holds them; NEVER reset it). Then judge the branch against `R`:
   - **Up to date** (`git merge-base --is-ancestor R HEAD`) → stay.
   - **Behind `R`, never pushed** → rebase onto `R`. Never pushed = no commit to replay is reachable from a remote ref: `git rev-list --count HEAD ^B --not --remotes` equals `git rev-list --count B..HEAD`, with `B` = `R` (or `headRefOid` on the `--onto` path). — why: a lookup of `origin/<branch>` by name misses a branch cut a moment ago from a pushed commit, and a detached HEAD.
   - **Behind `R`, any commit to replay pushed** → stay, no update here. Step 7.1 merges `origin/<branch>` when the remote branch moved, and Step 9 brings the branch up to date when GitHub reports it behind or conflicting, or when the user asks, through **Pushed-branch update** below — why: an update makes a new head, so updating a branch that does not need it discards proof made for its current head.
3. **Nothing to PR** — decided before any `git switch -c`, and only for a branch that is not merged (item 1 handles a merged one, whose old commits would otherwise count as "ahead"): no commits ahead of `R` + no pending changes → report and stop.

**Moving with pending work.** `git switch` refuses when a local change collides with the destination, and `git rebase` refuses a dirty tree → `git stash push --include-untracked -m "pull-request <branch>"`, switch or rebase, `git stash pop`. A `pop` conflict → `$git-conflict-resolve` (stash-apply); the entry stays in the stash list, so name its ref in the report. NEVER `git stash drop`.

**Rebase.** `git rebase R` (or `--onto` above) on the unpushed branch only, or on a pushed one under **Pushed-branch update** `rebase` mode below. A conflict → `$git-conflict-resolve`, `git add` the resolved paths, `git -c core.editor=true rebase --continue` (keeps the original message without opening an editor in a non-interactive run; works in every shell). A conflict whose intent is unclear → `git rebase --abort`, restore the stash, **Blocker**. Step 4 reviews the rebased branch as a whole, resolved hunks called out — why: replayed commits are new commits made outside the `commit` skill, and only the whole-branch review vouches for them.

**Pushed-branch update.** `pullRequest.pushedBranchUpdate` in `docs/project-config.json` decides how a branch whose commits are already pushed takes the latest target when Step 9 finds it behind or conflicting, or the user asks for that update. It decides only how, never when:

- `merge` (default) — never rebase a pushed commit; the target comes in by merge (Step 9) — why: no history a collaborator already holds is rewritten.
- `rebase` — rebase onto `R` with the **Rebase** procedure above and push with an explicit lease, only when all three hold; otherwise use `merge`:
  1. Every commit to replay is the current user's: `git log --format=%ae R..HEAD` prints only `git config user.email` — why: rebasing a co-author's commits changes SHAs they already hold.
  2. The local branch contains the remote branch: after `git fetch origin <branch>`, `git merge-base --is-ancestor origin/<branch> HEAD` succeeds — why: a rebase from a stale local branch would push over commits it never saw.
  3. The branch is the PR branch, never the target.

  Record `S` = `git rev-parse origin/<branch>` before the rebase. After Step 4 has reviewed the rebased branch, use the explicit-lease push in Step 7.1 with that recorded SHA. Never a plain `--force` / `-f` or a `+<refspec>`.

### Step 3 — Stage and guard pending changes

1. `git status`, then `git add -A` — the user asked for all staged + unstaged work to be committed. Leave out secret-like files (`.env*`, keys, credential files) via `git restore --staged -- <path>`; list them in the report.
2. `node .claude/hooks/lib/doc-stamp-guard.cjs --staged`. Exit `3` → `git restore --staged -- <paths>` for the stamp-only files; leave them in the working tree. NEVER revert the working tree.
3. **Review candidate.** The staged tree defines what the PR will publish, including all prior branch commits. Keep excluded paths unstaged. Stage only authorized review repairs and rerun the guards before the next snapshot.

### Step 3.3 — Work tracking

Keep the project's tracked work current with this pull request: it is how the team sees what is being done. When the project's root instructions (`CLAUDE.md` or `AGENTS.md`) point to a work-tracking instruction, add, update or close the work this PR does, in the PR itself, as that instruction says; the instruction, not this skill, owns the rules. Tracker edits are candidate changes and go through Steps 3.5–4 with the rest of the diff. No instruction → skip silently. It never gates or delays Steps 3.5–9.

Report one line: `Work tracking:` updated `<ids>` · added `<id>` · no instruction.

### Step 3.4 — Docs sync

Start the parallel batch in [automatic-validation.md](references/automatic-validation.md) including Step 4 readers. Steps 3.4–4 share one review round. Gather docs findings alongside the other reviews. Apply the following updates after all readers return and before the final clean review.

On every run, whatever the risk tier, run `$docs-manager --mode=update` over the pull request's changes: the branch since its merge base with `origin/<target>` plus staged, unstaged and untracked files ([references/docs-sync.md](references/docs-sync.md) §1). Its doc edits are candidate changes and go through Steps 3.5–4 with the rest of the diff. Then run `node .claude/scripts/docs-staleness-check.cjs --base=origin/<target>`: exit 1 names each impacted doc the change did not update and the fix, and is resolved by updating the doc, never by editing the check; exit 2 is a **Blocker**. Only the user's explicit request bypasses it (`--bypass-reason`, §3), and the PR body records that line.

Report one line: `Docs sync:` updated `<docs>` · verified fresh `<docs>` · check PASS, or the bypass line.

### Step 3.5 — Resolve local test decision

Apply the shared decision policy → **Decide tests** to the whole branch and act without asking the user. Plan only here. Discover targeted, affected and local commands. Execute in Step 5 after all reviews and fixes, and resolve every failure at its owning layer until all pass.

When the project configures verify commands (`node .claude/hooks/lib/verify-receipt.cjs plan`) and `reviewGate.verify` is not `off`, the verify run is part of this decision and is never skipped as really small: its `verify`/`affected` scope and time budgets keep it bounded. Reuse only a current `PASS` receipt for the same tree (`verify-receipt.cjs check`); otherwise run it in the final local lane and prune now-passing baseline entries before Step 4 repeats on any resulting edit, as `.claude/skills/commit/references/verify-receipt.md` describes.

Missing commands or a blocked required lane are unavailable, never passed: that is a **Blocker**, not a skip. Failures require root-cause fixes and refreshed evidence. A local skip never disables CI or project Ready gates.

### Step 4 — Resolve review of the whole branch

**Review scope invariant.** Review the total branch contribution: all branch commits plus pending staged changes, measured from the merge-base with the PR target. Pass `--target=branch --base=<base-ref> --staged` on every live PR review, including an existing PR with no pending edits. Fetch and resolve its actual PR base first. Use the snapshot's merge-base with `git diff --cached <merge-base>` to review the exact candidate, including file modes and deletions. Record the base ref, merge-base SHA, branch commit count and staged branch diff summary. Exclude intentionally unstaged work.

Apply [the decision policy](references/check-policy.md) and act without asking the user. Run `node .claude/scripts/lib/commit-review-policy.cjs --operation=pull-request --risk=<actual-tier>` from the requested checkout. Every PR risk tier runs `$workflow-review-changes --fix-loop`, with at most ten review rounds over the whole scope. Invoke the selected skill on every PR run. That review runs `$test-review` on the whole branch in every round (`SYNC:test-review-gate`). Keep the final round's `Test review:` and `Spec sync:` lines for the PR body. Matching current evidence may be reused inside that invocation when scope and candidate match.

**One review coordinator.** Invoke `$workflow-review-changes --fix-loop --target=branch --base=<base-ref> --staged` inline through the active host's skill mechanism as a required nested workflow. The workflow runs its registered `changes-review` child with `--loop-owner=caller`, follows its [one-time steps and rerun rules](../workflow-review-changes/SKILL.md#fix-and-fresh-review), syncs affected docs and issues the `workflow-review-changes` receipt. Pass `--tests=defer` when the PR's named verifier owns execution. Every automatic PR run assigns that responsibility to Step 5, including any project-required final-head verification. Static test review still runs in every round.

Carry the workflow's final `Harness opportunities:` result into the PR review evidence. Summarize any candidate or deferral with its owner and next action. When the project has an approved affected-scope check, retain its normal verification owner and record the checked revision, scope and result alongside any required full proof. Discovery and draft evidence do not authorize activation or publication beyond the requested PR operation.

**Review gate (`reviewGate.mode: enforce`).** The hook refuses a non-draft `gh pr create` and `gh pr ready` unless the committed head has a whole-branch receipt, so use the staged branch receipt from Step 4 and commit everything it reviewed (the gate compares the receipt with the committed head; a later commit needs a fresh review). A review receipt counts only when its review skill actually ran; never mint one by hand. An explicit user-requested skip records `--kind=skip` over the same branch snapshot.

**Review status (`reviewGate.status.enabled`).** CI requires a commit status that only a whole-branch review receipt or a committed review bypass can publish (Step 7, item 6), so use the staged branch receipt from Step 4 regardless of `reviewGate.mode`. A `skip` receipt does not satisfy the status; every risk tier already requires an actual review skill call. Commit a review bypass only when the user asked to skip the review: an empty commit, last on the branch, whose final message paragraph holds the trailers `Review-Bypass: true`, `Review-Bypass-Reason: <the user's reason, 10-500 characters>`, `Review-Bypass-PR: <n>` and `Review-Bypass-Parent: <full parent SHA>` (`.claude/docs/configuration/README.md` → Review status). It needs the PR number, so open the PR first.

- **Only when the user explicitly asks to skip:** record the whole-branch scope proof and `Review: skipped by user`; this is not a successful review. If a commit is needed, follow `references/check-policy.md` → `snapshot` + `issue --kind=skip` using the exact prepared commit descriptor. Never mint a review receipt for skipped work. With no pending commit, record the branch-scope skip in the PR report; no commit receipt is needed.
- A partial review NEVER satisfies this gate, and no risk tier permits an automatic skip. The invoked skill may reuse an existing full review under the shared decision policy only when the evidence matches this exact candidate and whole-branch scope. A skip covers only the unchanged candidate and scope it was recorded for; changed content is classified and gated again.
- **Integration-merge scope** (uncommitted merge from Step 7.1 or Step 9): use the staged branch snapshot with the pending merge parents included in the merge-base calculation. Resolve conflicts and stage the result before taking the snapshot. Review the diff against that snapshot's merge-base and call out conflict resolutions. This scopes the review to the contribution the completed merge will publish.
- Fix-loop escalates (ten-round cap spent with MEDIUM+ open, blockers not shrinking, blockers increasing, ambiguous intent) → **Blocker**. No commit proceeds without a qualifying receipt. A failed review is not a skip: never mint one to get past it. Hand back per the Blocker rule in the [User Choice Contract](#user-choice-contract), listing the open findings.

### Step 5 — Verify final evidence and decisions

Follow [automatic validation](references/automatic-validation.md) through completion. Execute targeted and affected tests in parallel on the settled candidate, then local validation alone. Join business and applicable UI evidence, including opened screenshots and logs. Use the same verified results for the following checks.

Check that test evidence/decision and whole-branch review evidence/decision cover the final scope and exact commit candidate. Edits, review fixes and merges invalidate affected evidence: classify again, then refresh checks and full-scope review automatically under the shared decision policy. A prior skip never transfers to changed content. Required loops keep their caps and blocker rules.

Run the project's approved affected-scope harness command for the pinned PR candidate through the named verifier, or reuse current evidence when that verifier already covered the same checks and target. If the checkout differs from the staged candidate, use the project's exact-snapshot verifier or defer to the clean committed head before Ready. Record missing required proof as unavailable. If the project has no affected command, follow its existing verification policy and record that applicability result.

Confirm the [Step 3.3](#step-33--work-tracking) tracker edits are in the candidate being published. Run the docs-staleness check on the final candidate ([Step 3.4](#step-34--docs-sync)); a review fix that changed files needs the docs sync again first. Required project gates remain blockers.

### Step 6 — Commit via `commit` skill

Invoke `commit` over the staged candidate with the recorded risk tier, test decision and evidence, whole-branch review proof and matching exact-candidate receipt. Its gates reuse that current evidence instead of repeating the work, and ask nothing. Use the project’s commit-message conventions. Never use a raw `git commit` or `--no-verify`.

**Required teaching commit message.** The content commit this run creates for the PR must teach the PR's change to a junior developer who knows general programming but nothing about this project or its domain. Follow the shape in [the commit message guide](../commit/references/message-guide.md) and the same summary → detail contract as the PR body. Keep the subject a concise conventional line (`type(scope): summary`, ≤72 characters) and put the explanation in the body, **summary first**, then under three plain labels:

- **What changed** — the before → after in plain words, including the effect a user or developer can observe.
- **Why** — the problem, who hit it, and what went wrong or stayed expensive without this change.
- **How it works** — the parts of the change in the order a reader meets them, how they connect, and why this approach was chosen.

Write for zero prior knowledge: define each project, business and technical term, acronym and component the reader needs, the first time it appears, and name the key files with what each one does; use short sentences and one concrete before/after example (a command, a screen or a snippet) whenever the change has an observable effect; never assume the reader knows the architecture, the business domain or the ticket. Explain the whole PR change, not just the staged diff, and keep its terms and claims consistent with the PR body (Step 7, item 5). Aim for a few short paragraphs — long enough to teach, short enough to read in one sitting. The test: a junior developer who has never seen this repository can explain the change back after one read, and a non-technical reader can follow the summary, problem and observable effect. Pass this body to `commit` as required content; the project's required trailers still follow it. A follow-up CI-repair or conflict-resolution commit explains that repair the same way and points back to the PR's main commit instead of repeating the full explanation. An administrative commit — the empty review-bypass commit from Step 4 — and a clean integration merge (Steps 7.1 and 9) carry only a one-line purpose plus their required trailers, because they introduce no change of their own to teach.

### Step 7 — Push and open PR

#### Affected-scope verification

Before push, Create or Ready require `node .claude/scripts/pr-validation.cjs check <base-ref>` with the current evidence array on stdin. Include each result and its evidence or explicit exception in the PR body. Re-plan after any scope change.

Complete any affected-scope verification deferred in Step 5 before publishing or marking Ready. Apply this gate to the current head before every push and Ready transition. Run the approved check on the exact clean committed head through the named verifier, or reuse current proof covering the same checks and candidate. Use an isolated checkout of that head if unrelated working changes prevent exact verification. Missing required affected proof blocks publication or the Ready transition.

1. Run [affected-scope verification](#affected-scope-verification), then `git push -u origin <branch>`. After a rebase of pushed commits (**Pushed-branch update**), use `git push --force-with-lease=<branch>:<S> origin <branch>` with the literal SHA recorded in Step 2. A refused lease is a **Blocker**. Name the new remote commits, keep the local rebased branch, and never retry with a weaker push. The explicit SHA protects commits pushed after the check and satisfies the destructive-git guard's literal operand rule. Ordinary push rejected because the remote branch moved → `git pull --no-rebase --no-commit origin <branch>` so the merge result stays uncommitted, resolve conflicts via `$git-conflict-resolve`, review it (Step 4, integration-merge scope), commit via Step 6, then restart Step 7.1 on the new head. NEVER force-push past this rejection — why: a merge commit created outside the `commit` skill skips the receipt-bound review.
2. **Docs-staleness check** → right before creating or readying the PR, run `node .claude/scripts/docs-staleness-check.cjs --base=origin/<target>` once more; it must pass, or carry the user's recorded bypass ([references/docs-sync.md](references/docs-sync.md) §2–3). Re-run it after every CI-repair commit in Step 8.
3. **No open PR** → `gh pr create --base <target> --head <branch> --title "<conventional title>" --body-file <file>`. No `--draft`.
4. **Open PR** → `gh pr edit <n> --body-file <file>`; draft → `gh pr ready` from the PR branch (no number: `gh` resolves the branch's PR, and under `reviewGate.mode: enforce` the gate accepts only the checked-out branch's PR).
5. **PR body** — a reader-first description that explains the branch, then the required evidence lines. Use `--body-file`; never paste a raw diff. The description follows a **summary → detail** structure and serves a non-technical reader as well as a junior developer who has never seen this repository:

   - **Summary / what this PR does** — 2–4 sentences: the change, the reader-visible outcome, and the single most important thing to know. State any breaking change or required action in one sentence here, or name the section that carries it; a reader who stops here must not miss work they must do.
   - **Why** — the problem, who hit it, the cost of leaving it, and the issue/ticket link when one exists. Explain terms before using them.
   - **What changed** — grouped by reader goal or affected workflow, not by commit; for each group give before → after and mark user-visible versus internal work. Name the observable effect (screen, command, API response, behavior), not the file list.
   - **How it works** — a short walking tour in reading order: the key parts, how they connect, the important design choice and the rejected alternative when it matters. A junior developer must be able to follow it without opening the code; link to the key files instead of pasting them.
   - **Example / how to verify** — one concrete before/after example (command, screen path, request/response or snippet) with the expected result, plus the shortest steps a reviewer can run.
   - **Reading paths** — label what to read for a 30-second summary, a 5-minute understanding and a full deep dive (use anchors or a short bullet list); a summary-only reader must not need the evidence sections.
   - **Risk, compatibility and migration** — breaking changes, rollout or rollback notes, data/schema/config impact, and the exact action a user or deployer must take. `None` is a valid, explicit answer.
   - **Terms** — define any project, business or technical term, acronym or component used above; link the detailed definition when one exists.
   - **Reviewer guide** — where to look first, what to scrutinize, what is intentionally out of scope, and any known gap or follow-up.

   Then append the `Docs sync` line (docs updated, docs verified fresh, the docs-staleness result or `Docs staleness: bypassed at user request — <reason>`); review evidence (rounds, report path, deferred LOW findings) or the recorded review skip with its reason; local test evidence or the recorded test skip with its reason; when verify is configured, the verify receipt: its verdict, the commands it ran, new versus baselined failures, and the baseline entries remaining and pruned (or the recorded skip and its reason); the `Test review:` line (verdict per test layer, gaps with their owners) and the `Spec sync:` line from the final review round; the runtime evidence below; reviewer/attribution fields required by the project; `Fix-Origin:` field when `commit.fixOriginTrailer` is `true`; `Bug-Class:` field (the fixed bug classes, `commit/references/trailers.md`) when `commit.bugClassTrailer` is `true`.

   **PR message gate.** Before creating or updating the PR, read the body as the two intended readers. Record in the PR report and body: `PR comprehension: PASS | FAIL` plus the evidence (which reader path you checked). On FAIL, rewrite the failing section; never open or mark Ready a PR whose summary cannot be retold by a reader who was not in the room.

   **UI verification.** Classify actual UI effects from the branch and affected callers, including template, asset and configuration changes. For UI changes reconcile `$ui-design --mode=review`, the real changed-journey E2E result, and `$experience-review` of opened screenshots/logs against the candidate being published, even when no test file changed. Reuse current evidence; do not rerun a valid final exercise just for PR formatting. Pipe `{ candidateTree, uiChange: true, surfaceIds, records }` into `node .claude/scripts/lib/experience-verification.cjs ui-evidence` (Node built-ins only; probe with `node --version`). Read `.claude/docs/configuration/experience-verification.md` for input/bounds. Include the three lens statuses and checked scope in the PR body as `UI verification: source=<status>; E2E=<status>; experience=<status>; scope=<checked scope>`. `COMPLETE` means structural runtime metadata, never design approval or human acceptance. Unavailable proof may hand off as **UI verification: UNVERIFIED**, naming attempted check, missing proof, reason and next owner; it is not `skippedByUser` and requires no bypass question. Known failed checks, blocking UI defects and stricter readiness gates remain blocking. For no UI effects record evidence-backed N/A in the local report.

   **Runtime evidence.** Decide whether the branch changes an observable surface: a UI, API, CLI or service output that a user or client sees (docs, tests, configuration with no visible effect and internal refactors do not). Pipe `{ candidateTree, observableChange, reason, records, attached }` into `node .claude/scripts/lib/experience-verification.cjs pr-evidence`, where `candidateTree` is the Step 4 snapshot's `candidateTree` and `records` is the `evidence-records.json` array beside this branch's latest `experience-review` report. That review snapshots the whole working tree, so untracked or intentionally unstaged files give it a different tree than the staged candidate; its evidence then counts as stale. Paste its `markdown` into the body unchanged: the surfaces, statuses, judgments, BLOCKING count, acceptance status and feature-map entries of the review whose tree matches the candidate, or `No runtime evidence: <reason>` when that review is missing, stale or invalid. An observable change never omits the section, and the body never links `tmp/` or a capture path; a change with no observable surface gets no section. **Explicit skip:** only when the user explicitly asks to skip or bypass runtime evidence for this pull request, pass their reason as `skippedByUser`; the section then reads `Runtime evidence: skipped at the user's request — <reason>` and no media question follows. Never skip on your own judgment.

   **Media needs a per-PR yes.** When `attachable` lists captures (only read and redacted screenshots or video), ask once whether to attach them to this PR. On a yes, render again with those paths in `attached`, update the body, then attach each file with `gh pr edit <n> --attach '<path>#<alt text>'` and check the exit status; re-render with only the uploaded files when some fail. A no, a host without attachments or a failed upload leaves the captures local-only, and the body says so. No setting replaces the question.
6. **Review status** (`reviewGate.status.enabled` only) → after every push of a new head, from this checkout: `node .claude/hooks/lib/review-receipt.cjs publish-status --pr=<n>`. GitHub keeps statuses per commit, so a push from Step 8 or Step 9 publishes again. A refusal posts nothing and names the cause. If the local and remote heads differ, use Step 7.1, including its review and commit path for remote divergence, then publish the verified head. If the receipt is missing, run Step 4 over the whole branch, commit any staged fixes via Step 6, and return to Step 7.1 before retrying publication. Never commit a review bypass to get past a refusal unless the user asked to skip the review.

### Step 8 — CI loop: wait, fix, repeat until green

1. **Wait:** `gh pr checks <n> --watch --interval 30`. Wait would outlast the host tool timeout → run it in the background or re-run it. NEVER sleep in the foreground past the timeout. Then read the final state: `gh pr checks <n> --json name,state,bucket,link,workflow`.
2. **No checks yet:** checks register late after a push → keep polling up to ~5 minutes. Still none + `gh pr view <n> --json statusCheckRollup` empty → the repository runs no CI on this PR; record `CI: none configured`, go to Step 9.
3. **All `pass` / `skipping`** → Step 9.
4. **Any `fail` / `cancel`** → per failed check:
   1. Read the evidence. GitHub Actions → `gh run view <run-id> --log-failed` (run id in the check `link`). Other providers → the check's link or description.
   2. Test the environment hypothesis before blaming code. Log names an infrastructure cause (runner lost, registry/network timeout, quota) → **one** rerun: `gh run rerun <run-id> --failed`. Second infrastructure failure → Blocker. NEVER rerun to fish for green.
   3. Otherwise `$fix --target=ci`: trace the root cause backward from the failing log, fix at the owning layer — a stale test included, only once adjudicated TEST-WRONG. NEVER skip, delete, or weaken a check or test to get green.
   4. **Gate the repair without a question.** Apply `references/check-policy.md` to the repair and the whole branch. Stage and guard authorized repair paths as in Step 3, preserving existing exclusions. Repeat Steps 3.4–3.5 and run Step 4 over the whole staged branch candidate with the parallel reviews and refresh the exact-candidate receipt. Automatically run affected local checks alongside targeted tests, then finish local validation. Follow Step 5 → `commit` (Step 6) → Step 7.1 on the repair head. Refresh the PR evidence and publish the review status as applicable in Step 7. A repair that adds a High signal (security, data, contract or deployment risk) raises the risk tier for test planning. The same required review runs again. A previous Skip does not authorize skipping repair checks.
5. Loop to step 1. No attempt cap while each attempt removes a failure or changes its cause. **Blocker** when the same failure signature survives 3 attempts addressing different causes, or the fix needs something outside the repository (secret, permission, runner/service setup, product decision).

### Step 9 — Ready to merge

After the last CI/merge repair, confirm the [Step 3.3](#step-33--work-tracking) tracker edits still match the final diff, and carry known gaps into the final report.

Read `gh pr view <n> --json isDraft,mergeable,mergeStateStatus,reviewDecision,statusCheckRollup`.

| State                                                                                               | Action                                                                                                                                                     |
| --------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `isDraft: true`                                                                                     | Run [affected-scope verification](#affected-scope-verification), then run `gh pr ready` from the PR branch. |
| `mergeable: CONFLICTING`, or `mergeStateStatus: DIRTY` / `BEHIND` (base requires up-to-date branches) | **Pushed-branch update** `rebase` mode with every condition met (Step 2) → rebase onto `origin/<target>`, resolve conflicts with `$git-conflict-resolve`, review the rebased branch (Step 4, whole-branch scope), then Step 7.1 on the rebased head. Otherwise run `git merge --no-ff --no-commit origin/<target>` (no rebase). Resolve conflicts with `$git-conflict-resolve`, review the uncommitted result (Step 4, integration-merge scope), commit via Step 6, then Step 7.1 on the merge head. In both cases refresh the PR evidence and publish the review status as applicable in Step 7, then repeat Step 8. |
| `mergeStateStatus: BLOCKED` with no human-review cause | Run `gh pr checks <n> --required`. Required check pending or not yet reported → back to Step 8 and wait; still missing after the Step 8.2 grace period → Blocker naming the check. Other branch rule → Blocker naming it. |
| `mergeStateStatus: UNSTABLE` | A non-required check is failing → Step 8.4 (every check must pass). |
| `mergeable: UNKNOWN`                                                                                | GitHub is still computing it. Read the state again after a short wait.                                                                                     |
| `reviewDecision: REVIEW_REQUIRED` / `CHANGES_REQUESTED`                                             | Only a human can clear this. Report it as outstanding, not as a failure of this run.                                                                       |

Reapply [affected-scope verification](#affected-scope-verification) to the current head before the final status report.

**Done** = not draft · `mergeable: MERGEABLE` · `mergeStateStatus` `CLEAN` or `HAS_HOOKS` — or `BLOCKED` solely by a `reviewDecision` of `REVIEW_REQUIRED` / `CHANGES_REQUESTED` — · every check `pass`/`skipping` (or `CI: none configured`) · full-scope review receipt or a recorded review skip (explicitly user-requested) · local tests green, or skipped or not applicable under the decision policy for the final candidate · PR body carries the reader-first description and `PR comprehension: PASS`. Report skips prominently; they do not mean passed. NEVER merge — stop at ready.

## User Choice Contract

Test and review decisions are automatic under `references/check-policy.md` and raise no question. This contract governs the genuine user choices that remain: any question a called skill owns.

**Deliver the question before waiting.** For every such choice, invoke the available native ask-user question tool with the actual question and selectable options. A statement such as “waiting for your choice” or “STOP” does not display a question and cannot satisfy this step. Use the tool's exposed schema; do not merely name the tool in prose.

- **Claude Code:** call `ask user question tool`.
- **Codex:** call the available ask-user question tool, such as `functions.request_user_input_async` in Default mode. Use `request_user_input` only when its tool contract and the current mode permit this kind of question; do not switch to Plan mode just to ask for confirmation. Discover the available equivalent rather than assuming a tool name exists.
- **OpenCode:** call its native `question` tool.
- **Option limits:** preserve every applicable choice. If the tool limits option count, split into sequential questions; never drop Skip from a question that offers it.
- **Asynchronous delivery:** a tool acknowledgement means the question was posted, not answered. Record the question, candidate/scope and status `pending` in the PR report, pause dependent steps, and wait for the human reply. Preselection, silence and elapsed time are not consent. Resume only the answered branch; retain a pending question across compaction/resume without treating it as answered or posting duplicates.
- **Unavailable tool:** if no permitted question tool exists, visibly present the exact question and numbered choices in the response, explain the tool limitation, and wait for an explicit reply. Never end with only a status statement. This fallback applies only after checking the active host's capabilities; when a permitted tool is available, call it.

This PR skill uses `references/check-policy.md`, independently of `portability.skillAutoTrigger` and workflow routing mode. General autonomy does not authorize additional Git operations.

- **Tests:** run automatically after review. Reuse current evidence or document proven non-applicability. Size alone never waives execution.
- **Review:** every PR runs `$workflow-review-changes --fix-loop`, with ten review rounds at most over the whole branch. The workflow runs its `changes-review` child for correctness and rationale, with applicable specialists and the test review gate.
- **Receipt:** an exact-candidate review or skip receipt remains mandatory for changed commits. Mint a skip receipt only on the user's explicit request, never after a failed or non-converged review.
- **Later changes:** classify again, then refresh evidence/receipts. Preserve the recorded decisions, scope and pending questions across compaction/resume and delegated briefs.
- **User instructions:** an explicit request to skip, run or choose a specific check overrides the automatic choice for the scope it names and is recorded as the user's decision.
- **Other questions:** honor called skills' own gates and caps; this policy removes the test and review questions, not missing-input or native-permission blockers.
- **CI:** a local skip never waives required checks, human approval or project Ready rules.

A **Blocker** ends the run. Pending user choices pause only dependent steps. If blocked, list evidence and options; keep/create a draft PR only when pushed commits and project authority permit it. Otherwise report with pending work uncommitted. Never fabricate a receipt, and never push content whose gate neither passed nor was validly skipped.

## Related

- `commit` — the only commit path; it routes pull-request requests here.
- `workflow-review-changes` — the required whole-branch fix loop. It runs `changes-review` for correctness and `why-review` for rationale through that child, plus the workflow's `test-review` gate.
- `test-review` — test coverage per layer, test quality and spec ↔ tests ↔ code sync for the branch; the source of the `Test review:` and `Spec sync:` lines.
- `fix` — `--target=ci` diagnoses and fixes CI failures.
- `git-conflict-resolve` — resolves merge conflicts with the target branch.
- `docs-manager` — `--mode=update` syncs docs over the PR's changes (Step 3.4); `.claude/scripts/docs-staleness-check.cjs` checks the result.

---

> **[IMPORTANT]** Use todo tracking to break ALL work into small tasks BEFORE starting — one per procedure step, plus a final review task.

<!-- PROTOCOL-GUIDES:START -->

> **Protocol guides** — Apply each protocol only when its read-when condition holds. If a protocol's text is not in your context, read its file below before you act on it.

- `environment-fault-hypothesis` — Weigh the environment as a competing cause, with a named discriminator; judging a bug report, failing test, error or unexpected output → .claude/skills/shared/protocols/environment-fault-hypothesis.md
- `root-cause-debugging` — Systematic root-cause debugging, never guess-and-check; debugging a failure → .claude/skills/shared/protocols/root-cause-debugging.md
- `test-review-gate` — Every review of a change reviews its tests per layer through one owner; reviewing a change, a branch, a pull request or a commit, or the tests of one → .claude/skills/shared/protocols/test-review-gate.md

- `experience-acceptance-contract` — Review and evidence contract for a user-facing or observable surface; a change creates or changes a user-facing or observable surface → .claude/skills/shared/protocols/experience-acceptance-contract.md

<!-- PROTOCOL-GUIDES:END -->

<!-- SYNC:test-review-gate:reminder -->

**IMPORTANT MUST ATTENTION** every review of a change runs `$test-review` on the whole target — static, `N/A` with the inspected paths when nothing testable changed: a per-layer coverage matrix of each changed behavior (unit, integration, E2E, performance, seed data and, for a feature that calls a model, evals; applicable only from evidence), each layer judged by its one owner's review mode, every covering test naming its intent and the break it catches, flaky patterns fixed at their cause (never a retry, skip or longer timeout), and spec ↔ tests ↔ code triangulated. An untested changed behavior is HIGH, and so is a flaky pattern in a new or changed test or in the only proof of a changed behavior.

<!-- /SYNC:test-review-gate:reminder -->

<!-- SYNC:environment-fault-hypothesis:reminder -->

**MUST ATTENTION** environment-fault gate: a bug, failed test, error, or odd output is NOT proof of a code defect. Sweep environment preconditions (versions, deps/install state, config & env vars, services, ports/network/clock, permissions, leftover state) and resource/transience suspects (RAM, CPU, disk, handles, network, timeouts) as a competing hypothesis, cite the discriminator you ran, and fix an environment cause in the environment — never by editing code or weakening a test. "Flaky" is a symptom, not a verdict.

<!-- /SYNC:environment-fault-hypothesis:reminder -->

## Closing Reminders

**IMPORTANT MUST ATTENTION Goal:** Drive authorized work to a ready-to-merge PR with whole-branch changes review, current local test evidence and green CI; never ask the user whether to run tests or review, and stop with a report on a real blocker.

- **MUST ATTENTION — MAIN STEPS IN ORDER:** (1) target: request → open PR base → `pullRequest.targetBranch` → `main` · (2) branch: merged → new branch at latest target; unpushed + behind → rebase (stash, `$git-conflict-resolve`); pushed → updated only at Step 9 or on request: merged, or rebased with the explicit lease under `pullRequest.pushedBranchUpdate: "rebase"` · (3) stage + guard · (3.4) docs sync: `$docs-manager --mode=update` + docs-staleness check · (3.5) test decision · (4) whole-branch review decision · (5) verify final evidence · (6) `commit` skill with the teaching message · (7) push + create/ready PR · (8) CI loop until green · (9) mergeable check + report.
- **MUST ATTENTION — DECIDE, NEVER ASK:** use `references/check-policy.md` over the whole branch. Reuse current passing evidence or execute the applicable lanes in order. Every PR runs `$workflow-review-changes --fix-loop` with at most ten review rounds. Honor explicit user instructions and stop and report on a blocker.
- **MUST ATTENTION — REVIEW BEFORE COMMIT:** fresh evidence and exact-candidate receipts remain required after edits. Old verified evidence and an old skip cannot cover new content. No automatic review skip at any risk tier; never convert a failed review into a skip.
- **MUST ATTENTION — REVIEW THE TOTAL BRANCH DIFF:** review every round against the merge-base in the staged branch snapshot, including all branch commits and the pending staged edits.
- **MUST ATTENTION — TEACHING MESSAGES:** the content commit follows `commit/references/message-guide.md` (summary first, then What changed / Why / How it works, terms defined, one concrete example), and the PR body follows the reader-first summary → why → what changed → how → example → reading paths structure for a non-technical reader and a junior developer; record `PR comprehension: PASS` before Ready.
- **MUST ATTENTION — TEST REVIEW AND SPEC SYNC:** every review round runs `$test-review` on the whole branch; the PR body records its `Test review:` and `Spec sync:` lines, and an open test gap or spec drift blocks Ready unless the user accepted it with an owner.
- **MUST ATTENTION — DOCS SYNC (Step 3.4):** every run syncs docs over the PR's changes with `$docs-manager --mode=update` and passes the docs-staleness check before opening or readying the PR; only the user's explicit request bypasses it, recorded in the PR body.
- **MUST ATTENTION — WORK TRACKING (Step 3.3):** update the project's tracked work inside this PR, as its own instruction says; no instruction → silent skip; never block the PR on it.
- **MUST ATTENTION — CI FIXES:** root cause first, environment hypothesis included; one rerun only for a named infrastructure cause. NEVER weaken, skip or delete a test or check.
- **NEVER** merge, enable auto-merge, push to the target branch, use a plain force-push, rewrite pushed history outside `pullRequest.pushedBranchUpdate: "rebase"` and its conditions, or run a destructive git command — stop at ready to merge.
- **Blocker** = listed blockers + report (+ draft PR only when pushed commits and PR tooling exist). NEVER commit a candidate without a matching review receipt or a valid skip receipt.
- **MUST ATTENTION** create one task per procedure step plus a final review task before starting.

**Anti-Rationalization:**

| Evasion                                                | Rebuttal                                                                                                                          |
| ------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------- |
| "Hand the whole task to a sub-agent"                   | The procedure runs in the main session. The review fix-loop must run inline there, and a sub-agent cannot own its loop.     |
| "The user will want to confirm the branch name"        | Derive the branch name and report it; test and review decisions follow the shared decision policy, with no question.                                                     |
| "Rebase the pushed branch too, then force-push"        | Only under `pullRequest.pushedBranchUpdate: "rebase"` with every **Pushed-branch update** condition met, and only with the explicit lease. Otherwise merge `origin/<branch>` (Step 7.1) or `R` (Step 9) in instead. |
| "Only the new changes need review"                     | Review the whole staged branch against the merge-base. CI-fix rounds re-review the whole branch too, including the staged repair.       |
| "CI is red because of a flaky test, rerun until green" | One rerun, and only for a named infrastructure cause. Anything else is investigated and fixed at its root.                        |
| "Mark the failing test skipped so the PR goes green"   | That forces green. Adjudicate the test, then fix the source or the stale test.                                                    |
| "The diff clearly finishes that item, mark it done"    | Mark it done only as the project's instruction says — in the PR that ships it, with that PR — never from a guess about which item the diff finishes. |
| "Checks passed, merge it"                              | The target is ready to merge, not merged. Never merge.                                                                            |
| "Commit first, review later"                           | The commit gate needs a review receipt or a valid skip receipt for the exact candidate. Resolve the decision policy and obtain current evidence; commit only that candidate. |
| "The diff explains itself; a subject line is enough"   | The commit message must teach what changed, why and how to a junior developer with no project knowledge (Step 6). Write the body. |

<!-- SYNC:experience-acceptance-contract:reminder -->

**MUST ATTENTION** UI changes require source design/UX review, real changed-journey E2E and opened final-candidate screenshots/logs, even when no E2E file changed. Plan the matrix; defer runtime to the named final verifier; reuse its exercise. Unavailable proof permits a clearly marked UNVERIFIED handoff with reason and next owner, never PASS or N/A; actual failures and stricter project gates remain blocking. Classify surfaces, poll readiness, use native waits, capture/read logs and evidence, preserve expectations and keep OBSERVED/JUDGED/HUMAN-ACCEPTED distinct. Structural `ui-evidence` completeness is not design or human approval. Runtime ERRORs are defects; warnings advisory. Never silence logs, invent measurements, upload media without consent or auto-promote baselines; ordinary tests stay model-free.

<!-- /SYNC:experience-acceptance-contract:reminder -->
