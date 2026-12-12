---
id: parallel-simplification-review
kind: notice
title: Change review runs simplification alongside its initial checks
added: 2026-12-12
covers:
  - workflow:workflow-review-changes@f7a281404fa0
---

In fix-loop mode, the code simplifier reviews eligible source changes alongside correctness and harness review. The simplifier reports behavior-preserving proposals on the same diff. The coordinator waits for the reports, validates findings, and owns any repairs.
