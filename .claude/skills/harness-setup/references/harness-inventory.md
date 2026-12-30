# Harness inventory — where it lives, how to detect it, what it holds

Read this when designing, setting up or auditing a project quality harness. Read [Harness Engineering](../../shared/protocols/harness-setup.md) for the local execution and proof contract. This file owns the inventory path, detection rules and format. Architecture design uses the same fields for proposed checks.

**Rules first:**

- **One committed home.** The inventory is `harness-inventory.md` under the project-reference root (default `docs/project-reference`; a `docsRoots.projectReference.path` entry in `docs/project-config.json` overrides the path). Later sessions and task-start checks read it there. A legacy `tmp/harness/harness-inventory.md` is merged into it once and then left alone.
- **Detecting writes nothing.** Detection only reads files and runs no tool. `/harness-setup` writes the file as part of the setup the user asked for; any other caller (`/project-init`, `/linter-setup`) asks the user before creating or changing it.
- **Every row cites evidence** (`path:line`, a config key or a command). Unknown is a gap, never a pass.
- **Living document.** Update a row whenever a sensor is added, proven, baselined or declined.
- **The task-start readiness check reads the Summary.** `.claude/scripts/harness-readiness.cjs` reads the Summary table: `proven`, `declined` and `n/a` settle only the four core checks (formatter, linter, type check, tests). Security rows also require the Evidence column, remain informational and never affect the setup offer. Keep sensor names and status words exactly as in the Detection table.

## Contents

