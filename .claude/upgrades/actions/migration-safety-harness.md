---
id: migration-safety-harness
kind: notice
title: Migration safety harness for greenfield and brownfield projects
added: 2026-12-03
covers:
  - workflow:workflow-review-changes@89d533477f3d
---

`db-migrate` now owns the migration lifecycle. Its existing `add`, `update`, `list` and `rollback` arguments keep their meaning; the new modes are `--mode=init` (greenfield), `--mode=adopt` (brownfield) and `--mode=review` (read-only safety review).

- **Greenfield:** run `/db-migrate --mode=init`. It records `databases.migrations`, activates the migration class with your approval, and sets the execution envelope, first migration and test-kit checklist.
- **Brownfield:** run `/db-migrate --mode=adopt`. It inventories the existing migrations, freezes a baseline record (path, hash, accepted-risk reason, owner, date) and applies the touched-file rule; existing files are not retroactively blocked.
- **Review:** `workflow-review-changes` has an optional `migration-review` step that calls `/db-migrate --mode=review` and skips when the scanner reports no migration surface. `changes-review` runs the same read-only lens standalone.
- **No database:** nothing to run. The migration class is not in the no-config fallback, so a project without database evidence receives no reminder.

The migration contract is trigger-gated in the existing `design` protocol group. No new hook or settings change is required. Do not hand-edit `.agents/`, `.codex/` or `.opencode/`; the next `/framework-update` carries the generated mirrors.
