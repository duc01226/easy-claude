---
id: ui-verification-evidence
kind: notice
title: UI changes require design review, real journey checks and inspected screen evidence
added: 2026-12-03
---

UI-changing tasks and pull requests now plan and report three separate lenses:
source design/UX review, a real changed-journey E2E walkthrough, and inspection of
actual final-candidate screenshots and runtime logs. The existing skills and runner
are reused; a passing command alone is not visual approval. This applies even when
no E2E test file changed. A static review names the later final verifier.

If the app, runner, fixture or image-inspection capability is unavailable, a clearly
marked UNVERIFIED handoff may proceed with the attempted check, missing proof,
reason and next owner. No additional bypass question is needed. Known failed checks,
blocking UI defects and stricter project gates remain blocking. Screenshots stay local
unless the user separately agrees to attach them; baselines still need explicit acceptance.

Nothing to run. Read `.claude/docs/configuration/experience-verification.md` when
preparing evidence or interpreting the structural `ui-evidence` command. It checks
supplied metadata, never authenticates browsing or accepts a design for the owner.
