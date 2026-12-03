---
name: logging-monitoring
description: '[DevOps] Use when a workflow step or the user asks for setup, audit or review of logging, monitoring, observability, error reference IDs or production diagnostics. --mode=review audits read-only.'
disable-model-invocation: false
---

> Codex compatibility note:
> - Invoke `$skill-name`: load the registered `.agents/skills/<name>/SKILL.md` and execute it with Codex tools; no separate `Skill` tool or Claude mode switch is needed. When a workflow step or another skill names a skill, read that file in full yourself (every line, with no line limit; in parts only when output is cut off): a skill whose implicit invocation is off is never loaded for you. Author `.claude/**`; mirrors are generated.
> - Track steps before execution and keep progress/evidence current. Explicit skill requests execute their protocol. Use the native question tool for required questions.
> - Map foreign tool names to available host capabilities. A name mismatch needs no approval; an actually unavailable required capability stops with its step/evidence and a user question before adaptation.
> - Subagent authorization: when a skill is user-invoked or AI-detected and its protocol requires subagents, that skill activation authorizes use of the required `spawn_agent` subagent(s) for that task.
> - Preserve protocol order unless the user approves a deviation. Workflows use `$start-workflow`: gates stay fixed; other steps may flex with logged reasons and evidence.
> **[BLOCKING] Mode routing — detect FIRST.** Select `--mode=setup|audit|review`; no argument shows the current logging/monitoring state. Read the selected mode before acting.

## Quick Summary

**Goal:** Give a project one reusable logging and monitoring path: structured request context, an error reference ID the user can quote, expected versus unexpected error policy, safe payloads, database slow/query-spam monitoring, actionable metrics and alerts, and proof.

**Summary:** Resolve the stack and existing logging/APM owners → apply the observability contract → set up, audit or review → prove the errorId round-trip and the query signals. `--mode=review` is read-only.

**Workflow:**

1. **Resolve** — stack, existing logger, error boundary, APM/metrics, database access and deployment environment.
2. **Decide** — one facade/middleware, error taxonomy, reference-ID format, redaction policy, query thresholds, signal owners.
3. **Do or report** — setup writes the minimum; audit reports gaps without edits; review returns validated findings.
4. **Prove** — errorId round-trip, expected-error warn logs, redaction, correlation propagation, slow/spam thresholds, runbook.

**Key Rules:**

- One logger, one facade or middleware. Reuse the project's existing logger, error handler and APM before adding a dependency; never call `console`/`print` directly in feature code.
- Every unexpected error returns an opaque `errorId` and writes the same ID to the error log with the stack and request context. The response never exposes the stack, SQL, secret or internal path.
- Expected validation, authentication/authorization and business-rule failures log at `warn`/`info` with field errors, actor and request context; no stack spam.
- Log the bounded request payload/query shape needed to debug, with actor/tenant and correlation ID; redact passwords, tokens, cookies, authorization headers, card data, secrets and personal data.
- Database monitoring must name the top slowest queries and detect query spam or loops (N+1, retry/poll) with a route, fingerprint, threshold and index/access-path owner.
- Link existing owners: `production-readiness-review` keeps the readiness score, `architecture` Step 8 keeps signal design, `security-audit` keeps the exploit lens, `performance-review` keeps query-plan depth.
- `--mode=review` is read-only; `--mode=audit` never edits; only `--mode=setup` writes.

**Be skeptical. Apply critical thinking, sequential thinking. Every claim needs traced proof, confidence percentages (Idea should be more than 80%).**

Logging/monitoring task: $ARGUMENTS

## Contents