- [Detection](#detection)
- [Local quality checks](#local-quality-checks)
- [Format](#format)

## Detection

| Sensor                  | Where to look                                                                                                                                 | Status values                                            |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| Formatter               | `formatting.command`; formatter configs; manifest scripts                                                                                     | `proven` · `configured` · `missing` · `declined` · `n/a` |
| Linter                  | `testing.commands.lint` / `lintFile`; linter configs; manifest scripts                                                                        | same                                                     |
| Type check              | `testing.commands.typecheck`; type-checker configs; compiler settings                                                                         | same                                                     |
| Tests                   | `testing.commands`; test runner configs; test folders                                                                                         | same                                                     |
| Verify command          | `testing.commands.verify` or `affected`                                                                                                       | same                                                     |
| Pre-commit hook         | `.husky/`, `.pre-commit-config.yaml`, `lefthook.yml` or another committed hook config (`.git/hooks` is local to one clone and does not count) | same                                                     |
| CI quality gate         | `.github/workflows/`, `.gitlab-ci.yml`, `azure-pipelines.yml`, `Jenkinsfile`, `bitbucket-pipelines.yml`                                       | same                                                     |
| Architecture boundaries | `architectureRules.layerBoundaries` and `architectureRules.enforcedBy` in the project config                                                  | same                                                     |
| Restricted APIs         | ban rules in the linter config (see `/linter-setup` → Restricted APIs)                                                                        | same                                                     |
| Secret scan             | committed secret-scanner rule/command and observed staged/history result | same; security rows also allow `failed`, `blocked`, `unverified`, `not-run` |
| Security analysis       | suitable security rules and observed coverage/result | same as Secret scan |
| Dependency scan         | scanner config, CI step, `dependencySecurity`                                                                                                 | same                                                     |
| Runtime                 | see below                                                                                                                                     | `configured` · `derivable` · `none` · `not-applicable`   |

**Security rows.** Read `.claude/docs/security-harness-catalog.md#inventory-and-evidence` when recording these controls. Evidence is required even for `declined`/`n/a`; an empty or placeholder cell is unverified. Record command/tool version/rules, scope, cadence, human/team owner, last observed revision/date/result, measured budget and exact exception reference in the same inventory. Recorded proof is not current security assurance; failed/unavailable checks and expired exceptions stay visible. Security baselines follow SH-7. Readiness reports these rows informationally without changing the core setup offer.

Status meanings: `proven` = it ran and passed, or failed only on baselined entries, with the evidence named; `configured` = the config exists but no run is recorded, or it is not wired into the pre-commit hook or CI; `missing` = nothing found; `declined` = the user said no (record the date and their reason, so nobody asks again unprompted); `n/a` = evidence shows the category does not fit this project (for example, no second module for boundaries).

**Runtime row.** It says whether an agent can start and drive the app, for runtime review. It is informational: it never triggers a setup offer by itself.

| Value            | Evidence                                                                                         |
| ---------------- | ------------------------------------------------------------------------------------------------ |
| `configured`     | `experienceVerification.surfaces[].localRun` is declared                                         |
| `derivable`      | a manifest script, compose file or documented command starts the app, but no surface declares it |
| `none`           | the project has a runnable surface (UI, API, CLI, service) and nothing found starts it           |
| `not-applicable` | evidence shows no runnable surface, for example a library with no entry point; cite it           |

## Local quality checks

Link each newly added or materially changed deterministic check to its tracked [guidance](check-guidance.md) in the owner cell. Point to the existing canonical rule when it already covers the trigger, expected behavior and correction. This link helps locate the rule before a run. The observed result column owns execution evidence.

Use this section for the applicable correctness, security and performance checks, including deep static analysis that the Summary's Linter row does not describe. Use one row per distinct check and scope. A tool may cover several risks in one row when its selected rules and file coverage support them. Record unrepresented warranted checks as gaps, including legacy inventories that omit this section. The Summary row names and task-start readiness statuses stay unchanged.

| Quality area and check | Applicability and covered files/paths | Local command, pinned tool/rules and prerequisites | Stage and budget | Observed revision, result and evidence | Enforcement and evidence | Owner, baseline or next step |
| --- | --- | --- | --- | --- | --- | --- |
| {correctness, security or performance} | {scope + evidence or N/A + reason} | {command + local inputs, provisioning/refresh and freshness policy when needed} | {pre-commit/affected/full and cost or workload limits} | {configured, observed PASS/FAIL, blocked or unverified, with evidence and revision} | {local required, host-required, advisory or unverified, with evidence for each applicable boundary} | {owner + exact baseline, exception or next step} |

In planning, use proposed commands and proof criteria until implemented. Finish the tracked inventory before execution. Store candidate-specific observed results in the verifier's local receipt or a run-scoped report under `tmp/`, and describe the evidence location policy in the tracked inventory. Existing historical results must be dated and tied to their revision. Do not update the tracked inventory after the final run to record that same candidate's result. Retain the first local valid/failing proof and evidence that the required command ran without outbound access or vendor credentials after provisioning. A local failure exit proves local enforcement at the tested entry point. Inspect the actual host gate before claiming merge enforcement.

For test lanes, record the managed runner and fixture owner, intended collection including new or moved cases, executed results for the candidate, repeatability, and first-failure evidence when a retry rescued a case. Keep static review, selected/collected cases, executable results and coverage distinct. For an audit, reuse `test-review --scope=harness`.

For an applicable migration-managed database, reference the [local migration runner proof](../../db-migrate/references/local-runner-proof.md) in the applicable rows. Preserve runner/journal identity and the case results for history, fresh install, supported upgrades and recovery. During setup record planned checks or actual results; during audit inspect existing evidence and report missing proof.

Audits read the inventory, manifests, commands, hooks, workflows and available prior results. Reconstruct rows from those sources when the inventory is absent. Identify installed but unwired checks, hosted-only checks, and missing or stale execution proof. Keep detection read-only. Record the smallest local follow-up with its owner.

When recording build or test fitness, link the baseline, owner, budget, actual scope and negative control from `.claude/docs/engineering-foundation-catalog.md` F6 outside the readiness Summary. Detection alone proves no measurements.

## Format

```markdown
# Harness Inventory

Updated: {date}
Stack: {detected stack}

## Summary

| Sensor    | Status                                           | Evidence                  | Command                | Baseline                        | Next step           |
| --------- | ------------------------------------------------ | ------------------------- | ---------------------- | ------------------------------- | ------------------- |
| Formatter | {status}                                         | {path:line or config key} | `{command}`            | {file, `command-level` or none} | {offer, owner or —} |
| Secret scan | {status} | {observed scope/result or reason} | `{command}` | {exact exception or none} | {owner, cadence, last revision/date, budget} |
| Dependency scan | {status} | {observed scope/result or reason} | `{command}` | {exact exception or none} | {owner, cadence, last revision/date, budget} |
| Security analysis | {status} | {observed scope/result or reason} | `{command}` | {exact exception or none} | {owner, cadence, last revision/date, budget} |
| Linter    | …                                                | …                         | …                      | …                               | …                   |
| Runtime   | {configured / derivable / none / not-applicable} | {evidence}                | `{start command or —}` | —                               | —                   |

## Local Quality Checks

{Fill the Local quality checks table for correctness, performance and security.}

## Testability & Verification Contract

Copy the resolved `test-strategy.md` matrix into this inventory and keep the status current:

**Status:** `PASS | PARTIAL | BLOCKED`

| Tier               | Applicability + evidence          | Owner   | Runner/config/root   | Full        | Focused/partial | Zero-match behavior   | CI / simple Windows/macOS/Linux entry point | Identity/data/isolation/fidelity policy | Repeat proof                      |
| ------------------ | --------------------------------- | ------- | -------------------- | ----------- | --------------- | --------------------- | ------------------------------------------- | --------------------------------------- | --------------------------------- |
| Unit               | `APPLICABLE` / `N/A — {evidence}` | {owner} | {runner/config/root} | `{command}` | `{filter}`      | `{non-zero behavior}` | {gate / command}                            | {policy reference}                      | {result/status}                   |
| Integration/System | `APPLICABLE` / `N/A — {evidence}` | {owner} | {runner/config/root} | `{command}` | `{filter}`      | `{non-zero behavior}` | {gate / command}                            | {policy reference}                      | `{two no-reset runs}`             |
| E2E                | `APPLICABLE` / `N/A — {evidence}` | {owner} | {runner/config/root} | `{command}` | `{filter}`      | `{non-zero behavior}` | {gate / command}                            | {policy reference}                      | `{result or evidence-backed N/A}` |

Missing/placeholder evidence is an open gap, not a PASS. The inventory must preserve the strategy's unique identity, additive-data, isolation, realistic-fidelity, and two-run proof fields; E2E N/A remains evidence-backed.

## Feedforward Guides

| Type          | File/Skill                           | Purpose                         |
| ------------- | ------------------------------------ | ------------------------------- |
| Inferential   | CLAUDE.md §Architecture Patterns     | Shapes AI architectural choices |
| Inferential   | CLAUDE.md §Anti-Patterns             | Prevents known bad patterns     |
| Inferential   | docs/architecture/pattern-catalog.md | DO/DON'T examples per pattern   |
| Computational | .editorconfig                        | Cross-IDE consistency           |

## Feedback Sensors — Computational

| Stage      | Tool/Hook                                                  | What it catches                                |
| ---------- | ---------------------------------------------------------- | ---------------------------------------------- |
| Pre-commit | {linter}                                                   | Style violations, common errors                |
| Pre-commit | {formatter}                                                | Code formatting drift                          |
| CI         | {type-checker}                                             | Type errors                                    |
| CI         | {static-analyzer}                                          | Security, complexity, dead code                |
| CI         | {selected strength sensor, or N/A with alternate evidence} | Protected intent; threshold only if justified  |
| CI         | {coverage-tool}                                            | Untested areas (DIAGNOSTIC only — never gated) |

## Feedback Sensors — Inferential

| Stage                   | Skill/Agent                                             | What it catches                                    |
| ----------------------- | ------------------------------------------------------- | -------------------------------------------------- |
| Pre-implementation      | /why-review                                             | Design rationale gaps                              |
| Every change + PR       | /test-review (through the required change review)       | Untested changed behavior per layer, weak or flaky tests, spec drift |
| Pre-commit              | /code-quality-review                                    | Convention drift, logic errors                     |
| Post-implementation     | /domain-analysis --mode=review                          | Domain model quality                               |
| Pre-release             | /production-readiness-review                            | Operational readiness                              |
| Pre-release             | /security-audit                                         | Security vulnerabilities                           |
| Pre-release + Recurring | /integration-test --mode=review (feature-area TC audit) | Orphaned Section-8 TCs, uncovered changed behavior |

## Open Gaps

| Area                     | Reason   | Risk           |
| ------------------------ | -------- | -------------- |
| {area not yet harnessed} | {reason} | {LOW/MED/HIGH} |
```

`/project-init` reports the Summary and Local Quality Checks from read-only evidence, saving them only with consent. `/harness-setup` fills every applicable section. A section with nothing to record yet stays out rather than holding placeholders.
