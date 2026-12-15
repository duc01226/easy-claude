---
id: ai-assistant-gate
kind: notice
title: Rules, cases and a whole-assistant audit for AI assistants
added: 2026-12-15
---

Projects that build an AI assistant or agent now get rules made for it (`AS-1`–`AS-8`): a capability map, large tool sets that load on demand, tool choice by meaning in every language, a tool quality card, the system prompt, one profile per model, and a case catalog for evals. Planning, building and `/ai-engineering-review` reach them by themselves. A project whose feature makes a single model call is told they do not apply.

To review an assistant you already have, run `/ai-engineering-review --mode=audit`. It is read-only and returns a tool inventory, a capability map, the gaps and a fix order.

Every session now carries one extra short line that tells the assistant to judge by meaning, in any language, whether the work calls a model. The file scan also recognises more local and agent libraries, so more files may be reported as AI code.

If your project declares its own `ai-feature-gate` class in `docs/project-config.json`, it keeps the signals you have; compare it with the built-in class to pick up the new ones. An in-house tool registry needs its own signal: see "Tailor AI-feature review to a project" in `.claude/docs/configuration/README.md`.
