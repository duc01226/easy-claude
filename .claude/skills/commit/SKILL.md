---
name: commit
description: '[Git] Use when asked to commit, stage and commit, or save changes. --push also pushes.'
metadata:
  instruction-profile: concise
---

1. Commit requested changes only; preserve other work. Load project configuration and matching skill overlays; never reconfirm commit/push. Follow linked tracking if present; re-stage edits before checks; never block on it.
2. Scan the exact pending commit content for secrets before committing; never commit credentials or .env files; block on findings with redacted file/line/rule evidence. Run applicable checks (verify: `references/verify-receipt.md`); reuse unchanged passing evidence; stop on a failed/unavailable required check.
3. Resolve `commit.reviewMode` via `node .claude/scripts/lib/commit-review-policy.cjs --operation=commit --risk=<low|medium|high>`; follow it (default `/commit-review --fix-loop`, at most five rounds) unless current matching review evidence exists.
4. Give the review the exact commit descriptor, paths and `"amend":true` if applicable; require a matching review receipt or policy-eligible skip via `.claude/hooks/lib/review-receipt.cjs` before committing, refresh evidence after changes.
5. Create/verify a concise conventional subject and teaching body from `references/message-guide.md`; add trailers per `references/trailers.md`. Only when `commit.fixOriginTrailer: true`, add `Fix-Origin: feedback` (requested fix), `regression` (earlier defect), or `not-applicable` (not a fix) to new commits; never reword history to add it; amend only on an explicit amend request for this task's unpushed commit; push when asked; route PRs to `/pull-request`; report.
