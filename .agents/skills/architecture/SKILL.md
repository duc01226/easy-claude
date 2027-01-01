---
name: architecture
description: '[Architecture] Use when a workflow step or the user asks for architecture design, compliance review, scalability grading or whole-project audit via --mode={design|review|scalability|full}.'
---

> Codex compatibility note:
> - Invoke `$skill-name`: load the registered `.agents/skills/<name>/SKILL.md` and execute it with Codex tools; no separate `Skill` tool or Claude mode switch is needed. When a workflow step or another skill names a skill, read that file in full yourself (every line, with no line limit; in parts only when output is cut off): a skill whose implicit invocation is off is never loaded for you. Author `.claude/**`; mirrors are generated.
> - Track steps before execution and keep progress/evidence current. Explicit skill requests execute their protocol. Use the native question tool for required questions.
> - Map foreign tool names to available host capabilities. A name mismatch needs no approval; an actually unavailable required capability stops with its step/evidence and a user question before adaptation.
> - Subagent authorization: when a skill is user-invoked or AI-detected and its protocol requires subagents, that skill activation authorizes use of the required `spawn_agent` subagent(s) for that task.
> - Preserve protocol order unless the user approves a deviation. Workflows use `$start-workflow`: gates stay fixed; other steps may flex with logged reasons and evidence.
## Quick Summary

> **Review modes:** For review/audit work, standalone defaults to `--review-only` (`--report-only` alias); `--fix-loop` enables review → validate → authorized fix → fresh re-review, default cap 10. `--fix-loop --loop-owner=caller` returns a read-only pass to the caller that owns fixes/re-review. Create triage, review, validation and re-review todo tasks first; apply the carried `review-policy` contract for LOW deferral and user-approved bounded extensions. Non-review modes and terminal findings validation keep their own dispatch.

**Goal:** Run the selected architecture contract to design a solution, review compliance, grade scalability, or deliver a whole-project health report with evidence-backed decisions.

**Summary:** Select the explicit `--mode` → read its complete reference → execute its own phases, evidence gates, flags and outputs → validate and hand off. No mode prints the table and stops, without questions or work. `full` composes read-only reviewer faces; other modes run independently.

**Workflow:** Dispatch → load the selected contract → triage targets and plan review tasks → execute the mode → validate → hand off.

**Key Rules:**

- Detect `--mode` before any work; load only the selected reference in full.
- Preserve each mode's scope, authority, scores, gates, report paths and round caps.
- For capacity/cache decisions, apply the selected mode's measured-capacity protocol: workload evidence and business availability needs govern the next step.
- For a web app UI or UI product, apply `SYNC:web-app-mobile-experience-gate` (`PM-*`) and `SYNC:atomic-ui-system-gate` (`AU-*`): strongly recommended full foundations/decisions in `--mode=design`; advisory prioritized matrices with owners/next steps in brownfield `--mode=review`/`--mode=scalability`/`--mode=full` audits; never mutate scores/verdicts; new/changed violations of an adopted system remain review findings.

## Mode Dispatch

Read the named reference in full when its explicit mode is selected. No mode: show this table and stop; ask nothing, run nothing, never infer a default.

| Mode | Purpose and owned contract | Read in full FIRST |
| --- | --- | --- |
| _(none)_ | Show this table; ask nothing; run nothing | — |
| `--mode=design [brief]` | Solution architecture across backend, frontend, data, integration and deployment; ≥3 researched options per concern, ADRs, scaffold/harness handoff and Step-12 user-validation interview | [references/mode-design.md](references/mode-design.md) |
| `--mode=review [scope] [--report-only]` | Change compliance: 13 serial categories, PASS/WARN/BLOCKED report, Phase-5 validation and bounded review rounds. `--report-only` returns a read-only leaf report to the caller that owns fixes | [references/mode-review.md](references/mode-review.md) |
| `--mode=scalability [init\|audit] [scope]` | Project or planned-architecture grade: ten-area `/20` scorecard, G1-G7, non-scoring TVC and advisory matrices | [references/mode-scalability.md](references/mode-scalability.md) |
| `--mode=full [scope] [--defer=validate]` | Whole-project architecture, scalability and production-readiness audit: INLINE orchestrator, three parallel read-only faces, dedup and one consolidated report/verdict. `--defer=validate` leaves findings validation to the caller's next report-level `$why-review` gate | [references/mode-full.md](references/mode-full.md) |

- `init` / `audit` (also `mode=init` / `mode=audit`) are scalability run types, separate from `--mode=scalability`. Read [references/scorecard.md](references/scorecard.md) when scoring that mode.
- Only `full` composes modes: its children read and run the `scalability` and `review` references plus the separate `production-readiness-review` skill. Never copy or re-implement a face.

**Subject knowledge:** before designing or reviewing, search the knowledge base for the domain or regulatory subject; read the matching digest and cite `pack · clause`, or record "no match".

<!-- SYNC:review-decision-autonomy:reminder -->

**MUST ATTENTION** Decide supported review choices and recommendations, record the rationale, and finish without routine user questions. Keep round-limit extension, indispensable facts and actual action authority; preserve source coverage, validation, tests, read-only boundaries and budgets. Review decisions do not accept open risks or make a failed gate pass.

