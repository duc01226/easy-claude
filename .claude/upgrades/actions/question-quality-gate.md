---
id: question-quality-gate
kind: notice
title: Question quality gate and just-in-time reminder
added: 2026-12-03
covers:
  - hooks:PostToolUse@25001ba2c92f
  - hooks:UserPromptSubmit@066ec8ac41cd
---

The framework now ships one universal rule for asking the user anything: put a short context brief in normal message text before the question tool, then offer 2–4 real options, each with its gain, cost, who pays and reversibility, the recommended option first with its reason. The same rule covers the four supported hosts: Claude Code `AskUserQuestion`, Codex `request_user_input`/`request_user_input_async`, OpenCode `question` and Antigravity `ask_question`.

- **What you may notice:** on a question-likely prompt, a compact reminder of the brief and the option fields; after a structurally weak closed-choice question, a gap-only reminder. Both are advisory, deduplicated per session and fail open. The universal gate itself is delivered with the rest of the universal bundle.
- **Context cost:** the gate adds about 3,700 characters to the universal delivery; the interview protocol now references it instead of repeating its card rules.
- **Disable the reminder:** set `CK_QUESTION_QUALITY_REMIND=0` or remove its two registrations from your hooks file; the universal gate remains.
- **No action required.** Do not hand-edit `.agents/`, `.codex/` or `.opencode/`; the next `/framework-update` carries the generated mirrors. The gate is guidance, not a blocking validator: tests prove the rule ships and the reminder behaves, not that a model follows it.
