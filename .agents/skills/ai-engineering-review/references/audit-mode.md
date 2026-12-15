# AI engineering review — Audit Mode (`--mode=audit`)

> Read when `--mode=audit` is selected or the user asks to audit an existing assistant or AI feature as a whole, not a change. Phases, gates and validation in `SKILL.md` still apply; this file states how an audit finds its scope and what it adds.

## Audit Mode (`--mode=audit`)

> **Use when** the target is a running or finished assistant, agent or AI feature and the question is "what is missing, and what should we fix first?". A diff uses `--mode=code`; a plan uses `--mode=plan`.
>
> **Read-only.** An audit never fixes. With `--fix-loop`, state the conflict, run the audit and hand the findings to `$plan`.
>
> 1. **Phase 0** also loads `.claude/skills/shared/protocols/ai-assistant-gate.md` (`AS-1`–`AS-8`) and `.claude/docs/ai-assistant-cases.md` when the target chooses between tools or serves open-ended requests. Otherwise mark `AS-*` and §Q `N/A` with the reason.
> 2. **Phase 1 — find the whole surface, not a change set.** `ai-signal-scan.cjs` classifies files it is given, so do not read its answer as the inventory. Start from the assistant's entry point and trace: agent loop → prompts → tool registration → tool handlers → data sources → output sinks → model configuration → evals → traces. Count tools where they are **registered** (attribute, decorator, schema file, OpenAPI import, MCP server), never from documentation. Record what could not be found.
> 3. **Phase 2** fills the surface map and trust table, then the audit tables of checklist §Q: tool inventory, capability map, tool card, languages and models, case coverage. Build the capability map from the product's own actions and roles (menus, routes, permissions), then match tools to it; a map built from the tool list cannot show what is missing.
> 4. **Measure, never guess.** Definition tokens come from the provider's count or usage data; per-language and per-model results come from eval output. Without them write `NOT VERIFIABLE` and name the command or run that settles it. Never call a paid model or run a write tool to find out.
> 5. **Phases 3–6** run in full over the whole feature, with §Q. For a large tool set, card every write tool and a stated sample of the reads, chosen by use and risk.
> 6. **Language and weak-model check.** Follow one real request per supported language and per model profile through the code: what selects the tools, what the search receives, which argument values change language, which profile applies. Cite the line where each could fail.
> 7. **Output** — `tmp/reports/ai-engineering-review-{date}-{slug}.md` with the normal report plus the audit tables and a **fix order**: first what exposes data or acts wrongly, then what blocks a user group, language or model, then quality and cost. Each step names its findings, owner and the eval that proves it. The top-10 cap does not apply; cluster repeated tool-card failures by shared owner.
> 8. **Phase 8** validates the findings. Return the report path, the verdict, the fix order and the cases nobody tests.
