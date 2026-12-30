---
module: skills
service: framework.WorkflowExecution
feature_code: DSC
status: draft
owner: Framework maintainers
scope_mode: FRAMEWORK-LIBRARY
last_updated: '2026-12-30'
large_idea_decomposition:
  outcome_slices: [S1 proportional guidance, S2 evidence assessment, S3 lifecycle verification]
  dependencies_order: [S1, S2, S3]
  non_goals: [deployment redesign, automatic acceptance, universal budgets]
  risks_evidence: [missed work, stale reuse, shared resources, negative controls]
  deferred_work_owner: Project maintainers own local measurement milestones
---

# Development scalability

> The principle applies to any project. A repeatable manual check with witnessed outcomes is valid evidence. No particular language, packaging model or automation is required.

## Contents

- [Overview](#1-overview)
- [Glossary](#2-glossary)
- [User Stories & Acceptance Criteria](#3-user-stories--acceptance-criteria)
- [Business Rules](#4-business-rules)
- [Domain Model](#5-domain-model)
- [Process Flows & Interaction Surface](#6-process-flows--interaction-surface)
- [Permissions & Roles](#7-permissions--roles)
- [Test Specifications](#8-test-specifications)

## 1. Overview

A maintainer compares the effort of validating a small change with the work it actually affects. The assessment covers development, build, test, delivery, shared capacity, storage and long-term maintenance alongside existing runtime and data growth reviews. It informs [review quality](README.ReviewQuality.md) without changing how scores or release decisions are made.

## 2. Glossary

| Term | Meaning |
|---|---|
| Useful feedback | First result on which the author can act, including a failure |
| Trustworthy result | Completion of all required checks for the exact work under review |
| Reach | Work directly or indirectly affected, including preparation |
| Budget | Project-owned limit tied to a workload and environment |
| Control | Deliberately wrong example that a safeguard must detect |

## 3. User Stories & Acceptance Criteria

### US-DSC-01 — Plan for growth
As an architect I want to know when today's simple approach will become too costly.
- AC-DSC-01 — Before execution is possible I see assumptions, targets, the responsible owner, proof method and first runnable milestone. Afterward I see measurements or an explicit gap.
- AC-DSC-02 — I can keep one inexpensive full check when it meets both needs. Each deferred improvement names its trigger.

### US-DSC-02 — Challenge a result
As a developer I want to know whether quick feedback is complete and belongs to my change.
- AC-DSC-03 — I can compare expected reach with work selected, performed, repeated and omitted, including setup and cleanup.
- AC-DSC-04 — I can see whether reuse saved work and separately whether a wrong result was rejected.
- AC-DSC-05 — I can identify interference, capacity pressure and unsafe recovery across sessions.

### US-DSC-03 — Review deterioration
As a reviewer I want to prioritize remedies without changing acceptance authority.
- AC-DSC-06 — I can trace findings to comparable evidence, impact at growth, effort, trade-offs and a verification step.
- AC-DSC-07 — I see focused checks when a change expands reach, and no expensive exercise on unrelated work.

## 4. Business Rules

- BR-DSC-01 [HARD] Judge the current and expected logical workload. A proposed capability earns no observed credit. An exclusion needs a reason and revisit trigger. Keep the existing minimum proof for a small project.
- BR-DSC-02 [HARD] Unknown reach expands verification. A known empty selection is skipped. Omitted required work, inconclusive evidence and focused checks alone cannot establish authoritative success.
- BR-DSC-03 [HARD] Distinguish saved work, trusted deliverables and current verification. Invalid, interrupted, untrusted or mismatched results require safe recomputation or explicit failure. A speed improvement cannot compensate.
- BR-DSC-04 [HARD] Each session must establish its own result. Assess combined demand and recovery. Protect active resources even when reclaiming abandoned work.
- BR-DSC-05 [HARD] For expected growth assess an isolated edit, unchanged repeat, shared change, tenfold growth, concurrent work, restart and a deliberate wrong result. Keep measurements, estimates, assumptions and targets distinct. Only compare like workloads.
- BR-DSC-06 [HARD] Preserve existing scores, severity and authority. Required omissions block creation where warranted. Existing gaps in an audit receive prioritized incremental advice. Mandatory checks remain binding.
- BR-DSC-07 [SOFT] Prefer the least complex approach that meets expected growth. Assign costly experiments to an explicit or scheduled exercise.

## 5. Domain Model

A project assessment groups concerns about one workload. Each concern records requirement, applicability, evidence, current capability, risk, growth impact, prevention, effort, trade-offs, verification and revisit trigger. Capability distinguishes configured, observed, mechanically enforced, missing, unverified, not applicable and over-engineered. Enforced requires proof of rejection. Observations identify their work, environment and measurement window. No new persistent work record is created.

## 6. Process Flows & Interaction Surface

The owner describes the expected work and budget. The architect compares choices and names unavoidable whole-system work, its justification, mitigation and bound. At first execution the maintainer records a baseline. Later changes revisit affected concerns. Reviewers compare waiting, preparation, building, testing and cleanup with elapsed time through first feedback and final validation. They inspect the slowest dependent sequence and the cost of retries, then propose the smallest verifiable improvement. A failed control invalidates the corresponding claim until fresh proof exists.

The assessment is a report. There is no graphical interface or navigation.

## 7. Permissions & Roles

Project owners set local budgets and accept trade-offs. Authors supply evidence. Reviewers assess it and disclose gaps. Assessment grants no authority to run costly work, delete resources, approve a release or replace required checks.

## 8. Test Specifications

### Core Operations

#### TC-DSC-001: Keep a single inexpensive path [P1]

**Objective:** Keep a single inexpensive path.

**Business Intent / Invariant Guarded:** AC-DSC-02 — Keep the full check and state when to reconsider.

**Preconditions:** A small utility completes its full check inside budget.

**Real-World Reachability:** One owner maintains a utility with one logical unit.

**Demo Flow:** Given this situation, when the owner compares cost and coverage, then no split is prescribed. A repeat over five minutes reopens the decision.

**Expected Result:** Keep the full check and state when to reconsider.

**Acceptance Criteria:** No split is prescribed. A repeat over five minutes reopens the decision.

**Test Data:** A repeated full check takes four minutes against a five-minute target and covers every required check.

**Edge Cases:** A missing measurement leaves the claim unverified.

**Evidence:** [Source: test/development-scalability/TC-DSC-001]

**Related Behaviors:** BR-DSC-01.

**CoveredBy:** .claude/scripts/tests/development-scalability.test.cjs::TC-DSC-001

**Status:** Untested

#### TC-DSC-002: Find preparation that dominates feedback [P1]

**Objective:** Find preparation that dominates feedback.

**Business Intent / Invariant Guarded:** AC-DSC-03 — Show the excess preparation separately from test time.

**Preconditions:** One edit selects a single test but starts all services.

**Real-World Reachability:** A maintainer adds one check to an existing service.

**Demo Flow:** Given this situation, when the reviewer follows elapsed time to the first useful result, then the report flags preparation and identifies the extra services even though only one test ran.

**Expected Result:** Show the excess preparation separately from test time.

**Acceptance Criteria:** The report flags preparation and identifies the extra services even though only one test ran.

**Test Data:** The check takes two seconds after 90 seconds of preparation against a 30-second total target.

**Edge Cases:** Overlapping steps do not inflate elapsed time.

**Evidence:** [Source: test/development-scalability/TC-DSC-002]

**Related Behaviors:** BR-DSC-05.

**CoveredBy:** .claude/scripts/tests/development-scalability.test.cjs::TC-DSC-002

**Status:** Untested

### Business Workflow Tests

#### TC-DSC-031: Carry the assessment from design to audit [P1]

**Objective:** Carry the assessment from design to audit.

**Business Intent / Invariant Guarded:** AC-DSC-07 — Show a scoped review and ranked remedy with effort, impact and proof.

**Preconditions:** A growing project moves from design to its first working release.

**Real-World Reachability:** The same team reviews an initial design and a later shared change.

**Demo Flow:** Given this situation, when a shared dependency changes and a later audit compares the baseline, then the affected review names the added consumers, effort and next check. The wording change requires no experiment.

**Expected Result:** Show a scoped review and ranked remedy with effort, impact and proof.

**Acceptance Criteria:** The affected review names the added consumers, effort and next check. The wording change requires no experiment.

**Test Data:** A change to shared rules adds three consumers while an unrelated wording change adds none.

**Edge Cases:** An unrelated copy edit starts no measurement campaign.

**Evidence:** [Source: test/development-scalability/TC-DSC-031]

**Related Behaviors:** BR-DSC-07.

**CoveredBy:** .claude/scripts/tests/development-scalability.test.cjs::TC-DSC-031, .claude/hooks/tests/suites/architecture-modes-merge.test.cjs::TC-DSC-031

**Status:** Untested

### Business Edge Case Tests

#### TC-DSC-051: Refuse misleading evidence [P1]

**Objective:** Refuse misleading evidence.

**Business Intent / Invariant Guarded:** AC-DSC-06 — Explain the invalid evidence without repeating private content or granting success.

**Preconditions:** A contributor supplies an incomplete report.

**Real-World Reachability:** An author submits a cut-off report after cancellation.

**Demo Flow:** Given this situation, when a reviewer tries to use it for approval, then the first report can be read. The second yields an error without exposing the marker.

**Expected Result:** Explain the invalid evidence without repeating private content or granting success.

**Acceptance Criteria:** The first report can be read. The second yields an error without exposing the marker.

**Test Data:** A valid report followed by a truncated copy carrying a synthetic marker.

**Edge Cases:** Oversized evidence and contradictory counts are also rejected.

**Evidence:** [Source: test/development-scalability/TC-DSC-051]

**Related Behaviors:** BR-DSC-02.

**CoveredBy:** .claude/scripts/tests/development-scalability.test.cjs::TC-DSC-051

**Status:** Untested

### Invariant / Property Tests

#### TC-DSC-071: Keep promises separate from proof [P1]

**Objective:** Keep promises separate from proof.

**Business Intent / Invariant Guarded:** AC-DSC-01 — Only actual results earn observed credit and enforcement requires a demonstrated rejection.

**Preconditions:** Projects range from proposed to executable.

**Real-World Reachability:** A new team has no running project yet.

**Demo Flow:** Given this situation, when owners compare targets with evidence, then before execution the report names an owner, method and milestone. A missed milestone is visible as a proof gap.

**Expected Result:** Only actual results earn observed credit and enforcement requires a demonstrated rejection.

**Acceptance Criteria:** Before execution the report names an owner, method and milestone. A missed milestone is visible as a proof gap.

**Test Data:** All stages from initial design through first execution with measured and proposed results.

```yaml
inputDomain: "All project sizes and stages with optional evidence"
invariant: "For all such inputs, only actual results earn observed credit and enforcement requires a demonstrated rejection"
boundaryCounterCase: "Configuration alone cannot establish success"
```

**Edge Cases:** Configuration alone cannot establish success.

**Evidence:** [Source: test/development-scalability/TC-DSC-071]

**Related Behaviors:** BR-DSC-01.

**CoveredBy:** .claude/scripts/tests/development-scalability.test.cjs::TC-DSC-071

**Status:** Untested

#### TC-DSC-072: Protect every affected consumer [P1]

**Objective:** Protect every affected consumer.

**Business Intent / Invariant Guarded:** AC-DSC-03 — Unknown reach requires full verification and all required consumers must be accounted for.

**Preconditions:** A shared change may reach dependent work.

**Real-World Reachability:** The team replaces a shared rule used by two groups.

**Demo Flow:** Given this situation, when authors narrow the checks, then replacing one required result with an unrelated result is detected. A known empty set is skipped.

**Expected Result:** Unknown reach requires full verification and all required consumers must be accounted for.

**Acceptance Criteria:** Replacing one required result with an unrelated result is detected. A known empty set is skipped.

**Test Data:** All subsets of required checks, their replacements and unknown reach.

```yaml
inputDomain: "All selections including empty, incomplete and expanded sets"
invariant: "For all such inputs, unknown reach requires full verification and all required consumers must be accounted for"
boundaryCounterCase: "One required consumer absent prevents a complete result even at equal counts"
```

**Edge Cases:** One required consumer absent prevents a complete result even at equal counts.

**Evidence:** [Source: test/development-scalability/TC-DSC-072]

**Related Behaviors:** BR-DSC-02.

**CoveredBy:** .claude/scripts/tests/development-scalability.test.cjs::TC-DSC-072

**Status:** Untested

#### TC-DSC-073: Separate speed from correctness [P1]

**Objective:** Separate speed from correctness.

**Business Intent / Invariant Guarded:** AC-DSC-04 — Report savings separately and withhold trust until the control is rejected.

**Preconditions:** Repeated work can reuse previous results.

**Real-World Reachability:** An author repeats a check after removing an input.

**Demo Flow:** Given this situation, when the owner compares repeat cost and a deliberately wrong result, then the repeated check can show time saved while correctness remains unverified or fails.

**Expected Result:** Report savings separately and withhold trust until the control is rejected.

**Acceptance Criteria:** The repeated check can show time saved while correctness remains unverified or fails.

**Test Data:** All combinations of input changes, producer trust, reuse and deliberate rejection evidence.

```yaml
inputDomain: "All combinations of reuse, provenance, relevant input changes and rejection evidence"
invariant: "For all such inputs, report savings separately and withhold trust until the control is rejected"
boundaryCounterCase: "A fast hit on a deleted input cannot retain credit"
```

**Edge Cases:** A fast hit on a deleted input cannot retain credit.

**Evidence:** [Source: test/development-scalability/TC-DSC-073]

**Related Behaviors:** BR-DSC-03.

**CoveredBy:** .claude/scripts/tests/development-scalability.test.cjs::TC-DSC-073

**Status:** Untested

#### TC-DSC-074: Preserve independent concurrent work [P1]

**Objective:** Preserve independent concurrent work.

**Business Intent / Invariant Guarded:** AC-DSC-05 — Expose combined overuse and reject other sessions’ results or unsafe reclamation.

**Preconditions:** Sessions share capacity across shutdown and recovery.

**Real-World Reachability:** Two authors share a machine when one session stops.

**Demo Flow:** Given this situation, when a maintainer inspects combined demand and result ownership, then two individually affordable runs exceeding the shared allowance are flagged. Cleanup of live work invalidates recovery even if earlier records mark it abandoned.

**Expected Result:** Expose combined overuse and reject other sessions’ results or unsafe reclamation.

**Acceptance Criteria:** Two individually affordable runs exceeding the shared allowance are flagged. Cleanup of live work invalidates recovery.

**Test Data:** All combinations of live and abandoned sessions, overlapping ownership and aggregate demand.

```yaml
inputDomain: "All active and abandoned sessions with distinct or overlapping resources"
invariant: "For all such inputs, expose combined overuse and reject other sessions’ results or unsafe reclamation"
boundaryCounterCase: "Reclaiming a live resource invalidates recovery"
```

**Edge Cases:** Reclaiming a live resource invalidates recovery.

**Evidence:** [Source: test/development-scalability/TC-DSC-074]

**Related Behaviors:** BR-DSC-04.

**CoveredBy:** .claude/scripts/tests/development-scalability.test.cjs::TC-DSC-074

**Status:** Untested

#### TC-DSC-075: Compare equivalent work at growth [P1]

**Objective:** Compare equivalent work at growth.

**Business Intent / Invariant Guarded:** AC-DSC-06 — Show all seven scenarios or explicit proof gaps and limit comparisons to equivalent conditions.

**Preconditions:** An owner anticipates tenfold growth.

**Real-World Reachability:** An architect compares the current workload with a larger forecast.

**Demo Flow:** Given this situation, when reviewers compare baselines and targets across workloads, then each missing growth scenario is named. Estimates cannot replace a measured baseline.

**Expected Result:** Show all seven scenarios or explicit proof gaps and limit comparisons to equivalent conditions.

**Acceptance Criteria:** Each missing growth scenario is named. Estimates cannot replace a measured baseline.

**Test Data:** All combinations of matching and changed hardware, workload, stage and evidence class.

```yaml
inputDomain: "All workloads, stages, budgets and evidence classes"
invariant: "For all such inputs, show all seven scenarios or explicit proof gaps and limit comparisons to equivalent conditions"
boundaryCounterCase: "Changed hardware prevents a direct trend claim without normalization"
```

**Edge Cases:** Changed hardware prevents a direct trend claim without normalization.

**Evidence:** [Source: test/development-scalability/TC-DSC-075]

**Related Behaviors:** BR-DSC-05.

**CoveredBy:** .claude/scripts/tests/development-scalability.test.cjs::TC-DSC-075

**Status:** Untested

#### TC-DSC-076: Preserve authority [P1]

**Objective:** Preserve authority.

**Business Intent / Invariant Guarded:** AC-DSC-07 — Keep scores and required checks intact and attribute each decision to its existing owner.

**Preconditions:** A team receives an assessment.

**Real-World Reachability:** A release owner receives an apparently clean development report.

**Demo Flow:** Given this situation, when a reviewer considers release readiness, then a reviewer cannot grant release approval. A missing required capability blocks creation and yields advice in an existing-project audit.

**Expected Result:** Keep scores and required checks intact and attribute each decision to its existing owner.

**Acceptance Criteria:** A reviewer cannot grant release approval. A missing required capability blocks creation and yields advice in an existing-project audit.

**Test Data:** All creation and audit profiles with complete or incomplete mandatory proof.

```yaml
inputDomain: "All creation and audit profiles with complete or incomplete proof"
invariant: "For all such inputs, keep scores and required checks intact and attribute each decision to its existing owner"
boundaryCounterCase: "A clean focused result cannot authorize release"
```

**Edge Cases:** A clean focused result cannot authorize release.

**Evidence:** [Source: test/development-scalability/TC-DSC-076]

**Related Behaviors:** BR-DSC-06.

**CoveredBy:** .claude/scripts/tests/development-scalability.test.cjs::TC-DSC-076, .claude/hooks/tests/suites/architecture-modes-merge.test.cjs::TC-DSC-076

**Status:** Untested
