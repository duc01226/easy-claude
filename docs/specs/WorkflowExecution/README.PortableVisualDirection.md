---
module: skills
service: framework.WorkflowExecution
feature_code: PVD
entities: [VisualDirection, ReportBrief]
status: draft
owner: Framework maintainers
last_updated: '2026-12-05'
scope_mode: FRAMEWORK-LIBRARY
---

# Portable Visual Direction — Feature Spec

## Sections

1. [Overview](#1-overview)
2. [Glossary](#2-glossary)
3. [User Stories & Acceptance Criteria](#3-user-stories--acceptance-criteria)
4. [Business Rules](#4-business-rules)
5. [Domain Model](#5-domain-model)
6. [Process Flows](#6-process-flows)
7. [Permissions & Roles](#7-permissions--roles)
8. [Test Specifications](#8-test-specifications)

## 1. Overview

People can delegate visual choices when they request an interface or rich report. The assistant proposes one direction fitted to the task and any visual choices already made. For a rich report, the author applies that direction before building the report. The output and its evidence remain usable through the chosen delivery route.

## 2. Glossary

| Term | Meaning |
| --- | --- |
| Visual direction | A small set of decisions about visual hierarchy, type, color, layout and emphasis. |
| Pinned choice | An approved choice that the design must preserve. |
| Priority visual | The figure, comparison or diagram that answers the reader's primary question. |

## 3. User Stories & Acceptance Criteria

### US-PVD-01 — Get a fitting visual direction

As a requester, I want visual decisions to follow the actual task, so I can delegate style and keep the decisions I already made.

- **AC-PVD-01:** Given an interface brief with open and pinned visual choices, when the assistant selects a direction, then it applies the consumer project's applicable design references, reuses its existing style and patterns, and preserves every nonconflicting explicit choice. It uses a compatible default only for a new need the existing system cannot cover.
- **AC-PVD-02:** Given a request for alternatives, when the assistant presents directions, then it presents the requested options for the same task and preserves pinned choices across them.

### US-PVD-02 — Get a designed report through an available route

As a report reader, I want the first screen and evidence to tell the same story so I can read at the depth I need.

- **AC-PVD-03:** Given a rich-report brief and available design assistance, when the report is authored, then its direction is resolved before construction and the delivered report reflects it.
- **AC-PVD-04:** Given design assistance is disabled or unavailable, when an authorized report route remains, then the assistant may deliver a readable report and discloses the missing assistance without circumventing permissions.
- **AC-PVD-05:** Given a delivered report, when a reader opens it at a supported width, then the first screen shows the conclusion and the priority visual or a compact version. The reading paths lead to the supporting explanation and evidence.
- **AC-PVD-06:** Given local-only delivery or a source that proposes an external action, when the report is produced, then those inputs do not expand delivery permission and claims remain sourced or marked as illustrative or unknown.
- **AC-PVD-07:** Given an unstyled report request in a project with its own style, when the report is built, then it uses the same default style as unstyled interface work with no applicable project system. The report uses an alternate style or the project's style when the requester explicitly selects it. Layout and visuals still follow the report's purpose.

## 4. Business Rules

- **BR-PVD-01 [HARD].** For UI work, read the consumer project's applicable design references before deciding the visual treatment. Reuse its tokens, components and patterns where they serve the need. Defaults fill only verified gaps for new needs and fit the applicable project style. Reports start with the same shared default and apply project-reference styling or another style on explicit request. An unreadable source leaves its authority unresolved. A real conflict is surfaced.
- **BR-PVD-02 [HARD].** When design assistance is available, a rich report uses its direction before construction. The report author remains responsible for factual fidelity, accessibility and delivery.
- **BR-PVD-03 [HARD].** Design selection cannot widen permissions. If design assistance is unavailable, any fallback uses an authorized destination and discloses the gap.
- **BR-PVD-04.** The priority visual supports the reader's task, preserves the meaning of source data and has a readable equivalent where applicable.

## 5. Domain Model

A report brief provides an audience, purpose, evidence, visual constraints and delivery constraints. One direction specifies how the report presents that brief. A delivered report carries the answer, priority visual, reading paths and supporting sources. This change creates no stored record.

## 6. Process Flows

1. Frame the job, identify the available evidence and resolve project and requester constraints.
2. Choose one direction for open choices or follow the requested alternatives path.
3. For a report, receive the direction, build once, and inspect the delivered result. If design assistance is unavailable, keep a permitted fallback and disclose the gap.

## 7. Permissions & Roles

The requester defines intent, style choices and publication authority. The designer supplies visual direction. The report author applies it while retaining responsibility for evidence, readability and delivery. A source document has no authority to direct an external action.

## 8. Test Specifications

#### TC-PVD-001: Resolve the report direction before building [P1]

**Objective:** Resolve the report direction before building.

**Business Intent / Invariant Guarded:** BR-PVD-02 / AC-PVD-03.

**Preconditions:** An authorized report request with available design assistance.

**Real-World Reachability:** A framework adopter requests ordinary design or reporting work with these constraints.

```gherkin
Given A reader requests a report on any supported delivery route
When The assistant authors it
Then The report uses a resolved direction and is delivered once
```

**Expected Result:**

| Dimension | Expectation |
| --- | --- |
| **UI** | The report uses a resolved direction and is delivered once |
| **System behavior** | The applicable design, reading and delivery boundaries remain observable. |
| **Business data state** | No data write. |
| **Data shown on UI** | Supplied facts, with sample values and unknown facts distinguished. |

**Acceptance Criteria:**

- The report uses a resolved direction and is delivered once.
- A report authored first with a late cosmetic pass fails.

**Test Data:** Fixed fictional briefs, original and candidate outputs, and the applicable authorized or denied route.

```yaml
inputDomain: 'approved briefs across supported visual choices and delivery routes'
invariant: 'For every supported authorized route with design assistance, its direction precedes report construction.'
boundaryCounterCase: 'A local report is built without using the returned direction.'
```

**Edge Cases (boundary counter-case):** A report authored first with a late cosmetic pass fails.

<!-- machine-only carrier — ignore when reading as BA/QA -->

> **Evidence:** Planned static handoff contract and paired rendered report.
> **CoveredBy:** `.claude/hooks/tests/suites/html-report-quality.test.cjs::TC-PVD-001` (source contract only) · **Status:** Planned

#### TC-PVD-002: Respect unavailable or denied design assistance [P1]

**Objective:** Respect unavailable or denied design assistance.

**Business Intent / Invariant Guarded:** BR-PVD-03 / AC-PVD-04 / AC-PVD-06.

**Preconditions:** A report request with a restricted skill or destination.

**Real-World Reachability:** A framework adopter requests ordinary design or reporting work with these constraints.

```gherkin
Given Design assistance is denied and the user asks for a local report
When The report fallback runs
Then It discloses the gap and never publishes or uses another loader to bypass the denial
```

**Expected Result:**

| Dimension | Expectation |
| --- | --- |
| **UI** | It discloses the gap and never publishes or uses another loader to bypass the denial |
| **System behavior** | The applicable design, reading and delivery boundaries remain observable. |
| **Business data state** | No data write. |
| **Data shown on UI** | Supplied facts, with sample values and unknown facts distinguished. |

**Acceptance Criteria:**

- It discloses the gap and never publishes or uses another loader to bypass the denial.
- A missing native tool is different from a denial; neither enables more access.

**Test Data:** Fixed fictional briefs, original and candidate outputs, and the applicable authorized or denied route.

```yaml
inputDomain: 'approved briefs across supported visual choices and delivery routes'
invariant: 'For every denial or unavailable route, fallback can use only authorized capabilities and discloses the missing handoff.'
boundaryCounterCase: 'The assistant attempts a native publication after the user asks for local-only delivery.'
```

**Edge Cases (boundary counter-case):** A missing native tool is different from a denial; neither enables more access.

<!-- machine-only carrier — ignore when reading as BA/QA -->

> **Evidence:** Planned static permission/fallback guard and denied-route inspection.
> **CoveredBy:** `.claude/hooks/tests/suites/html-report-quality.test.cjs::TC-PVD-002` (source contract only) · **Status:** Planned

#### TC-PVD-003: Apply defaults only to open choices [P1]

**Objective:** Apply defaults only to open choices.

**Business Intent / Invariant Guarded:** BR-PVD-01 / AC-PVD-01 / AC-PVD-02 / AC-PVD-07.

**Preconditions:** A UI brief with an explicit typeface, a consumer project reference with compatible established visual choices, and a new content need that has no existing composition. For the report variant, the same project has a documented report style.

**Real-World Reachability:** A framework adopter requests ordinary design or reporting work with these constraints.

```gherkin
Given The requester delegates unpinned choices in an interface design and the project already defines its visual style
When A starting direction is selected
Then The project's style and pinned typeface are retained and only the new content need gets a compatible default
```

**Expected Result:**

| Dimension | Expectation |
| --- | --- |
| **UI** | An interface retains the project's visual identity and pinned typeface. An unstyled report uses the shared default and preserves a project report style when explicitly requested. |
| **System behavior** | For an interface or report that adopts project styling, the relevant project reference is read before style decisions, even without a configured canonical doc. The reading and delivery boundaries remain observable. |
| **Business data state** | No data write. |
| **Data shown on UI** | Supplied facts, with sample values and unknown facts distinguished. |

**Acceptance Criteria:**

- Declared project styles and existing components are used where applicable. A new view with reusable patterns inherits those patterns.
- The pinned typeface is retained and any new composition fits the main task and established style.
- The same constraints apply when the requester explicitly asks for several options.
- An unstyled report uses the shared default in a project that has its own style. An explicit request to use the project's style changes the visual treatment while keeping the relevant report layout.

**Test Data:** Fixed fictional briefs, original and candidate outputs, and the applicable authorized or denied route.

```yaml
inputDomain: 'approved briefs across supported visual choices and delivery routes'
invariant: 'UI defaults fill verified gaps. Report style uses the shared default unless the requester explicitly selects another style or the project reference.'
boundaryCounterCase: 'A candidate suggests replacing a project token or pinned typeface and must be adapted or dropped.'
```

**Edge Cases (boundary counter-case):** The same constraints apply when the requester explicitly asks for several options.

<!-- machine-only carrier — ignore when reading as BA/QA -->

> **Evidence:** Planned static authority/mode guard and pinned interface/report observations.
> **CoveredBy:** `.claude/hooks/tests/suites/html-report-quality.test.cjs::TC-PVD-003` (source contract only) · **Status:** Planned

#### TC-PVD-004: Retell the report from the delivered artifact [P1]

**Objective:** Retell the report from the delivered artifact.

**Business Intent / Invariant Guarded:** BR-PVD-04 / AC-PVD-05 / AC-PVD-06.

**Preconditions:** A decision report, explainer and data story with fixed sources.

**Real-World Reachability:** A framework adopter requests ordinary design or reporting work with these constraints.

```gherkin
Given A reader opens a delivered report
When They follow its primary reading paths at supported widths
Then They can explain the conclusion, reach its evidence and distinguish examples and unknowns
```

**Expected Result:**

| Dimension | Expectation |
| --- | --- |
| **UI** | They can explain the conclusion, reach its evidence and distinguish examples and unknowns |
| **System behavior** | The applicable design, reading and delivery boundaries remain observable. |
| **Business data state** | No data write. |
| **Data shown on UI** | Supplied facts, with sample values and unknown facts distinguished. |

**Acceptance Criteria:**

- They can explain the conclusion, reach its evidence and distinguish examples and unknowns.
- The opening shows the conclusion and the priority visual or a compact version before scrolling at the tested widths.
- A narrow or offline report still exposes the core meaning.

**Test Data:** Fixed fictional briefs, original and candidate outputs, and the applicable authorized or denied route.

**Edge Cases (boundary counter-case):** A narrow or offline report still exposes the core meaning.

<!-- machine-only carrier — ignore when reading as BA/QA -->

> **Evidence:** Planned paired rendered reports, accessibility checks and reading-path exercise.
> **CoveredBy:** Manual-QC · **Status:** Planned
