# Pull-request test and review policy

Every executable change requires targeted execution in every mode. Follow [automatic validation](automatic-validation.md) even without provider setup. Require explicit performance and security results even for docs. Keep the same parent repair budget across CI, review and E2E.

Read when preparing a PR or gating a CI repair. Decide checks automatically; record evidence, never a fabricated user answer. Project phase rules and explicit user instructions remain authoritative.

## Classify the whole branch


Inspect the **actual candidate**: its file list, `--stat` and the diff itself — for an amend the whole amended commit, for a pull request the whole staged branch against its resolved merge-base. Judge purpose, behavior, affected areas, reversibility, coverage and downstream impact. File/line counts are supporting evidence, not a safety threshold; discount generated churn only after checking its source. A series of tiny commits cannot reset risk or conceal a large change: judge earlier commits of the same task that passed on a Low-tier skip together with this candidate.

| Risk | Signals |
| --- | --- |
| **Low** | Every changed line is documentation, a comment, formatting or copy; or the change is really small. |
| **Medium** | A focused change in one module or area with a narrow regression scope: an ordinary fix or enhancement, a config value, test-only changes, skill or prompt wording. |
| **High** | Any of: cross-module or public/API contract change; auth, security, permissions or secrets; data or schema change; hooks, gates or other framework enforcement; dependency or runtime upgrade; CI trust or deployment change; UI surface; a disabled or weakened check; an ambiguous conflict resolution; a large diff. |

- Any higher-tier signal outranks every lower one — even a one-line diff. Tie or unclear → the higher tier.
- **Really small** = a few lines in one or two files, fully understood, with no High signal: a typo, comment, log or message text, doc line, or a rename with no consumer impact. A change to branching logic, a contract or data handling is not really small, whatever its size.

## Decide tests

| Situation | Action |
| --- | --- |
| The affected tests already ran and passed in this session, and nothing they cover changed since | Reuse that evidence and name its command and result. |
| No executable behavior changed and no applicable test exists | Record `Tests: not applicable` with discovery evidence. Size alone never suffices. |
| Anything else | Run the tests scoped to the change and fix-loop every failure until all pass. |

The verify runner is the exception to the skip rows. When `node .claude/hooks/lib/verify-receipt.cjs plan` lists a configured command and `reviewGate.verify` is not `off`, reuse only a current `PASS` receipt for the exact tree (`verify-receipt.cjs check`); otherwise run it. The "really small" skip predates a bounded runner: `verify`/`affected` and per-command time budgets keep the run proportionate, so size never skips it. A timeout or an uninstallable tool is `ENVIRONMENT-BLOCKED`; record it with `verify-receipt.cjs skip --reason=...`, never as passed.

Old evidence never covers new content: a run from before the last edit to the covered code, old green CI and an assertion that tests passed are not current results. Markdown skills and CI/config changes may still own contract or build checks — look for a lane before recording not applicable.

## Decide review

Run `node .claude/scripts/lib/commit-review-policy.cjs --operation=pull-request --risk=<actual-tier>`. Every PR risk tier requires `$workflow-review-changes --fix-loop`, regardless of `commit.reviewMode`. Invoke it on every PR run. The workflow owns a single review loop of at most ten rounds and runs its `changes-review` child for correctness and whole-target `why-review`, with applicable specialists and the `test-review` gate. Reuse evidence only when the whole-branch scope and final candidate match. A commit-only review covers its commit scope.

The PR coordinator captures `--target=branch --base=<base-ref> --staged` before the full review. Stage only intended work and review the entire candidate against the merge-base in that snapshot. After convergence, use `review-receipt.cjs check` with the same branch arguments to confirm the current receipt. When a commit is needed, compare the receipt's candidate tree with the exact commit-descriptor snapshot. An error is a blocker. The commit gate can accept the branch receipt when the base and candidate match its checks.

Only when the user explicitly requests a review skip, use the exact prepared descriptor:

```sh
node .claude/hooks/lib/review-receipt.cjs snapshot --target=commit-descriptor --descriptor-json='<exact descriptor>'
node .claude/hooks/lib/review-receipt.cjs issue --kind=skip --scope=full-changeset --snapshot-json='<returned snapshot JSON>' --reason='user-requested: <reason>'
```

Under `reviewGate.mode: enforce` the pull request itself is gated too. The review snapshots the staged branch with `--target=branch --base=<base-ref> --staged` before the commit; the gate then checks the committed head, which matches once everything reviewed is committed. An explicitly user-requested skip recorded after the commit snapshots `--target=branch --base=<base-ref> --committed`. Only the review skill issues a review receipt.

Under `reviewGate.status.enabled` the review snapshots the branch the same way, because `publish-status` posts the CI status only from a whole-branch review receipt or a committed review bypass. A skip receipt never publishes it: only a user's explicit skip becomes a review bypass commit.

A clean candidate needs no receipt. A changed candidate requires a matching review or eligible skip; re-check after issuing it. A skip records skipped work, never a passed review. No risk tier permits an automatic skip; only an explicit user skip is recorded as such. Never skip after a failed/non-converged review or to evade a required project check.

## Stop and refresh boundaries

Unavailable required checks, unresolved failures, ambiguous intent or MEDIUM+ findings after ten review rounds block publication. Leave the pending candidate uncommitted and report the evidence. Changed content invalidates affected tests and review evidence; reclassify and refresh them before proceeding. Neither review evidence nor a skip waives CI, spec/test reconciliation, project gates or Git authority.
