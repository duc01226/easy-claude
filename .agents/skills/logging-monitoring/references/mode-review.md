# `$logging-monitoring --mode=review|audit` — logging and monitoring review

> Read in full on `--mode=review` and `--mode=audit`. Both are read-only: they never edit source, configuration or infrastructure. Review defaults to one pass; `--fix-loop --loop-owner=caller` returns validated findings to the caller that owns fixes. Audit is a project-wide read-only assessment with a prioritized setup plan.

## Quick Summary

**Goal:** Decide whether a project's logging and monitoring make failures, expected rejections and database performance diagnosable — with an error reference ID the user can quote and a log record the developer can find.

**Summary:** Resolve the surface → map the existing logger, error boundary and APM → run the eight checks → validate findings → report `CLEAN`/`HAS ISSUES` or the audit gaps. Never edit.

**Key Rules:**

- Read-only: no setup, no dependency install, no config change, no source edit.
- A finding names a reachable trigger (route, job, event, error path), a consequence and `file:line`; no generic “add logging”.
- Missing evidence is `NOT VERIFIABLE`, never `CLEAN`; a no-surface change is an explicit skip.
- Report paths, field names and signal names only; never a secret, token, cookie, customer value or raw body.
- Route query-plan and index depth to `$performance-review`, security logging to `$security-audit`, readiness to `$production-readiness-review`, signal design to `$architecture` Step 8.

## Contents

