# Sub-Agent Selection Guide

> **Purpose:** Canonical routing contract for the Claude Code skills harness.
> When a skill spawns a sub-agent, consult this guide to select the correct agent type.
> Prevents the `code-reviewer` catch-all antipattern that dilutes specialized analysis quality.

---

## Sub-Agent Decision Table

| Domain                        | Sub-agent type             | Key specialization                                            |
| ----------------------------- | -------------------------- | ------------------------------------------------------------- |
| Code review (general quality) | `code-reviewer`            | Patterns, conventions, code smells, SOLID                     |
| Architecture review           | `architect`                | Cross-service, ADR creation, system-level security/perf       |
| Security audit                | `security-auditor`         | OWASP, auth flows, injection, CVE, microservices boundaries   |
| AI-feature review (plan or code) | `ai-engineering-reviewer` | LLM calls, prompts, agents, RAG, tool use / MCP, evals, guardrails, cost, safety — spawn when `node .claude/scripts/ai-signal-scan.cjs --base <review base>` reports `status: surface`, or the diff or plan changes a model call, prompt, agent, tool an assistant uses, retrieval or eval; also for an audit of a whole assistant. `clean` is a hint: skip only when the diff shows none of these either. `unknown` → fallback search or run |
| Performance analysis          | `performance-optimizer`    | N+1, query plans, bundle size, memory, RxJS, change detection |
| Database / migrations         | `database-admin`           | Schema, index impact, locking, replication, backup/restore; use `/db-migrate --mode=review` for the migration lifecycle verdict |
| E2E tests                     | `e2e-runner`               | Test generation, visual baselines, TC spec traceability       |
| Integration tests             | `integration-tester`       | Microservice test gen, TC traceability, CQRS test patterns    |
| Frontend UI/UX                | `ui-ux-designer`           | Component design, accessibility, responsive, design tokens    |
| Backend feature †             | `backend-developer`        | Configured backend implementation (CQRS, repos, events)       |
| Frontend feature †            | `frontend-developer`       | Configured frontend implementation                            |
| Parallel fullstack            | `fullstack-developer`      | Multi-file parallel phases with file ownership boundaries     |
| Git operations                | `git-manager`              | Commit, push, PR — conventional commits, hook enforcement     |
| Research                      | `researcher`               | Web research, library docs, technology evaluation             |
| Planning                      | `planner`                  | Implementation plans, trade-off analysis                      |
| Test running                  | `tester`                   | Test execution, failure analysis, coverage reports            |
| Debugging                     | `debugger`                 | Root cause investigation, log analysis, CI/CD failures        |
| Documentation                 | `docs-manager`             | Doc updates, doc-code sync, staleness detection               |
| Journal/retro                 | `journal-writer`           | Lessons, retrospectives, post-mortem logging                  |
| Spec compliance               | `spec-compliance-reviewer` | Verify implementation matches spec (before code-reviewer)     |
| Codebase exploration (internal) | `/investigate`                  | Main-session file/symbol search with graph-backed tracing |
| Codebase exploration (delegated) | `researcher`         | Read-only landscape research in a scoped report |
| Greenfield / inception        | `solution-architect`       | New project DDD modeling, tech stack selection                |
| Knowledge synthesis †         | `knowledge-worker`         | Research synthesis, structured reports, market analysis       |

> **† Dormant routing target** — agent is defined under `.claude/agents/` but **no skill currently hard-dispatches it** (grep-verified 2026-06-16: these names appear only here, or in prose, never as a spawned `subagent_type`). Until a skill wires them, route the work via the role's same-name `/`-skill, or the listed generalist — `fullstack-developer` (backend/frontend feature) · `researcher` (knowledge synthesis). Rows are retained as available targets (not deleted) so the routing contract stays complete; consolidation may remove them once their roles are confirmed skill-only.

---

## Anti-Pattern: The code-reviewer Catch-All

**NEVER** use `code-reviewer` as default for specialized domains:

| Symptom                                           | Correct fix                                             |
| ------------------------------------------------- | ------------------------------------------------------- |
| Architecture review spawning `code-reviewer`      | Switch to `architect`                                   |
| Security review Round 2 spawning `code-reviewer`  | Switch to `security-auditor`                            |
| Migration review spawning `code-reviewer`         | Switch to `database-admin`                              |
| E2E test generation delegating to `code-reviewer` | Switch to `e2e-runner`                                  |
| Integration test audit spawning `code-reviewer`   | Switch to `integration-tester`                          |
| AI-feature plan or diff (model calls, prompts, agents, RAG, tools) reviewed by `code-reviewer` | Switch to `ai-engineering-reviewer` |
| Performance round delegated to `code-reviewer`    | Use `performance-optimizer` when the round uses a sub-agent |

---

## Routing Decision Flow

1. **Identify domain** of the task (see decision table above)
2. **Check for `## Sub-Agent Type Override`** section in the skill's SKILL.md
3. **If override exists** → use the specified `subagent_type` — do NOT revert to `code-reviewer`
4. **If no override** → consult this table, select the domain-specific agent
5. **Default to `code-reviewer`** ONLY when domain = "general code quality" with no specialized context

---

## Round Structure for Quality Loops

| Round    | Purpose                                     | Agent                                                 | Memory                 |
| -------- | ------------------------------------------- | ----------------------------------------------------- | ---------------------- |
| Round 1  | Proactive analysis or main-session analysis | Main session, or a domain-specific agent (e.g., `performance-optimizer`) when the round uses one | —                      |
| Rounds 2–10 | Post-fix re-verification with fresh eyes  | Fresh pass; a NEW domain-specific agent when the round uses one | A sub-agent: ZERO memory; inline: re-read from disk |
| Max      | 10 rounds                                    | Then escalate to user via `ask user question tool`           | —                      |

**Key rules:**

- When a round uses a sub-agent, never reuse one from an earlier round — start a NEW `Agent` call
- Clean Round 1 ENDS the review. When issues found, fix → fresh re-review of the settled target: re-read it from disk; a sub-agent is your call when the risk justifies its cost (a main agent rationalizes its own work; fresh eyes catch dismissed findings).
- Main agent READS sub-agent reports — NEVER filters or overrides findings

---

## Generic / Cross-Project Applicability

This guide is project-agnostic in structure. **Most agent types are project-defined custom agents shipped with this framework under `.claude/agents/`** — only `Explore`, `Plan`, and `general-purpose` are built into the Claude Code harness. Reference the correct `subagent_type` in `Agent` tool calls; the custom agents must be present in `.claude/agents/` for their `subagent_type` to resolve.

The skills harness enforces specialization via `## Sub-Agent Type Override` blocks in each SKILL.md.
Update those blocks — not this guide — when project-specific routing decisions differ.
