---
id: local-harness-proof
kind: notice
title: Greenfield setup requires local migration and test proof when applicable
added: 2026-12-12
covers:
  - workflow:workflow-greenfield-init@b55027f452d8
---

Greenfield setup now wires the project's own migration runner when the architecture requires a database managed by migrations. The final local check proves a fresh install, supported upgrades and recovery from an interrupted run. Preserve integrated and applied migration history and append repairs. Projects without a migration-managed database skip this step with evidence.

Use `db-migrate --mode=review --scope=harness` and `test-review --scope=harness` to inspect existing local evidence without starting a runner. The test audit distinguishes collected cases from executed assertions. Required correctness, security and performance checks use project-owned local commands and require no paid scanner or hosted test service. The update itself requires no project command or configuration change.
