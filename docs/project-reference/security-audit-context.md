# Security audit context

Read this when auditing easy-claude's security controls or changing its hook, skill, dependency, release or report boundaries. This document records the expected invariants and the evidence to seek. Record actual observations and unresolved assumptions in the audit report.

| Surface | Untrusted input or asset | Expected invariant and owner | Evidence to inspect |
| --- | --- | --- | --- |
| Hooks and subprocesses | Host events, project paths and tool arguments | Registered hooks and shared process helpers constrain authority at the filesystem or process boundary. Metadata cannot grant execution or broader filesystem access. | Canonical settings and hook entry points, process argument and path-boundary tests |
| Agent instructions and tools | Repository files, fetched pages, MCP results and model output | Host tool permissions and runtime controls define authority. Content under review cannot override the approved review rules or authorize an external side effect. | Host tool permissions, skill and agent contracts, negative permission evidence |
| Dependencies and framework distribution | Manifests, lockfiles, installers and published artifacts | Keep dependency checks on manifest and lockfile changes. Verify provenance and isolate untrusted execution from privileged credentials. | Configured scanner evidence, D3/D4 review, release workflow and artifact identity |
| Secrets and reports | Credentials, diagnostics and findings about open issues | D2 redacts before model intake. The audit coordinator keeps raw findings private. External publication is separately authorized. | Redacted scanner evidence and synthetic redaction exercise, report/export contract |
| Review evidence and CI | Stale reports, missing reviewer results, proposed policy changes | Expected scope is reconciled with current evidence before a clean verdict. The coordinator pins the approved framework and project policy sources before self-audit discovery. | Plan, result ledger, target and policy identities, approved versions of shared instructions and helper files, coverage fixtures and dispatch-only CI configuration |
