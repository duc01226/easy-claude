---
id: opencode-autocompact-500k
kind: notice
title: OpenCode defaults now enable 500K auto-compaction via compaction.buffer
added: 2026-12-07
---

The framework's canonical OpenCode defaults (`.claude/scripts/opencode/templates/opencode.recommended.json`)
now set `"compaction": { "auto": true, "buffer": 500000 }`. On OpenCode v2+, 1M-context models such
as `opencode-go/deepseek-v4.1-flash` auto-compact at 500,000 tokens (`context - 500,000`), and models
at or below 500K fall back to OpenCode's 15% default.

- **Projects that already have `.opencode/`:** the closing `/framework-update` sync updates
  `.opencode/opencode.recommended.json` and merges `compaction.buffer: 500000` into root
  `opencode.json` automatically (keeping project-only settings and user-chosen model limits).
- **Projects using OpenCode without `.opencode/`, or updated with `--no-sync`:** run
  `node .claude/skills/sync-opencode/scripts/run-opencode-sync.mjs` (`/sync-opencode`) to generate
  or update `.opencode/` and root `opencode.json`.
- **OpenCode v1.x compatibility:** `compaction.buffer` requires OpenCode v2+; OpenCode v1.x users
  should upgrade to v2+ or remove `buffer` locally.
