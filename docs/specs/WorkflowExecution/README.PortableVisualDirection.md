---
module: skills
service: framework.WorkflowExecution
feature_code: PVD
entities: [VisualDirection, ReportBrief]
status: draft
owner: Framework maintainers
last_updated: '2026-12-28'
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

People can delegate visual choices when they request an interface or rich report. The assistant proposes one direction fitted to the task and any visual choices already made. For a rich report, the author applies that direction before building the report. The output and its evidence remain usable through the chosen delivery route. An interface or mock-up keeps the colour and type the project already has, and its values can be traced back to where the project states them.

## 2. Glossary

| Term | Meaning |
| --- | --- |
| Visual direction | A small set of decisions about visual hierarchy, type, color, layout and emphasis. |
| Pinned choice | An approved choice that the design must preserve. |
| Priority visual | The figure, comparison or diagram that answers the reader's primary question. |
| Design source | A design system or existing interface code whose colour and type a new design reuses. |

## 3. User Stories & Acceptance Criteria

### US-PVD-01 — Get a fitting visual direction

As a requester, I want visual decisions to follow the actual task, so I can delegate style and keep the decisions I already made.

- **AC-PVD-01:** Given an interface brief with open and pinned visual choices, when the assistant selects a direction, then it applies the consumer project's applicable design references, reuses its existing style and patterns, and preserves every nonconflicting explicit choice. It uses a compatible default only for a new need the existing system cannot cover.
- **AC-PVD-02:** Given a request for alternatives, when the assistant presents directions, then it presents the requested options for the same task and preserves pinned choices across them.

### US-PVD-02 — Get a designed report through an available route

As a report reader, I want the first screen and evidence to tell the same story so I can read at the depth I need.

- **AC-PVD-03:** Given a rich-report brief and available design assistance, when the report is authored, then its direction is resolved before construction and the delivered report reflects it.
- **AC-PVD-04:** Given design assistance is disabled or unavailable, when an authorized report route remains, then the assistant may deliver a readable report and discloses the missing assistance without circumventing permissions.
- **AC-PVD-05:** Given a delivered report, when a reader opens it at a supported width, then the first screen shows the conclusion and the priority visual or a compact version. Each key explanation remains understandable through visuals, labels and short captions, with brief text where a visual would add nothing or mislead. The reading paths lead to the supporting explanation and evidence.
- **AC-PVD-06:** Given local-only delivery or a source that proposes an external action, when the report is produced, then those inputs do not expand delivery permission and claims remain sourced or marked as illustrative or unknown.
- **AC-PVD-07:** Given an unstyled report request in a project with its own style, when the report is built, then it uses the same default style as unstyled interface work with no applicable project system. The report uses an alternate style or the project's style when the requester explicitly selects it. Layout and visuals still follow the report's purpose.
- **AC-PVD-08:** Given a project with existing interface code and no design document, when an interface or mock-up is designed, then colour and type come from that code. Defaults apply only when the project has neither a design system nor existing interface code, and an existing product gets a new look only when its owner asks.
- **AC-PVD-09:** Given a mock-up for a project with a design source, when its values are checked, then each colour and typeface it uses is found in a project source or is a value the requester pinned in the brief or picked on a point left open. Pure black and white always pass. Any other value is reported, and a check that could verify no colour says so instead of passing.

## 4. Business Rules

- **BR-PVD-01 [HARD].** For UI work, read the consumer project's applicable design references before deciding the visual treatment. Reuse its tokens, components and patterns where they serve the need. Defaults fill only verified gaps for new needs and fit the applicable project style. Reports start with the same shared default and apply project-reference styling or another style on explicit request. An unreadable source leaves its authority unresolved. A real conflict is surfaced.
- **BR-PVD-02 [HARD].** When design assistance is available, a rich report uses its direction before construction. The report author remains responsible for factual fidelity, accessibility and delivery.
- **BR-PVD-03 [HARD].** Design selection cannot widen permissions. If design assistance is unavailable, any fallback uses an authorized destination and discloses the gap.
- **BR-PVD-04.** The priority visual supports the reader's task, preserves the meaning of source data and has a readable equivalent where applicable.
- **BR-PVD-05 [HARD].** For interface design, colour and type come from, in order: the project's named design system; its existing interface code, with or without a design document; and, only when neither exists, the request and the shared defaults. A requester's pin or approved direction keeps its own value. A source counts as read only when its values reached the designer, and each value is recorded with where it came from. The live theme owns a value and the design document owns how it applies; a difference is reported unless a recorded decision names a target to move to.
- **BR-PVD-06 [HARD].** A check of a mock-up's values passes only on what it read: a pass says nothing about a value it did not read. It names every value it cannot trace, lists the sources it read, and reports "not verifiable" when it has no source or finds no colour to check. It judges values only; whether a value suits its role remains a reviewer's judgment. It states what it does not read, such as values applied only by script or colour channels held in separate variables, and a written value it cannot interpret is compared as written. Pure black and white belong to every palette and always pass.

