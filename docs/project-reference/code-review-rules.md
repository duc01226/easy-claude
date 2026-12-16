<!-- Last scanned: 2026-12-03 -->

# Code Review Rules

<!-- This file is referenced by Claude skills and agents for project-specific context. -->
<!-- Read by review skills and agents through the universal project-reference-docs-guide protocol and the Doc Lookup table in CLAUDE.md. -->

<!-- PROMPT-ENHANCE:QUICK-SUMMARY:START -->

## Quick Summary

**Goal:** Review easy-claude changes against the repository's actual CJS hook runtime, canonical-source architecture, skill/agent authoring conventions, and verification gates.

**Summary:**

- Start with the changed artifact's runtime and ownership boundary; use the Decision Trees before applying a checklist.
- Treat `.claude` as authored source and generated mirrors as verification outputs.
- Require repository evidence for findings and observable verification for completion claims.

**Read when:** planning, editing or reviewing framework code, skills, agents, specs, configuration or CI. Consult [Existing checks and examples](#existing-checks-and-examples) for the affected paths.

**Review sequence:** classify the changed artifact → trace its dependencies → apply the relevant rules/checklist and fix the settled change → regenerate affected mirrors/docs → verify the final tree. For code-changing work, read `.claude/skills/shared/protocols/verify-last-order.md` when deciding test timing; tests run after implementation and static review, with its mutation, failure and re-review rules.

<!-- PROMPT-ENHANCE:QUICK-SUMMARY:END -->

## Contents

- [Quick Summary](#quick-summary)
- [Critical Rules](#critical-rules)
- [Existing checks and examples](#existing-checks-and-examples)
  - [Source and test changes](#source-and-test-changes)
  - [Workflow, protocol and documentation changes](#workflow-protocol-and-documentation-changes)
  - [Hook, CI and release changes](#hook-ci-and-release-changes)
- [Backend Rules](#backend-rules)
- [Frontend Rules](#frontend-rules)
- [Architecture Rules](#architecture-rules)
- [Skill Definition Conventions](#skill-definition-conventions)
- [Agent Definition Conventions](#agent-definition-conventions)
- [Anti-Patterns](#anti-patterns)
- [Decision Trees](#decision-trees)
- [Testing Requirements](#testing-requirements)
- [Checklists](#checklists)
- [Lessons-Informed Rules](#lessons-informed-rules)
- [Red Flags That Should Block a Review](#red-flags-that-should-block-a-review)
- [Cross-Reference](#cross-reference)
- [Closing Reminders](#closing-reminders)

## Critical Rules

1. **Match runtime boundary** — Hooks and hook libraries are strict CommonJS `.cjs`; ESM tooling stays in `.mjs` (`.claude/hooks/graph-session-init.cjs:1-25`; `.claude/scripts/codex/sync-context-workflows.mjs:1-8`).
2. **Centralize event adaptation** — Use `runHook`/`runHookSync` for standard lifecycle handling; use `runPreToolHookSync`/`runPreToolHook` for stream-safe PreToolUse result and exit control (`.claude/hooks/lib/hook-runner.cjs:237-273,288-353`; `.claude/hooks/lib/stdin-parser.cjs:28-97`).
3. **Separate policy rejection from runtime failure** — Exit `2` only for a proved unsafe operation; malformed input, timeouts, and exceptions remain fail-open unless a tested deny-closed model exists (`.claude/hooks/review-commit-gate.cjs:1190-1196` opts into deny-closed input/error codes; `.claude/hooks/lib/hook-runner.cjs:237-273` defaults them to `0`).
4. **Protect output channels** — stdout carries intentional result/context; diagnostics and rejection reasons use stderr (`.claude/hooks/lib/hook-runner.cjs:171-196`; `.claude/hooks/lib/debug-log.cjs:80-117`).
5. **Canonical source before mirrors** — Edit `.claude` owners, then generate `.agents`, `.codex`, `.opencode`, and `AGENTS.md`; verify parity and provenance (`.claude/skills/shared/sync-inline-versions.md:3-7`; `.claude/skills/sync-codex/SKILL.md:89-95`; `package.json:2`).
6. **Entrypoints depend inward** — Hook files orchestrate lifecycle events and delegate reusable behavior to `hooks/lib` or focused hook-local subsystems (`.claude/hooks/session-end.cjs:15-48`; `.claude/hooks/doc-sync-gate.cjs:44-45,246-260`).
7. **Evidence before claims** — Every rule, finding, and recommendation needs `file:line`, grep, graph, or command output; completion requires fresh verification.

Read `.claude/skills/harness-setup/references/check-guidance.md` when authoring or reviewing a new or materially changed framework check. For workflow or skill routing changes, check the canonical registry, affected modes and the skill's own intake and handoff together before editing. When changing UI routing, a semantic-only change must reach both UI lenses. Preserve the conditional skip for changes with no actual UI effects. See the routing and handoff checks in `.claude/scripts/codex/tests/experience-routing.test.mjs` and run the existing local sync lane for Codex evidence.

For deterministic guards, an existing tracked rule with a working pre-action route is sufficient. Keep the link discoverable in planning, implementation and static review when routes change. TC-GWF-100 in `.claude/hooks/tests/suites/workflow.test.cjs` checks that guidance reaches those routes before a failure. Run `node .claude/hooks/tests/run-all-tests.cjs --filter=workflow` for that check.

Before revising a guarded skill or protocol, search its test suites for the source path and two or three short phrases from the rule. Update matching assertions to preserve what the rule protects.

---

## Existing checks and examples

Read the row for the affected artifact before choosing an implementation or reviewing it. Apply the rule to the authored source. Check the current settings, runner, or skill for exact scope and applicability. The project structure reference points planners here, and the root Doc Lookup and per-file conventions point authors and reviewers here.

### Source and test changes

| Check or surface | Rule and example to follow | Verification |
| --- | --- | --- |
| ESLint and Prettier for framework JavaScript | Follow `eslint.config.mjs` and the checked-in formatter configuration. Use `const` for a binding that stays fixed, throw an `Error` object, and use strict comparison where coercion would change the result. Format the authored file with the project Prettier version. Frozen findings can be pruned after a fix. A deliberately introduced rule and its native baseline belong in the same reviewed change. | `node .claude/scripts/framework-ci.cjs --lane=static --scope=changed` for an affected check. `node .claude/scripts/framework-ci.cjs --lane=static --scope=full` for the complete static lane. |
| Dynamic string replacements | Under `.claude/`, pass computed replacement text through a callback so a dollar sequence in the text stays literal. Use `markdown.replace(pattern, () => updatedFrontmatter)`, as in `.claude/scripts/codex/migrate-claude-to-codex.mjs`. Literal replacements remain valid when their substitution syntax is intentional. | Same static lane. The rule lives in `eslint.config.mjs`. |
| Dependency direction for hooks | Keep a shared implementation in `.claude/hooks/lib/` and import it from the hook entrypoint. Follow `.claude/hooks/doc-sync-gate.cjs` calling `.claude/hooks/lib/doc-sync-classify.cjs`. When two hook consumers need behavior currently inside an entrypoint, first give the behavior a shared owner. | Same static lane and the suites exercising affected consumers. The lint matcher covers the configured relative require/import shapes. |
| Hook unit and integration tests, including inventory counts | Prove the observable result at the boundary. A hook refusal test checks the exit status and diagnostic, and also exercises an allowed case. Follow [Integration Test Reference](integration-test-reference.md#test-helpers) for owned fixtures and native process launch. If a suite changes the number of discovered tests, update the two aggregate totals in [Hooks](../../.claude/docs/hooks/README.md) and the two in the [Framework Guide](../../.claude/docs/claude-ai-agent-framework-guide.md). Count discovery includes tests skipped at runtime. The sync `counts` stage refreshes inventories inside `COUNT` markers. | `node .claude/hooks/tests/test-all-hooks.cjs` for hook unit tests. `node .claude/hooks/tests/run-all-tests.cjs --filter=<suite-name>` for a targeted suite. Run the unfiltered aggregate to exercise its post-summary count guard. |
| Optional skill-local validators and artifacts | Read the specific skill's input contract before authoring its artifact. For example, use the `review` deck profile for a feature review deck, the skill-local cut validator for an edited-video workspace, and the configured subset test when proposing a localized font. The task-track browser journey uses its own fixture and evidence contract. | Use the check named by the owning skill. Start with [presentation-builder](../../.claude/skills/presentation-builder/references/web-runtime-contract.md), [edit-video](../../.claude/skills/edit-video/SKILL.md), [UI font briefs](../../.claude/skills/ui-design/references/explore/briefs.md), or [task-track browser tests](e2e-test-reference.md) when that artifact is in scope. |

### Workflow, protocol and documentation changes

For a targeted sync check, run `node .claude/skills/sync-codex/scripts/run-codex-sync.mjs --verify-only --only=<stage-ids>` with the comma-separated IDs shown below. Read `--list-stages` for the live roster. A targeted Codex run verifies only the selected stages. An unfiltered `--verify-only` also verifies generated OpenCode surfaces when present.

| Check or surface | Rule and example to follow | Sync stage or verifier |
| --- | --- | --- |
| Workflow registry and skill handoff | Change the registry mode or occurrence at its owner, then regenerate the affected skill's `WORKFLOW-CALLS` block. Keep the occurrence, full arguments, roles, applicability and parallel barriers together. A conditional UI review consumes the manifested condition for each mode, and a semantic-only UI change still reaches the applicable UI lenses. | `wf-cycle` and `node .claude/scripts/lib/workflow-skill-contract.cjs --check`. Use the workflow suite for behavior and routing fixtures. |
| Review-family skills and findings validation | Route surviving findings through terminal `why-review --validate-findings` with the pinned report and target. With `--loop-owner=caller`, return read-only findings to the coordinator, which validates the merged report once. Follow `.claude/skills/harness-opportunities/SKILL.md` for candidate validation. A validate-only grader returns a verdict for the owner to reconcile. | `sk-proto,review-validate-coverage`. The coverage stage checks for route text and the grader boundary. Trace call ownership in the workflow registry and skill instructions. Use an actual invocation for execution evidence. |
| Shared protocols and host projections | Edit the canonical SYNC body and use the declared projection or carrier. A guide-backed skill points to its published protocol with the required reminder. Keep hook registrations in the canonical owner and generate the host variants. Follow [Protocol Delivery](../../.claude/docs/hooks/README.md#protocol-delivery) for host support and conditional delivery. | `sk-proto,hooks-parity,sync-adoption-parity,sync-divergence`. Run `node .claude/scripts/build-protocol-projection.cjs --check` for the published protocol files. |
| Portable roots and project residue | Resolve configurable paths before use. For a documented default, use the applicable override on the same line, such as `the business spec root (default docs/specs; specRoots.business.path in docs/project-config.json overrides it)`. Put repository-specific conventions in project references. | `residue` and the portable-path cases in `tests`. Use the standalone root-literal sweep described in [Framework Portability](../../.claude/docs/framework-portability.md#gates) when authoring a configurable-root reference. |
| Spec/evidence boundaries and provenance | Keep implementation details in their source evidence carriers. For example, write the expected user outcome in business prose and link the owning assertion through the selected evidence field. In guarded architecture catalog sections, set the default basis in the section banner and put a row-specific override on the affected row. Use `[model-knowledge] — VERIFY` for an unverified model claim and retain the consumer's verification instruction. | `sdd,provenance-markers`. `tech-spec-freshness,feature-registry` apply only when their corresponding project contracts are configured. |
| Doc impact and freshness | Follow the impact route to the existing authoritative reference. Update a changed command or rule at that owner. If the reference is still accurate after inspection, record that verdict against the exact change using the docs-manager route. If a later edit changes the candidate, inspect the affected references again. | `node .claude/scripts/doc-impact-map.cjs --json <path>` and `node .claude/scripts/docs-staleness-check.cjs`. `hooks-doc-sync` checks the separate runtime warning behavior. |

### Hook, CI and release changes

| Check or surface | Rule and example to follow | Verification |
| --- | --- | --- |
| Startup installation, commit and verification receipts | Use the supported startup lifecycle and synthetic fixtures for startup recovery changes. For a commit, use the commit skill with review and verification evidence for the same candidate. Stage and inspect the exact content first, then send the commit as its own command. Review and verify receipts establish their own checks, and Git authority still comes from the operator. | `node .claude/hooks/tests/run-all-tests.cjs --filter=startup-install`, `--filter=review-commit-gate`, and `--filter=verify-receipt` as applicable. See [Startup safety and recovery](../../.claude/docs/hooks/README.md#startup-safety-and-recovery-contract). |
| Advisory and routing sensors | Treat `doc-sync-gate.cjs` output as a warning and follow its spec or docs owner. The AI and migration signal scans use the same path conventions as their guidance. On `surface` inspect the named area. On `unknown` inspect the affected paths before deciding applicability. A zero exit status confirms the scanner returned normally. | `node .claude/scripts/ai-signal-scan.cjs --json --staged` and `node .claude/scripts/migration-signal-scan.cjs --json --staged` for the staged scope. For per-file guidance before shell edits, use the explicit `file-conventions.cjs --lookup` route. |
| Recurrence prevention and experience evidence | A guarded recurrence record names the guard tier, repository path and sibling sweep. Record candidate-bound proof in the verification evidence. For a changed accessible journey, exercise the real flow through a named role or accessibility action and inspect its outcome. Apply the [accessible navigation rules](../../.claude/skills/shared/protocols/accessible-navigation.md) and use [Experience verification](../../.claude/docs/configuration/experience-verification.md#structural-ui-evidence-check) to check record structure and applicability. | `node .claude/hooks/tests/run-all-tests.cjs --filter=prevention-record`. For experience tooling and routing, run `node --test .claude/scripts/tests/experience-verification.test.cjs .claude/scripts/codex/tests/experience-routing.test.mjs`. |
| CI plan, startup matrix and dependency audit | Keep selection in `framework-ci.cjs`. For example, a shared test helper change expands the advisory plan to full scope. Preserve the always-selected native startup-install job on Windows, macOS and Linux and its required aggregation. The network-dependent `npm audit --audit-level=high` job runs on selected sync dispatches. Keep a dependency finding with the affected package owner and lockfile. | `node --test .claude/scripts/tests/framework-ci.test.cjs` and `node .claude/hooks/tests/run-all-tests.cjs --filter=startup-install` verify the definitions. Use the full local runner for local merge evidence and the actual hosted result for hosted jobs. |

Pre-commit runs the staged formatter and linter through `.husky/pre-commit` and the root `lint-staged` configuration. The local full runner, any separately dispatched GitHub run, and the PR docs freshness check each have their own evidence and targets.

## Backend Rules

### CJS Executable Layer

### File Structure

- Extension: `.cjs` (mandatory)
- Location: `.claude/hooks/<name>.cjs`
- Shared utilities: `.claude/hooks/lib/<name>.cjs`
- File naming: kebab-case (e.g., `review-commit-gate.cjs`, `session-init.cjs`)
- Cohesion: entrypoints orchestrate one lifecycle event; move reusable or independently testable logic to `hooks/lib` or a focused hook-local subsystem

### Required Patterns

| Pattern                            | How                                                                         | Why                                                  |
| ---------------------------------- | --------------------------------------------------------------------------- | ---------------------------------------------------- |
| Choose one shared event adapter    | `runHook`/`runHookSync`; `runPreToolHookSync`/`runPreToolHook` for PreToolUse outcomes      | Prevent divergent stdin/default/error semantics      |
| Load config when behavior needs it | Use shared config/schema helpers at the owning boundary                     | Avoid universal imports and duplicate JSON reads     |
| Use debug logging for diagnostics  | `debug`/`debugError` write gated diagnostics to stderr                      | Keep stdout clean; user-facing errors remain visible |
| `'use strict'`                     | Top of every file                                                           | Catch silent errors                                  |
| Make behavior observable           | Export helpers when unit seams help; otherwise cover the process entrypoint | Test behavior without forcing artificial exports     |

### Golden-Path Examples

- Standard asynchronous lifecycle: `graph-session-init.cjs` uses `runHook`, returns early when configuration or graph prerequisites are absent, and suppresses result output (`.claude/hooks/graph-session-init.cjs:27-47,64-84`).
- Standard synchronous lifecycle: `session-end.cjs` uses `runHookSync` and delegates cleanup/state operations to shared libraries (`.claude/hooks/session-end.cjs:16-38,40-79`).
- Explicit blocking policy: `review-commit-gate.cjs` runs through `runPreToolHookSync`; irrelevant commands return `undefined` (allow), while unresolved commit candidates, missing review/skip coverage, or an enforced verification failure return `{ code: 2, stderr }`. In enforce mode, its supported non-draft `gh pr create`/`ready` path also checks branch review. These receipts do not grant publication authority (`.claude/hooks/review-commit-gate.cjs:922-1030,1095-1178,1190-1196`; read its `evaluatePullRequest` owner when reviewing the PR branch).

### Exit Code Rules

| Code | Meaning                              | Use Case                                                                                                                                       |
| ---- | ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `0`  | Success / allow / non-critical error | Default for all hooks                                                                                                                          |
| `2`  | Block operation                      | Verified policy violations; `review-commit-gate` (unreviewed agent `git commit`) is the only registered blocking hook                            |

**Rule:** Always exit `0` on errors unless the hook is explicitly a safety blocker. Hooks must be non-blocking by default.

### Error Handling

Runner-managed hooks inherit fail-open exception and timeout handling from `runHook`/`runHookSync` (`.claude/hooks/lib/hook-runner.cjs:288-353`). Blockers must catch runtime failures separately from verified policy rejection, as `review-commit-gate.cjs` does: a capture exception is reported via `reportHookInternalError` and blocked with a distinct reason (`.claude/hooks/review-commit-gate.cjs:1125-1139`).

### Performance

Read `.claude/skills/shared/protocols/measured-capacity-engineering.md` when changing a hot path, cache or capacity/scaling claim; apply workload/SLO evidence, bounded work, safe reuse and overload/recovery proof. Read `.claude/skills/performance-review/references/performance-knowledge.md` §10.1 for capacity experiments and §6.1 for cache placement.

- Keep latency-sensitive gates local and bounded; lifecycle hooks may perform asynchronous work under their configured budget.
- Preserve deliberate network/install adapters: configured notification requests have timeout/circuit-breaker handling (`.claude/hooks/notifications/lib/sender.cjs:99-167`); active graph initialization can install missing dependencies (`.claude/hooks/graph-session-init.cjs:43-59`). Review their configuration, authorization, cancellation and failure behavior rather than imposing a blanket network ban.
- Minimize context injection — publish concise relevant guidance and verified discovery instead of full documentation dumps (`.claude/docs/hooks/architecture.md`, Context Injection).

---

## Frontend Rules

No application-wide frontend framework or component-tier convention is declared (`docs/project-config.json`, `modules`, `styling` and `componentSystem`). Preserve that N/A boundary; it does not exempt real skill-local UI from review.

- The task-track workspace is a browser surface: `assets/index.html` loads `app.js` and `style.css`; the loopback server owns session and operation boundaries (`.claude/skills/task-track/assets/index.html:1-49`; `.claude/skills/task-track/lib/workspace-server.cjs:89-125,169-225,297-323`). Review its DOM/state/accessibility and local styling at those owners; do not impose an absent application framework or reuse video/print assets as web design authority.
- Read `.claude/skills/ui-design/SKILL.md` with `--mode=review` when reviewing a changed visual interface; read `.claude/skills/experience-review/SKILL.md` when judging runtime behavior and inspected screen evidence. Its runtime route drives the actual interface, reads captures/logs and keeps observed behavior separate from owner acceptance (`experience-review/SKILL.md:40,65-75`).
- Read `docs/project-reference/e2e-test-reference.md` when planning or verifying task-track browser journeys. The configured launcher owns fixtures, native waits, capture and cleanup; configured/source-authored coverage is not evidence that a browser run passed (`.claude/skills/task-track/tests/workspace-browser.test.cjs:6732-6789`; `docs/project-config.json`, `e2eTesting` and `experienceVerification`).
- Remotion scene scaffolds and PDF print styling remain distinct skill-local assets; read `docs/project-reference/design-system/README.md` (default project-reference root; `docsRoots.projectReference.path` in `docs/project-config.json` overrides it) when reusing them. Their declarations and computed contrast do not certify a rendered interactive UI.

---

## Architecture Rules

| Rule                      | DO — repository evidence                                                                                                                                                             | DON'T                                                                                         |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------- |
| Canonical → generated     | Edit `.claude` owners, then run sync + parity/provenance verification (`.claude/skills/shared/sync-inline-versions.md:3-7`; `.claude/skills/sync-codex/SKILL.md:89-95`; `package.json:2`)                                        | Hand-edit `.agents`, `.codex`, `.opencode`, or `AGENTS.md`; those consumers are overwritten                |
| Entrypoints → libraries   | Register lifecycle handlers declaratively and import reusable helpers inward (`.claude/settings.json`, `hooks`; `.claude/hooks/session-end.cjs:16-38,40-79`)                                 | Import top-level hooks from libraries or duplicate reusable infrastructure inside entrypoints |
| One protocol owner        | Own shared protocol bodies in `sync-inline-versions.md`; publish them through `build-protocol-projection.cjs` and verify every carrier                                         | Maintain standalone or copy-pasted protocol bodies without a canonical owner/parity check     |
| Narrow security blocking  | Prefilter untrusted input; exit `2` on a verified policy breach, or fail closed where a tested deny-closed model owns the input (`.claude/hooks/review-commit-gate.cjs:1095-1150,1190-1196`) | Treat advisory/context gates as security violations, or fail closed on input the gate does not own |
| Isolated tests            | Use temp directories and restore environment state (`.claude/hooks/tests/lib/test-utils.cjs:11-20,156-192`)                                                                          | Leak cwd, environment variables, or shared temp state across suites                           |
| Schema-driven config/docs | Keep config shape in the shared schema and doc impact in the shared classifier (`.claude/hooks/lib/project-config-schema.cjs`; `.claude/hooks/lib/doc-sync-classify.cjs:24`) | Hardcode module/spec roots, credentials, or doc-impact rules in individual hooks              |

---

Focused injection does not authorize truncating required reference-document reads. Parser-only lifecycle handlers require a documented lifecycle need and process-boundary coverage; use the shared parser at that boundary. Read `docs/specs/ContextDelivery/README.ProjectContextIntake.md` when reviewing project-reference loading and `docs/specs/ContextDelivery/README.ProtocolDelivery.md` when reviewing universal delivery. Default-root examples; `specRoots.business.path` in `docs/project-config.json` overrides these locations.

## Skill Definition Conventions

When reviewing `SKILL.md` or any Markdown under `.claude/skills/`, `.agents/skills/`, or `.codex/skills/`, read the host's `skill-creator/SKILL.md` and `skill-creator/references/authoring-quality.md`; apply the relevant quality gate to preserve intent, authority, useful guidance, and discovery. Trace mirror findings to their canonical `.claude` source.

### Directory Structure

```
.claude/skills/<skill-name>/
├── SKILL.md              # Entry point (mandatory)
└── references/           # Optional: progressive disclosure for detailed content
    ├── topic-a.md
    └── topic-b.md
```

### SKILL.md Format

**YAML Frontmatter:**

```yaml
---
name: skill-name # Must match directory name exactly
version: 2.0.0 # Semantic versioning (MAJOR.MINOR.PATCH)
description: '...' # Include trigger keywords for discoverability
---
```

`name` and `description` identify and route the skill; authored `.claude/skills` retain version metadata; generated host projections may remove unsupported fields. Add only metadata supported by the skill's behavior and project conventions, such as `execution-mode`, `context-budget`, or `disable-model-invocation` (`.claude/skills/scan/SKILL.md:1-5`; `.claude/skills/code-quality-review/SKILL.md:1-7`; `.claude/skills/ui-design/SKILL.md:1-6`; `docs/project-config.json`, `skillConventions`).

### Naming Rules

| Rule                          | Example                                         | Anti-Pattern                           |
| ----------------------------- | ----------------------------------------------- | -------------------------------------- |
| lowercase-hyphen-case only    | `changes-review`                                | `CodeReview`, `code_review`            |
| Max 64 characters             | `arch-security-review`                          | `angular-19-nx-component-review-skill` |
| Characters: `a-z`, `0-9`, `-` | `code-simplifier`                               | `code_simplifier`, `Code Simplifier`   |
| `name` field = directory name | `name: <skill-name>` in `<skill-name>/SKILL.md` | Mismatch between name and directory    |
| No redundant suffixes         | `debug`                                         | `debugging-skill`                      |

### Shared Modules (`.claude/skills/shared/`)

- Shared knowledge has one canonical owner; extract an abstraction for a real second consumer or an evidenced change axis, with matched lifecycle and trust constraints. Read `.claude/skills/shared/protocols/core-engineering-principles.md` when deciding reuse versus extraction.
- Keep modules cohesive with explicit dependencies; progressive disclosure carries supporting detail. Word counts and consumer quotas do not establish abstraction quality.
- Shared protocol bodies follow the hybrid projection contract. Read `.claude/skills/shared/protocols/shared-protocol-duplication-policy.md` when changing a protocol or carrier; skill entrypoints use generated guides with full-source fallback; agents and selected mode references retain role bodies.

### Skill Content Rules

- Include `> **[IMPORTANT]** Use TaskCreate to break ALL work into small tasks BEFORE starting` when applicable
- Include evidence gate: every recommendation needs `file:line` proof
- Reference project-specific docs via `**MUST READ**` callouts
- Move substantial supporting detail to `references/` when it is not required for routing or the execution spine

---

## Agent Definition Conventions

### File Format

- Location: `.claude/agents/<agent-name>.md`
- Naming: kebab-case (e.g., `code-reviewer.md`, `fullstack-developer.md`)

### YAML Frontmatter

```yaml
---
name: agent-name
description: >-
    What this agent does and when to use it.
model: inherit
memory: project
# skills: related-skill-name # when the agent delegates to a skill
---
```

`name` and `description` are the routing identity. Current agents also declare `model` and `memory`; connected contracts are declared in the `AGENT-SKILL-CONNECTIONS` block; optional `skills` metadata is meaningful only when a host supports it (`.claude/agents/code-reviewer.md:1-10`; `.claude/agents/frontend-developer.md:1-11`; `.claude/agents/architect.md:1-12`).

### Required Sections

| Section                | Purpose                                                                          |
| ---------------------- | -------------------------------------------------------------------------------- |
| `## Quick Summary`     | Goal, concise operating summary, and the ordered workflow when the role owns one |
| `## Project Context`   | Reference docs to read before project-specific work                              |
| `## Key Rules`         | Role-specific rules with evidence and examples where helpful                     |
| `## Output`            | Expected deliverable format                                                      |
| `## Closing Reminders` | Highest-priority current instructions repeated at the end                        |

Use a dedicated `## Workflow` when the agent owns an ordered process. Current roles retain purpose, context, rules, an output contract (including `Output Format`), and closing reminders; their workflow details remain role-specific (`.claude/agents/code-reviewer.md:12-30`; `.claude/agents/frontend-developer.md:13-30`; `.claude/agents/architect.md:14-30`).

### Agent Design Rules

- Agents follow their connected skill contracts; keep role-specific quality instructions and authority boundaries in the agent definition
- Include the role's evidence gate in its live instructions
- Include external memory directive for complex work (write to `tmp/reports/`)
- Include project-specific reference doc callouts
- Keep focused: one agent = one specialized role

---

## Anti-Patterns

| Anti-Pattern                                                                     | Why It's Bad                                              | Correct Approach                                                                   |
| -------------------------------------------------------------------------------- | --------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| ES module syntax in hooks (`import`/`export`)                                    | Breaks Node.js CJS hook loading                           | Use `require()`/`module.exports`                                                   |
| Duplicated hand-rolled `process.stdin` parsing without a documented blocker need | Divergent empty-input, malformed-input, and exit behavior | Use `runHook`/`runHookSync`, or `runPreToolHookSync`/`runPreToolHook` for PreToolUse outcomes |
| Hardcoded service paths in hooks                                                 | Breaks portability across projects                        | Use `docs/project-config.json`                                                     |
| Skipping hook tests after changes                                                | Regressions go undetected                                 | Verify affected hook behavior on the settled final tree after static review                                   |
| Skill without SKILL.md                                                           | Not discoverable by catalog or hooks                      | Always create SKILL.md as entry point                                              |
| Hook exits non-zero on non-critical error                                        | Blocks Claude Code operations unnecessarily               | Exit `0` on error; only safety hooks use exit `2`                                  |
| Injecting entire doc files into context                                          | Bloats context window, wastes tokens                      | Inject focused snippets, truncate to relevant sections                             |
| Creating new files when similar exist                                            | Duplication, inconsistency                                | Extend existing files unless architecture demands separation                       |
| "Should work" / "probably fixed" claims                                          | No verification evidence                                  | Run command, read output, cite evidence                                            |
| Copy-pasting code instead of reusing patterns                                    | DRY violation, maintenance burden                         | Search for existing abstractions first (`Grep`/`Glob`)                             |
| Implementing without reading existing code                                       | Wrong patterns, missed conventions                        | Follow understand-code-first-protocol: read 3+ similar examples                    |
| Shared abstraction without an evidenced consumer/change boundary | Adds maintenance cost without protecting a contract | Reuse or extract only where it lowers future change cost |
| Magic numbers/strings in hook logic                                              | Unclear intent, hard to maintain                          | Extract to named constants                                                         |
| Agent duplicating its connected skill procedure | Logic diverges over time | Follow the connected contract; preserve role quality and authority rules |
| Mutable fixture state outside the test owner | Creates order-dependent or adopter-specific failures | Build isolated fixture projects and clean up owned state in `finally` |
| Claiming completion without fresh verification                                   | May be wrong; "should pass" is not evidence               | Run verification command, read output, cite result                                 |
| 3+ fix attempts on same issue without reassessing                                | Root cause not identified, guessing                       | Stop, report attempts, investigate root cause                                      |

---

## Decision Trees

| Decision                         | Route                                                                                                                                                                       |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| How should a hook read an event? | Standard lifecycle/result serialization → `runHook`/`runHookSync`; PreToolUse result/exit control → `runPreToolHookSync`/`runPreToolHook` plus process-level allow/deny/malformed-input tests  |
| Where should new logic live?     | Reusable/pure behavior → `hooks/lib`; one lifecycle orchestration → top-level hook; isolated complex subsystem → focused hook-local directory                               |
| Which exit code?                 | Proven policy violation → `2`; irrelevant event, malformed input, timeout, dependency/config/runtime failure → `0` unless a documented and tested deny-closed model applies |
| Which file is authoritative?     | `.claude` authored source → edit there, sync mirrors, run parity/provenance verification; generated mirror → never edit directly                                            |

---

## Testing Requirements

Read `.claude/scripts/framework-ci.cjs` at its header when selecting checks: it owns the local/CI lane commands and affected-change mapping. Changed scope is advisory; full scope is merge evidence. GitHub CI is manual dispatch only; opening/updating/merging a PR starts no run, and dispatch requires the user’s request (`.claude/scripts/framework-ci.cjs:4-41,65-70`; `.github/workflows/ci.yml:1-18,25-43`). Preserve the root instructions and applicable pull-request overlay for final-head merge gates.

### Hook Testing

| What                      | Command                                                                                                                                                                                                                        | When                        |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------- |
| All hook tests            | `node .claude/hooks/tests/test-all-hooks.cjs`                                                                                                                                                                                  | Final reviewed hook batch   |
| Core lib tests            | `node .claude/hooks/tests/test-lib-modules.cjs`                                                                                                                                                                                | Final reviewed lib batch    |
| Extended lib tests        | `node .claude/hooks/tests/test-lib-modules-extended.cjs`                                                                                                                                                                       | Final reviewed lib batch    |
| Swap engine               | `node .claude/hooks/tests/test-swap-engine.cjs`                                                                                                                                                                                | Final reviewed swap batch   |
| Project config validation | `node -e "const {validateConfig,formatResult}=require('./.claude/hooks/lib/project-config-schema.cjs');console.log(formatResult(validateConfig(JSON.parse(require('fs').readFileSync('docs/project-config.json','utf-8')))))"` | Final reviewed schema batch |

### Manual Hook Testing

Use the platform-neutral Node process helper from `.claude/hooks/tests/lib/hook-runner.cjs` when checking an event payload and exit/output behavior; `runHook` sends JSON stdin and captures both channels. Use `runCodexLauncher` when the generated host entrypoint is the contract under test.

PowerShell on Windows:

```powershell
'{"hook_event_name":"PreToolUse","tool_name":"Bash","tool_input":{"command":"git status"}}' | node .claude/hooks/review-commit-gate.cjs
$LASTEXITCODE  # Verify exit code
```

### Testing Rules

- Every hook must have observable test coverage in `hooks/tests/`
- Export helpers when a unit seam is useful; process-test entrypoints when exported helpers would be artificial
- Tests must run before push — DO NOT ignore failed tests to pass CI
- Use the static lane commands above for CI-equivalent ESLint (including the warning budget and frozen suppressions) and Prettier. Use `npx eslint . --prune-suppressions` after fixing frozen lint findings. Let ESLint maintain its suppression file. Preserve syntax checks and required source/mirror verifiers.
- Batch code-changing verification after the settled static review; read `.claude/skills/shared/protocols/verify-last-order.md` when organizing implementation verification
- New hooks: add manual test command in extending-hooks pattern

---

## Checklists

### Hook PR Checklist

- [ ] Uses CommonJS (`require`/`module.exports`)
- [ ] Uses the shared event adapter suited to the lifecycle: runner for standard handling, or PreToolUse runner for explicit result/exit semantics
- [ ] Loads config via `project-config-loader.cjs` (if config needed)
- [ ] Handles missing config gracefully (fail-open)
- [ ] Has `'use strict'` at top
- [ ] Has test coverage in `hooks/tests/`
- [ ] Exit codes follow convention (`0` = allow, `2` = block for safety only)
- [ ] No hardcoded project-specific values
- [ ] Latency-sensitive gates stay local; deliberate external adapters preserve bounded configured behavior
- [ ] Has an observable test seam: exported helper or process-level entrypoint coverage
- [ ] Context injection is concise (no full doc dumps)
- [ ] Entrypoint is cohesive and delegates reusable or independently testable logic
- [ ] Registered in `.claude/settings.json` with correct event and matcher
- [ ] All hook tests pass after changes

### Skill PR Checklist

- [ ] Has `SKILL.md` with routing frontmatter (`name`, `description`) and repository version metadata
- [ ] `name` field matches directory name exactly
- [ ] Uses lowercase-hyphen-case, under 64 characters
- [ ] Has version in semantic format (MAJOR.MINOR.PATCH)
- [ ] Description includes trigger keywords for discoverability
- [ ] Shared protocol carriers follow their canonical hybrid projection contract
- [ ] Supporting detail not required for routing or the execution spine uses progressive-disclosure `references/`
- [ ] Scripts have tests (if applicable)
- [ ] Referenced in workflow if applicable
- [ ] Shared abstractions have an evidenced consumer/change boundary and reduce future edit sites

### Agent PR Checklist

- [ ] Is a markdown file in `.claude/agents/`
- [ ] Has routing frontmatter (`name`, `description`) plus applicable runtime metadata (`model`, `memory`, `skills`)
- [ ] Uses kebab-case filename
- [ ] Has Quick Summary, Project Context, Key Rules, an output contract, and Closing Reminders; includes Workflow when the role owns ordered steps
- [ ] Includes an evidence gate in the live role instructions
- [ ] Includes external memory directive (write to `tmp/reports/`)
- [ ] Includes `**MUST READ**` callouts for project reference docs
- [ ] Follows connected skill contracts; preserves role-specific quality and read/write authority

### General PR Checklist

- [ ] File naming follows kebab-case convention
- [ ] Files are cohesive; reusable or independently testable logic is delegated to the lowest appropriate module
- [ ] No confidential data committed (.env, API keys, credentials)
- [ ] Commit message uses conventional format (feat, fix, docs, refactor, etc.)
- [ ] No "should work" / "probably" / "I think" language in code comments
- [ ] Changed files checked against related docs for staleness (hook changes -> hooks README, skill changes -> skills README)
- [ ] Grep verification performed after bulk replacements (old term returns 0 results)

---

## Lessons-Informed Rules

These rules derive from project lessons learned (`lessons.md` in the project-reference docs root — default `docs/project-reference`; a `docsRoots.projectReference.path` entry in `docs/project-config.json` overrides the path):

1. **Mirror copies create staleness traps** — After editing a canonical source, grep for ALL mirrored copies (configs, skill definitions, docs, catalogs) and update them. Verify with `grep` after edits.
2. **Docs embedding derived data go stale silently** — Documentation that inlines data from a canonical source (workflow sequences, schemas, config tables) must be updated alongside the source. Map all docs that embed canonical data before modifying the source.
3. **Trace full dependency chain after edits** — Changing a definition misses downstream variables and consumers. Always trace the full chain.
4. **Grep for old terms after bulk replacements** — AI over-trusts its own find/replace completeness. Always grep the full repo after bulk edits.
5. **Check downstream references before deleting** — Deleting components causes documentation and code staleness cascades. Map all referencing files before removal.
6. **Re-read files after context compaction** — Edit tools require prior Read in the same context. After compaction, all read state is lost — always re-read before editing.

---

## Red Flags That Should Block a Review

Treat these as review signals and trace the reachable consequence before assigning severity. Required binary gate failures remain blockers; read `.claude/skills/shared/protocols/severity-rubric.md` when grading findings.

| Red Flag                                                  | Action                                     |
| --------------------------------------------------------- | ------------------------------------------ |
| ES module syntax in a `.cjs` hook                         | Block — will break hook loading            |
| Hook exits non-zero on non-critical error                 | Block — will break Claude Code operations  |
| Hardcoded file paths that should come from config         | Block — breaks portability                 |
| Shipped test uses the host repo or unscrubbed inherited env/home-dir config, or a shipped test/script assumes one OS's tools — no temp fixture, env scrub or guard | Block — passes here, fails in adopter projects or on another OS; read `integration-test-reference.md` § Portable Test Contract when fixing it |
| Missing SKILL.md in a skill directory                     | Block — skill is undiscoverable            |
| Agent `name` field doesn't match filename                 | Block — agent routing will fail            |
| Sensitive data in committed files (.env, keys)            | Block — security violation                 |
| Tests skipped or ignored to pass CI                       | Block — masks regressions                  |
| Completion claims without verification evidence           | Block — unverified claims are unreliable   |
| 3+ fix attempts on same issue without root cause analysis | Stop — reassess approach before continuing |
| Unbounded or unconfigured external request in a hook | Trace the adapter owner, authorization, time budget and error path; intentional bounded notifications/install paths are permitted |

---

## Cross-Reference

- **Read by:** review skills and agents through the universal `project-reference-docs-guide` protocol and the Doc Lookup table in `CLAUDE.md`
- **Consumed by:** `code-quality-review`, `changes-review`, and the `code-reviewer` agent
- **Canonical shared protocol source:** `.claude/skills/shared/sync-inline-versions.md`
- **Protocol projection builder:** `.claude/scripts/build-protocol-projection.cjs`
- Read `.claude/docs/hooks/README.md` when locating lifecycle registrations; read `.claude/docs/hooks/extending-hooks.md` when adding a hook; read `.claude/docs/hooks/architecture.md` when reviewing runtime boundaries
- Read `.claude/docs/skill-naming-conventions.md` when naming or authoring a skill
- Read `.claude/docs/agents/agent-patterns.md` when authoring an agent role

---

<!-- PROMPT-ENHANCE:CLOSING-REMINDERS:START -->

## Closing Reminders

1. **Prove the runtime boundary first** — `.cjs` hooks, `.mjs` tooling, and event-specific adapters have different contracts.
2. **Edit canonical source first** — change `.claude`, regenerate mirrors, and verify parity/provenance before approval.
3. **No claim without evidence** — complete the reviewed batch, run its final observable checks, and cite evidence for findings and completion.

<!-- PROMPT-ENHANCE:CLOSING-REMINDERS:END -->
