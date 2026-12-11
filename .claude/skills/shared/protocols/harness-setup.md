> **Harness Engineering** — An outer agent harness has two jobs: raise first-attempt quality + provide self-correction feedback loops before human review.
>
> **Local quality harness — required for greenfield setup and assessed in project, architecture and harness audits.** Account for correctness, security and performance. Use the project's stack, surfaces and risk to choose the checks for each area. Record N/A only with evidence of an absent or unwarranted surface.
>
> 1. **Local by default.** Every required check has a project-owned local command with pinned tools and rules, documented inputs and readable local results. The default requires no paid service, vendor account, hosted scanner/test environment or source/report upload. Exclude SonarQube Cloud. Existing CI can run the same command, rules and versions and enforce results at merge. Any explicitly approved supplemental integration leaves the required local path intact.
> 2. **Cover distinct risks.** For correctness, account for formatting, lint, types, deeper static analysis, unused code, complexity/duplication, architecture boundaries, config/drift and intent-protecting tests as warranted by F3/F4/F7. For security, apply the Security Harness Gate to applicable secret, dependency, source and configuration checks and defensive boundary tests. For performance, use F5 and the performance-test skill: start with a representative local volume or bounded-work check and add measured load, latency, memory, throughput and recovery budgets where warranted. Record the workload, limits and observed result. Gate sensitive timing only on a reproducible reference profile. Check applicability per language, module and surface. Reuse effective tools before adding another.
> 3. **Provision separately, prove locally.** Allow separate tool and public advisory-data acquisition/refresh. After provisioning, prove the required commands can run with external network access denied and vendor credentials absent. Allow loopback or an isolated local fixture network. Use fresh-enough local advisory data under a recorded freshness policy. An unavailable or stale required input, an unsupported or accidentally empty scan, or stale execution evidence is blocked or unverified, never PASS.
> 4. **Evidence and lifecycle.** Complete the tracked inventory of applicability, command/version, scope, stage, owner, budget/baseline and enforcement before final verification. Record current observed revision and results in the local candidate receipt or report, without editing the candidate after the run. Distinguish configured, observed and enforced. Require a valid case and a check-specific failing case for new required controls. Pre-commit runs cheap, staged, read-only checks. Affected/full verification can run deeper checks locally. Greenfield plans carry selected controls and proof criteria into setup and the final verifier. Missing warranted proof blocks handoff. Audits assess the same contract from repository and existing run evidence, identify gaps with an owner, and preserve existing review authority and scoring. Never install tools or run checks just because an audit found missing evidence.
>
> **Evidence owner:** `.claude/skills/harness-setup/references/harness-inventory.md` defines the inventory. A scan or benchmark proves only its measured scope. Keep ownership of security exceptions and performance acceptance with their existing protocols.
>
> **Controls split:**
>
> | Axis        | Type          | Examples                                                                      | Frequency        |
> | ----------- | ------------- | ----------------------------------------------------------------------------- | ---------------- |
> | Feedforward | Computational | `.editorconfig`, strict compiler flags, enforced module boundaries            | Always-on        |
> | Feedforward | Inferential   | `CLAUDE.md` conventions, skill prompts, architecture notes, pattern catalogs  | Always-on        |
> | Feedback    | Computational | Linters, type checks, selected architecture tests, fault/mutation checks where useful, CI gates | Local/commit → CI |
> | Feedback    | Inferential   | `/code-quality-review` skill, `/production-readiness-review`, `/security-audit`, LLM-as-judge passes         | Post-commit → CI |
>
> **Test-strength evidence — protect intent, choose signals by risk and fit.** Line coverage is diagnostic. Choose standing harness checks by the project's stack and budget, including assertion-intent review, scoped fault injection, property checks, contract checks or a focused defect probe. Only gate the build on a meaningful threshold the team can maintain. Require no universal mutation score, tool or manual drill as part of each build. Per-change verification still owes the failure evidence required by `SYNC:verify-last-order` and `SYNC:test-review-gate`, even when the project selects no standing mutation tool. See `SYNC:engineering-foundation-gate` **F4**.
>
> **Three harness types:**
>
> 1. **Maintainability** — Complexity, duplication, line-coverage (diagnostic only — never a gate), style. Easiest: rich deterministic tooling.
> 2. **Architecture fitness** — Module boundaries, dependency direction, performance budgets, observability conventions, and **build scalability** (an unchanged module is not rebuilt; the affected-only set is computable because dependencies are declared; cache hit-rate is measured, not assumed). Build scoping belongs here because it is enforced by the same boundary declarations — unenforced boundaries decay until the affected set is "everything".
> 3. **Behaviour** — Functional correctness. Assert important owned outcomes; add mutation, property, contract, or change-coverage sensors when their benefit and tool support justify them. Line coverage stays a diagnostic.
>
> **Keep quality left:** pre-commit sensors fire first (cheap), CI sensors fire second, post-review last (expensive).
>
> **Research-driven:** Never hardcode tool choices. Detect tech stack → research ecosystem → present top 2-3 options → user decides. Enforce strictest defaults; loosen only with explicit approval.
>
> **Harnessability signals:** Strong typing, explicit module boundaries, opinionated frameworks = easier to harness. Treat these as greenfield architectural choices, not just style preferences.