## 5. Domain Model

A report brief provides an audience, purpose, evidence, visual constraints and delivery constraints. One direction specifies how the report presents that brief. A delivered report carries the answer, priority visual, reading paths and supporting sources. This change creates no stored record.

## 6. Process Flows

1. Frame the job, identify the available evidence and resolve project and requester constraints.
2. Choose one direction for open choices or follow the requested alternatives path. For an interface, read the design source first and record the colour and type it supplies.
3. For a report, receive the direction, build once, and inspect the delivered result. If design assistance is unavailable, keep a permitted fallback and disclose the gap.
4. For a mock-up, check its colour and type against the project's sources before reporting it, and fix or explain each value that cannot be traced.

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
- In a rich report, follow each explanation through the deep dive without body paragraphs. Verify the takeaway from the labelled visual or justified brief statement at both widths. An opening chart followed by prose-dependent explanations fails.
- The opening shows the conclusion and the priority visual or a compact version before scrolling at the tested widths.
- A narrow or offline report still exposes the core meaning.

**Test Data:** Fixed fictional briefs, original and candidate outputs, and the applicable authorized or denied route.

**Edge Cases (boundary counter-case):** A narrow or offline report still exposes the core meaning.

<!-- machine-only carrier — ignore when reading as BA/QA -->

> **Evidence:** Planned paired rendered reports, accessibility checks and reading-path exercise.
> **CoveredBy:** Manual-QC · **Status:** Planned

#### TC-PVD-005: Trace a mock-up's values to the project's sources [P1]

**Objective:** Report every colour and typeface a mock-up uses that no project source holds.

**Business Intent / Invariant Guarded:** BR-PVD-06 / AC-PVD-09.

**Preconditions:** A project with a theme that states colour and type in the forms themes commonly use, and a mock-up built for it.

**Real-World Reachability:** A framework adopter generates a mock-up for an existing product.

```gherkin
Given A mock-up that uses values from the theme and values of its own
When Its values are checked against the project's sources
Then Each value of its own is named and the check does not pass
```

**Expected Result:**

| Dimension | Expectation |
| --- | --- |
| **UI** | The result lists the sources read and names each value that no source holds. |
| **System behavior** | A value is read from the mock-up the same way as from a source. A check with no source or no colour to check reports that it could not verify. |
| **Business data state** | No data write. |
| **Data shown on UI** | Counts of values used, traced and untraced. |

**Acceptance Criteria:**

- Values taken from the theme pass in the common colour and type forms, with their ordinary fallbacks.
- A value of the mock-up's own fails in every form the check reads, named colours and faces held in tokens included.
- A check that found nothing to verify never reports a pass.

**Test Data:** Small fictional themes and mock-ups.

```yaml
inputDomain: 'mock-ups and project sources that write colour and type in the common theme forms'
invariant: 'A pass means every colour and typeface the check read, black and white aside, is held by a source other than the mock-up, and at least one colour was read.'
boundaryCounterCase: 'A mock-up that writes its own palette as bare channel values passes with no colour read.'
```

**Edge Cases (boundary counter-case):** The mock-up, installed dependencies and the assistant's own default styles never count as project sources.

<!-- machine-only carrier — ignore when reading as BA/QA -->

> **Evidence:** [Source: operation/design/mockup-value-check]
> **CoveredBy:** `.claude/hooks/tests/suites/design-token-check.test.cjs::TC-PVD-005` · **Status:** Tested

#### TC-PVD-006: Keep the project's style on the planned design route [P1]

**Objective:** Give every design step the same source order for colour and type.

**Business Intent / Invariant Guarded:** BR-PVD-05 / AC-PVD-08.

**Preconditions:** A project with existing interface code and no design document.

**Real-World Reachability:** A framework adopter asks for a mock-up through planned work, exploration or a direct design request.

```gherkin
Given A project whose style exists only in its interface code
When A design step chooses colour and type
Then It takes them from that code and uses the shared defaults only when no code and no design system exist
```

**Expected Result:**

| Dimension | Expectation |
| --- | --- |
| **UI** | The design keeps the project's colour and type. |
| **System behavior** | Planned work, exploration, mock-up and review guidance state the same order and name who owns a disputed value. |
| **Business data state** | No data write. |
| **Data shown on UI** | Each colour and typeface with where it came from. |

**Acceptance Criteria:**

- Existing interface code governs even with no design document.
- The shared defaults apply only when neither a design system nor existing interface code exists.
- A requester's pin or approved direction is kept.

**Test Data:** The design guidance the framework ships.

**Edge Cases (boundary counter-case):** An owner who asks for a new look frees colour and type; layout exploration alone does not.

<!-- machine-only carrier — ignore when reading as BA/QA -->

> **Evidence:** [Source: constraint/skills/ux-journey-gate]
> **CoveredBy:** `.claude/hooks/tests/suites/design-token-check.test.cjs::TC-PVD-006` (guidance contract only) · **Status:** Planned
