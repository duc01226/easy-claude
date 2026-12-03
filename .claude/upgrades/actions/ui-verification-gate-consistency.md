---
id: ui-verification-gate-consistency
kind: notice
title: UI review gates name their final verifier and fail closed
added: 2026-12-03
covers:
  - workflow:workflow-big-feature@8128f4a36741
  - workflow:workflow-bugfix@7694d244846a
  - workflow:workflow-feature@ef7427134509
  - workflow:workflow-greenfield-init@c0185b83c70f
  - workflow:workflow-implement-spec@7e1132669cf6
  - workflow:workflow-refactor@cda90b3ae0a7
  - workflow:workflow-review-changes@a38bfcc1b0dd
  - workflow:workflow-spec-sync@56f0e32245ca
  - workflow:workflow-code-to-spec@50073f7b92ca
---

The `--tests=defer` workflows (feature, bugfix, implement-spec, refactor, greenfield, big-feature, spec-sync, code-to-spec update) now name a `*-e2e` final UI verifier; actual UI effects run it, and a non-UI change records an evidence-backed N/A. Non-UI observable surfaces run the final `*-observable-review` (`experience-review --rounds=0`); the deferred `experience-review` occurrence is static (`--tests=defer`): it plans the matrix and returns an UNVERIFIED handoff, and the parent `*-e2e`/`*-observable-review` verifier owns the exercise.

`pr-review` now accepts the clearly marked `UI verification: UNVERIFIED` handoff that `pull-request` already permits; it is not a user skip and needs no bypass question. The `ui-evidence` helper fails closed when an invalid current record still declares a blocking count or a FAIL judgment. `test-review` keeps its static scope; `e2e-test --mode=verify` aligns its visual-review wording with the mandatory UI gate.

Nothing to run. The next `/framework-update` carries the workflow and skill changes; no project setting changes. The project-owned `orient-ui-work` small-tweak carve-out remains a project decision.