<!-- /SYNC:review-decision-autonomy:reminder -->

<!-- SYNC:web-app-mobile-experience-gate:reminder -->

- **MUST ATTENTION** web app UI → apply `PM-1`–`PM-10` (`.claude/docs/web-app-mobile-experience.md`): strongly recommended full native-like PWA baseline — installable manifest/app shell (`PM-1`), versioned service worker + per-resource cache strategy + offline fallback (`PM-2`), separate query/data cache + persisted UI state with migration/logout wipe (`PM-3`), refresh coordinator (focus/visibility/online/SWR) + idempotent offline outbox/conflict resolution combined with SW (`PM-4`), mobile-first touch/safe-area + p75 Core Web Vitals budgets (`PM-5`), cache-auth/tenant isolation + replay security (`PM-6`), versioned releases/rollback/observability (`PM-7`), tests incl. offline→online/update/cache isolation (`PM-8`). Greenfield: decision matrix + ADRs + scaffold hand-off, warranted omission needs explicit approval (`PM-9`). Brownfield audit: advisory prioritized matrix with owners/next steps; never edit source in a read-only audit (`PM-10`). Skip ONLY when the target is not a browser web app with user-facing UI, stated.

<!-- /SYNC:web-app-mobile-experience-gate:reminder -->

<!-- SYNC:atomic-ui-system-gate:reminder -->

- **MUST ATTENTION** UI surface → apply `AU-1`–`AU-9` (`.claude/docs/atomic-ui-system.md`): one atomic system — tokens (`AU-2`), atoms/primitives → molecules → organisms (`AU-1`), registered layout shells for every page kind (auth, onboarding, dashboard, collection, detail, form, settings, search, profile, inbox, error/offline/empty, content) with regions/states/responsive/a11y (`AU-3`, `AU-5`), thin pages composing shell + shared components only, no copies/overrides/raw styles (`AU-4`), documented design standard + mechanical/review enforcement (`AU-6`). Greenfield: design + scaffold hand-off verified by foundation review (`AU-7`). Brownfield: inventory, ratchet new/changed pages, own migration plan, preserve existing system (`AU-8`); audit emits advisory prioritized matrix with owners/next steps, no source edits (`AU-9`). Skip ONLY when no user-facing UI, stated.

<!-- /SYNC:atomic-ui-system-gate:reminder -->

## Closing Reminders

**IMPORTANT MUST ATTENTION Goal:** Run the selected architecture contract to design a solution, review compliance, grade scalability, or deliver a whole-project health report with evidence-backed decisions.

**MUST ATTENTION Main steps:** dispatch explicit mode → read its complete contract → triage targets and plan review tasks → execute the mode's phases → validate → hand off.

- No mode prints the table and stops: no question, inferred mode or audit.
- Load only the selected reference; retain its flags, gates, report paths, score semantics, authority and round caps.
- `full` runs INLINE and composes read-only sub-agent faces; each face loads its own contract.
- Capacity decisions follow workload → safe measured-work reduction → capacity/recovery proof, within the selected mode's contract.

**Anti-Rationalization:**

| Evasion | Required action |
| --- | --- |
| “Architecture means full audit” | Require an explicit mode; otherwise show help and stop. |
| “The summary is enough” | Read the selected reference in full before execution. |
| “Reuse another mode's procedure” | Follow this mode's contract; only `full` composes faces. |

<!-- PROTOCOL-GUIDES:START -->

> **Protocol guides** — Apply each protocol only when its read-when condition holds. If a protocol's text is not in your context, read its file below before you act on it.

- `atomic-ui-system-gate` — Atomic UI system and layout shells AU-1 to AU-9: tokens, primitives to organisms, registered page shells for every page kind, thin reusable pages, enforcement and brownfield migration; designing, building or reviewing a user-facing UI with reusable components, layout shells or pages → .claude/skills/shared/protocols/atomic-ui-system-gate.md
- `review-decision-autonomy` — Choose supported review decisions and ask before extending the round budget; running any review or audit skill or mode → .claude/skills/shared/protocols/review-decision-autonomy.md
- `review-policy` — Review-only or a ten-round fix loop with explicit extension and fresh post-fix evidence; deciding round eligibility, blocking findings or review state → .claude/skills/shared/protocols/review-policy.md
- `web-app-mobile-experience-gate` — Web-app native mobile experience PM-1 to PM-10: installable PWA shell, service worker and cache strategies, persisted data/UI stores, background refresh and sync with idempotent outbox, mobile performance, isolation and proof; creating, reviewing or auditing a web application with user-facing UI, especially mobile or offline-capable apps → .claude/skills/shared/protocols/web-app-mobile-experience-gate.md

<!-- PROTOCOL-GUIDES:END -->



<!-- SYNC:review-policy:reminder -->

**MUST ATTENTION** Triage all targets, plan and create review/validation/fix/fresh re-review tasks first. Review-only reports without edits; fix-loop freshly reviews every repair under one fixing owner. Default cap ten rounds: disclose deferred LOWs, ask and wait before a bounded extension for MEDIUM+ or failed required checks. Preserve scope, coverage and actual operation authority.

<!-- /SYNC:review-policy:reminder -->
