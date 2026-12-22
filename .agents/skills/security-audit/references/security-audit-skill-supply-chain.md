# Security audit — D3 Dependency & Supply-Chain Security (all package ecosystems)

> Read when D3 is in scope: `deps`, `vet`, `full`, or `changes` with a manifest or lockfile change.

Review the project's actual dependency ecosystems and installation policy. Installation and build hooks can inherit the installing process's access to credentials, local files and publishing rights. Verify source and execution policy at the owner before installing third-party code.

**Install-time execution audit:**

- [ ] Identify direct and transitive dependencies that can execute lifecycle hooks, native builds, build plugins or packaging scripts. Review new executable dependencies before merging. Use the ecosystem guidance owned by `.claude/skills/package-upgrade/references/ecosystems.md` for the detected package managers.
- [ ] Check the project's controls for install-time execution, explicit approvals, reproducible dependency resolution and release age where supported.

**Lockfile & version integrity:**

- [ ] Verify that CI installs the approved resolved dependency set without silently rewriting it. Require lockfile integrity where the ecosystem supports it.
- [ ] Verify resolved package sources against the project's approved registries and artifact sources.
- [ ] Check that version constraints and pins support the intended upgrade and verification policy, especially for security-sensitive packages.
- [ ] After any disclosed incident: check lockfile for known-compromised versions

**Vulnerability & reputation scan:**

- [ ] Read the project's existing scanner result first: the CI or scheduled scan job, or the scanners declared in `docs/project-config.json` → `dependencySecurity.scanners`.
- [ ] Otherwise run, for every ecosystem the repository uses, the scanner rows of `.claude/skills/package-upgrade/references/ecosystems.md` (the one owner of per-ecosystem commands; do not keep a second list here). When the project declares OSV-Scanner, or no declared or native scanner covers every ecosystem, use the **OSV-Scanner runbook** in the same file; an exit of `127` (tool error) or `128` (no packages found) is a blocked scan, never a clean one.
- [ ] Record the scanner identity, version, scope, native exit and normalized outcome as redacted [audit evidence](audit-evidence.md#scanner-evidence). Preserve D3 for manifest or lockfile changes even when a separate diff reviewer skips those files.

- [ ] Check package identity, confusingly similar names, unusual release activity and whether the published artifact matches the claimed source.
- [ ] Check resolved transitive dependencies and deployed base images where applicable. Record any part of the inventory the configured scanners do not cover.
- [ ] Outdated packages with known exploits prioritized by reachability (is the vulnerable API actually called? — grep/read the callers; an optional graph `callers_of` may add hints)
- [ ] Check the support lifecycle of deployed runtimes and frameworks against the maintainer's published policy. Record unsupported versions even when advisory scanners report no findings.
- [ ] Reachability lowers priority only: it never closes or accepts an advisory by itself (`dependency-fix-at-owner`, read `.claude/skills/shared/protocols/dependency-fix-at-owner.md`). Static reachability is weak for dynamic languages.

**Remediation:** this audit reports. When the user asks for the vulnerable packages to be fixed, hand the findings to `$package-upgrade --mode=remediate`, which fixes each advisory at the package that owns it and proves the result with a re-scan.