- [Quick Summary](#quick-summary)
- [Mode Dispatch](#mode-dispatch)
- [Project Context](#project-context)
- [Status — no argument](#status--no-argument)
- [Setup — `--mode=setup`](#setup----modesetup)
- [Audit — `--mode=audit`](#audit----modeaudit)
- [Review — `--mode=review`](#review----modereview)
- [Review Authority](#review-authority)
- [Error and Log Contract](#error-and-log-contract)
- [Database Monitoring](#database-monitoring)
- [Existing Owners and Depth Routes](#existing-owners-and-depth-routes)
- [Closing Reminders](#closing-reminders)

## Mode Dispatch

| Mode | Purpose | Read in full FIRST |
| --- | --- | --- |
| _(none)_ | Status: detected logger, error boundary, APM/metrics, DB monitoring and gaps | — |
| `--mode=setup` | Greenfield or project setup: one facade, errorId, expected/unexpected, redaction, DB slow/spam, metrics/alerts, tests and runbook | — |
| `--mode=audit` | Read-only project audit against the eight checks; score, gaps, prioritized setup plan | `references/mode-review.md` |
| `--mode=review` | Read-only diff review of logging, monitoring, error handling or an error response | `references/mode-review.md` |

- **[BLOCKING]** `--mode=review` and `--mode=audit` read `references/mode-review.md` in full FIRST. Neither edits source or configuration.
- Read the published `SYNC:observability-gate` contract before setup, audit or review; the guide entry names its path.

## Project Context

Resolve before any mode:

1. Read the project config, manifests and deployment evidence: language/framework, HTTP/worker/queue surfaces, existing logger and log format, error middleware/boundary, APM/metrics/tracing, database driver/ORM and current health checks.
2. Prefer the existing logging and monitoring owners. A second logger, a parallel error format or a new SaaS dependency needs an evidence-backed reason.
3. Record the environment names, release identity, retention policy, PII/secret policy and who owns an alert.
4. If the project has no request, error or operational surface, say so once and skip; do not install logging for its own sake.

## Status — no argument

Report the detected logger/facade, error boundary, request-context fields, APM/metrics/tracing, DB query monitoring, health/alerts and the top three gaps. No edits.

## Setup — `--mode=setup`

Checklist; write only what the project needs, in this order:

- [ ] **One facade.** Configure the existing logger (or add one) behind a small facade/middleware/helper. Set structured output, levels, stable field names and a single error boundary; no direct `console`/`print` in feature code.
- [ ] **Request context.** Add request/correlation ID, actor, tenant, route/operation, method/event, status, duration, environment and release to every request, job and event. Propagate the ID through services, queues, retries and background work.
- [ ] **Error boundary.** Add the unexpected-error boundary that logs once at `error` with stack + `errorId` and returns an opaque ID to the user. Route validation, auth and business errors to `warn`/`info` with their fields; do not expose internals.
- [ ] **Payload policy.** Log a bounded, sanitized request/params/query snapshot and the actor/tenant/correlation context. Redact secrets, tokens, cookies, authorization headers, card data, PII; cap size and skip binary/large bodies.
- [ ] **Database monitoring.** Enable slow-query capture (top-N, duration, normalized fingerprint, route/context, plan/index hint) and query-count/spam detection per request and per short window; add the index or access-path owner.
- [ ] **Metrics and alerts.** Add the signals the system needs (error rate, latency, saturation, queue depth, dependency health), health/readiness, dashboards for top errors/queries, actionable alerts with an owner, and bounded retention/cardinality/sampling.
- [ ] **Tests.** Prove the errorId round-trip, expected-error warn logs, redaction, correlation propagation and slow/spam thresholds; use the project's native test format and fakes.
- [ ] **Runbook.** Record where logs, metrics and traces live, how to look up an errorId, alert ownership, retention and the PII/secret policy. Update the project reference/doc that owns the stack.

## Audit — `--mode=audit`

Read `references/mode-review.md` first. Inspect the whole project without editing: logger and facade, error boundary, expected/unexpected policy, request context, redaction, DB slow/spam monitoring, metrics/alerts/health and tests/runbook. Walk the eight checks, score coverage, and produce a prioritized setup plan with `file:line` evidence. An unproven control is a gap, not a pass.

## Review — `--mode=review`

Read `references/mode-review.md` first. Review is diff-scoped; audit is project-wide. Review the changed logging/monitoring/error surface only, validate findings, and return `CLEAN` or `HAS ISSUES` with the report path. A no-surface diff records an explicit skip; never manufacture a review. Depth routes: query-plan and index depth → `$performance-review`; logging/alerting security → `$security-audit`; release readiness → `$production-readiness-review`; signal design → `$architecture` Step 8.

## Review Authority

`--mode=review` and `--mode=audit` are read-only. Standalone review defaults to one pass; `--fix-loop --loop-owner=caller` returns validated findings, coverage and the recommended remedy to the caller that owns fixes. This mode has no second round budget; a caller starts any fresh review. Validate findings through the review-family terminal validator; keep the report at `tmp/reports/logging-monitoring-review-<run>.md` (or `-audit-`). Do not ask the user for review choices, trade-off confirmation or a round extension; decide supported choices and return the evidence.

## Error and Log Contract

- **Unexpected:** response `{ errorId: "<opaque>", message: "<safe>", status: 500 }`; one `error` log with `errorId`, stack, requestId, actor, tenant, route, method, status, duration, release and environment.
- **Expected:** validation 400/422, auth 401/403 and business 409/422 log at `warn`/`info` with `errorCode`, field errors, requestId, actor and tenant; no stack unless the log level is debug and policy allows it.
- **Reference:** opaque, unpredictable and unique; never the database ID, stack hash or secret. Keep it stable across retries for the same failure and display it to the user with “quote this ID to support”.
- **Never log:** passwords, tokens, cookies, authorization headers, card data, secrets, full PII or raw request bodies without redaction. Never return stack traces, SQL or internal paths to the user.

## Database Monitoring

- **Slow queries:** top-N by total and mean duration; normalized fingerprint, route/operation, requestId, duration, plan/index hint and the owner. Alert on a single query over the project threshold.
- **Query spam/loops:** queries per request and per short window; repeated normalized fingerprints, N+1 patterns, retry/poll loops and tight timers. Alert on the spike and name the caller; a retry loop is not a substitute for a missing index.
- **Thresholds:** project-declared and evidence-based. Typical OLTP starts near 200 ms slow, >20 repeats per request or >100 per route per minute; tune to the workload. Do not hardcode a universal number.
- **Owner:** every slow-query alert names an index/access-path owner; every query-spam alert names the caller and a backoff or batching fix.

## Existing Owners and Depth Routes

| Concern | Owner |
| --- | --- |
| Readiness score, rollout/rollback, operational gates | `production-readiness-review` |
| Signal design, RED/USE, SLOs, observability architecture | `architecture` Step 8 |
| Security logging/alerting, injection, secrets, PII exposure | `security-audit` (A09) |
| Query plans, indexes, N+1 and access-path performance | `performance-review` |
| Database lock/index/backup depth | `database-admin` |
| Migration lifecycle | `db-migrate --mode=review` |

## Closing Reminders

**IMPORTANT MUST ATTENTION Goal:** one reusable logging/monitoring path with request context, an error reference ID the user can quote, expected vs unexpected policy, safe payloads, slow/query-spam monitoring, actionable alerts and proof.

**IMPORTANT MUST ATTENTION** `--mode=setup` writes the minimum and reuses the existing logger/APM; `--mode=audit` and `--mode=review` are read-only. A no-surface change says skip once. Never put secrets, PII, tokens or raw bodies in a log or report.

<!-- PROTOCOL-GUIDES:START -->

> **Protocol guides** — Apply each protocol only when its read-when condition holds. If a protocol's text is not in your context, read its file below before you act on it.

- `observability-gate` — Logging and monitoring quality: one structured facade, request context, error reference IDs, expected vs unexpected errors, query slow and spam monitoring, metrics and alerts; setting up, auditing or reviewing logging, monitoring, observability or error diagnostics → .claude/skills/shared/protocols/observability-gate.md
- `evidence-based-reasoning` — Ground every material claim in file:line, config or source evidence, with stated confidence; making any claim, finding or recommendation → .claude/skills/shared/protocols/evidence-based-reasoning.md
- `review-decision-autonomy` — Choose supported review decisions and ask before extending the round budget; running any review or audit skill or mode → .claude/skills/shared/protocols/review-decision-autonomy.md
- `review-policy` — Review-only or a five-round fix loop with explicit extension and fresh post-fix evidence; deciding round eligibility, blocking findings or review state → .claude/skills/shared/protocols/review-policy.md
- `severity-rubric` — One consequence-based Critical, High, Medium, Low scale for every finding and gate; classifying a finding or deciding whether a review round passes → .claude/skills/shared/protocols/severity-rubric.md

<!-- PROTOCOL-GUIDES:END -->