- [Quick Summary](#quick-summary)
- [Scope and Surface](#scope-and-surface)
- [Eight Checks](#eight-checks)
- [Finding Validation and Verdict](#finding-validation-and-verdict)
- [Audit Output](#audit-output)
- [Report Shape and Hygiene](#report-shape-and-hygiene)
- [Depth Routes](#depth-routes)

## Scope and Surface

1. **Target:** an explicit path, route, service or diff when given; otherwise the changed files plus the project's request/error/worker surfaces.
2. **Surface:** logger/facade, error middleware/boundary, request context/correlation, metrics/tracing/APM config, database query logging, health checks, alert/runbook docs, and every error response shape.
3. **Existing owners:** read the project's logging/monitoring reference and the linked owners before judging; local conventions outrank the framework defaults.
4. **No surface:** when the change has no request path, error boundary, logging/monitoring configuration or operational surface, report `Logging/monitoring review: SKIPPED — no logging, monitoring or error surface in <paths>` once and stop.
5. **Scan/read failure:** a failed command or unreadable file is `NOT VERIFIABLE`; never convert it into a clean result.

## Eight Checks

Run every check once over the whole surface. Record `PASS`, `FAIL` or `N/A — <reason>`; an unevaluable check is `NOT VERIFIABLE`.

1. **Error reference ID round-trip.** Signal: an unexpected error response has no opaque `errorId`/`reference`, or the log record omits the same ID. Valid: the response returns an opaque ID, the error log stores it with stack and request context, and support can find the record. Consequence: CRITICAL when the user cannot report a failure; HIGH when the ID exists but is not logged.
2. **Request context and correlation.** Signal: logs lack request/correlation ID, actor, tenant, route, method, status, duration, environment or release; background jobs/queues lose the ID. Valid: every request/job/event carries the context, and the ID propagates across services, retries and async work. Consequence: HIGH for a request path that cannot be traced; MEDIUM for a missing non-essential field.
3. **Expected validation and business errors.** Signal: validation 400/422, auth 401/403 or business 409/422 logs at `error` with a stack, or is not logged at all. Valid: `warn`/`info` with `errorCode`, field errors, actor and request context; no stack spam. Consequence: HIGH when a bad request leaves no diagnostic; MEDIUM for level or field gaps.
4. **Unexpected errors and no swallowing.** Signal: a catch block swallows or double-logs, the boundary returns a stack/internal path, or a 500 has no `error` record. Valid: one boundary log at `error` with stack + errorId, a safe response, and no duplicate logs at every layer. Consequence: CRITICAL for a swallowed failure or leaked internals; HIGH for a missing/duplicate error record.
5. **One structured log facade.** Signal: multiple loggers, direct `console`/`print` in feature code, string-concatenated payloads, inconsistent levels or field names. Valid: one existing logger/facade/middleware with structured fields and a documented level policy. Consequence: MEDIUM or HIGH by blast radius; a second logger that splits the trail is HIGH.
6. **Safe payload and redaction.** Signal: passwords, tokens, cookies, authorization headers, card data, secrets or full PII in logs; unbounded bodies or binary payloads. Valid: bounded, sanitized request/params/query shape with actor/tenant/correlation, redaction before write and a retention/size policy. Consequence: CRITICAL for a secret/PII leak; HIGH for an unbounded or unredacted body.
7. **Slow queries and query spam.** Signal: no slow-query capture, no normalized fingerprint, or no query-count/spam detection; a slow query has no index/access-path owner; an N+1/retry/poll loop is invisible. Valid: top-N slow queries with duration/fingerprint/route/context/plan hint, queries per request and short window, thresholds and alerts, and a named owner. Consequence: HIGH when a slow query or loop can exhaust the database unseen; MEDIUM for a partial signal.
8. **Metrics, alerts, health and runbook.** Signal: no error-rate/latency/saturation/queue/dependency signals, no actionable alert owner, no health/readiness, no dashboard for top errors/queries, no retention/cardinality bound or runbook. Valid: the signals the system needs, an owner and runbook, health checks, bounded retention/sampling and a lookup path for an errorId. Consequence: HIGH when an outage or alert has no owner; MEDIUM for a documentation/retention gap.

## Finding Validation and Verdict

- Keep only findings with a reachable trigger, a user/developer consequence and `file:line`; deduplicate by root cause.
- When findings exist, run `$why-review --validate-findings <report-path>` as terminal validation within this pass. When the skill invocation is unavailable, run the adversarial self-validation pass and record `Validation: self adversarial re-read — caller runs $why-review --validate-findings`.
- **Verdict:** `CLEAN` when no validated finding and no `NOT VERIFIABLE` required check remains; `HAS ISSUES` otherwise. A required check that cannot run keeps `HAS ISSUES`.
- **Round record:** `Review rounds: 1/1 (single pass)`; list reviewed paths and each check's result.

## Audit Output

`--mode=audit` returns a project-wide assessment, not a diff verdict:

- Coverage per check with `PASS`/`PARTIAL`/`MISSING`/`NOT VERIFIABLE` and `file:line`.
- Top gaps ranked by diagnostic consequence, not line count.
- A prioritized setup plan: facade → request context → error boundary/errorId → expected/unexpected → redaction → DB slow/spam → metrics/alerts/health → tests/runbook.
- Owners for each gap; no edits.

## Report Shape and Hygiene

Write `tmp/reports/logging-monitoring-review-<run>.md` (or `-audit-`) before recording findings. Keep it short:

- Scope, reviewed paths and surface, existing owners.
- Verdict/coverage and the round receipt.
- Findings: severity · check · trigger · consequence · `file:line` · confidence · recommended remedy.
- `NOT VERIFIABLE` evidence and depth routes.
- A final `Bias check:` line naming the strongest alternative reading and what would change the verdict.

**Hygiene:** record field names, paths and signal names (for example `errorId`, `requestId`, `slow query`, `query count`). Never copy a secret, token, cookie, customer value, raw request body or production payload into the report.

## Depth Routes

| Concern | Route |
| --- | --- |
| Query plans, indexes, N+1 and access-path performance | `$performance-review` |
| Logging/alerting security, injection, secrets, PII exposure | `$security-audit` (A09) |
| Readiness score, rollout/rollback and operational gates | `$production-readiness-review` |
| Signal design, RED/USE, SLOs and observability architecture | `$architecture` Step 8 |
| Database lock/index/backup depth | `database-admin` |
| Migration lifecycle | `$db-migrate --mode=review` |
