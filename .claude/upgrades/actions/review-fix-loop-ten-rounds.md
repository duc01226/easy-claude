---
id: review-fix-loop-ten-rounds
kind: notice
title: Review fix loops now default to a maximum of ten rounds
added: 2026-12-28
---

Review and audit fix loops now allow up to ten rounds by default, up from five, across the shared
policy, skills, workflow callers and host projections. A clean review still finishes as soon as current
evidence clears the bar. Unresolved blocking findings or failed required checks at round ten require an
explicit bounded extension decision. Expect the longest loops to cost up to twice as much as before.

Saved review records use policy version 9. Older records stay on disk and cannot be resumed or
overwritten under this version. A fresh current-policy run is required, with the prior findings and
spent-round history retained by the coordinator.

Tell the user about the new default and the saved-record compatibility boundary when applying this
update.
