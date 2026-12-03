---
id: logging-monitoring-harness
kind: notice
title: Logging and monitoring harness with error reference IDs
added: 2026-12-03
covers:
  - skills@ef40cf63a510
  - workflow:workflow-review-changes@72bf161d7f36
---

A new `logging-monitoring` skill owns logging and monitoring setup, audit and review. It covers one structured log facade or middleware, request/actor/tenant context, an opaque `errorId` returned to the user and written to the error log, expected validation/business errors at `warn`/`info` (not stack-spamming `error`), safe payloads and redaction, top slow queries and query-spam/loop detection, metrics, alerts, health checks and a runbook.

- **Greenfield or project setup:** run `/logging-monitoring --mode=setup`. It reuses the existing logger/APM and adds only the missing path.
- **Existing system audit:** run `/logging-monitoring --mode=audit` (read-only) for a scored gap list and prioritized setup plan.
- **Review:** `workflow-review-changes` has an optional `logging-monitoring-review` step that calls `/logging-monitoring --mode=review`; `changes-review` runs the same read-only lens standalone. It skips when the diff has no logging, monitoring, telemetry, error-handling or error-response surface.
- **No request/error/monitoring surface:** nothing to run; skip with evidence.

The contract is trigger-gated in the existing `design` protocol group. No new hook or settings change is required. Do not hand-edit `.agents/`, `.codex/` or `.opencode/`; the next `/framework-update` carries the generated mirrors.
