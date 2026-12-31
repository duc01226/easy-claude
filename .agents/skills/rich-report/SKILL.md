---
name: rich-report
description: '[Documentation] Use when asked for a rich report, an interactive or visual report, or a standalone HTML report, document, explainer, or data story. Uses Codex Sites, Claude Artifacts, or local HTML.'
---

> Codex compatibility note:
> - Invoke `$skill-name`: load the registered `.agents/skills/<name>/SKILL.md` and execute it with Codex tools; no separate `Skill` tool or Claude mode switch is needed. When a workflow step or another skill names a skill, read that file in full yourself (every line, with no line limit; in parts only when output is cut off): a skill whose implicit invocation is off is never loaded for you. Author `.claude/**`; mirrors are generated.
> - Track steps before execution and keep progress/evidence current. Explicit skill requests execute their protocol. Use the native question tool for required questions.
> - Map foreign tool names to available host capabilities. A name mismatch needs no approval; an actually unavailable required capability stops with its step/evidence and a user question before adaptation.
> - Subagent authorization: when a skill is user-invoked or AI-detected and its protocol requires subagents, that skill activation authorizes use of the required `spawn_agent` subagent(s) for that task.
> - Preserve protocol order unless the user approves a deviation. Workflows use `$start-workflow`: gates stay fixed; other steps may flex with logged reasons and evidence.
> **[BLOCKING] Use the shared default style.** Read [Default visual style](../shared/default-visual-style.md), which also serves `ui-design`. Adopt another style or a project reference's visual rules only when the user explicitly requests them. Adapt the layout and visuals to the report's purpose.

> **[BLOCKING] Explain visually first.** Every key idea, from the opening through the deep dive, must be understandable without reading long paragraphs. Apply the [comprehension gate](#comprehension-gate) to every explanatory section before handoff.

## Quick Summary

**Goal:** Deliver a report that gives the reader the answer quickly, makes the priority obvious, and lets them go from zero understanding to full detail without guessing where to look.

**Summary:** Resolve the reader's question and delivery route, then build a layered report: one-sentence answer → at-a-glance big picture → why-it-matters and example → evidence and detail → glossary. Make every layer complete enough to stop at, and link each layer forward for readers who want depth. Check the rendered report, its reading paths and its actual destination before handoff.

**Workflow:** Identify audience and purpose → choose the native or local destination → get a report direction from ui-design → map summary-to-detail layers, priority visual and sections → build and check the report → run the comprehension gate → hand over the verified link or file.

**Key rules:**

- Use a private Codex Site in Codex, a private Claude Artifact in Claude, or standalone HTML under workspace `tmp/reports/` when neither native route is available.
- Write for **two readers**: a non-technical reader who knows nothing about the subject or project, and a junior developer who wants to understand it from zero. Define terms before use, give one concrete example per key idea, and add a Terms and acronyms appendix.
- Put the one-sentence answer, the **priority visualization** and a sticky table of contents on the first screen. Use plain words, an accessible color palette, and a reading guide with 30-second / 5-minute / full paths.
- Cite facts and chart data, label assumptions and limits, and verify navigation, interactions, reading paths and actual delivery before claiming success.

## Contents

- [Quick Summary](#quick-summary)
- [Reader contract](#reader-contract)
- [Frame the report](#frame-the-report)
- [Choose the destination](#choose-the-destination)
- [Resolve visual direction](#resolve-visual-direction)
- [Build for readers](#build-for-readers)
- [Verify and hand off](#verify-and-hand-off)
- [Closing Reminders](#closing-reminders)

## Reader contract

A report succeeds only when the intended reader can use it without the author in the room. Assume **zero prior knowledge** of the subject, the project, its architecture and its vocabulary. Two readers must both be served:

| Reader | What they need first | Where they stop |
| --- | --- | --- |
| **Non-technical reader** — uses the outcome, does not read code | A one-sentence answer, the big picture, why it matters, what to do next | After the at-a-glance section; they never need the evidence or technical detail to act |
| **Junior developer or new team member** — knows general programming, not this project | The same plain-language start, then how it works, the key parts in reading order, and one worked example | After the deep-dive explanation and glossary; technical appendices are optional depth |

**Layer the report so each level is complete on its own and links to the next:**

| Layer | Content | Reader question it answers |
| --- | --- | --- |
| **0. One-sentence answer** | The conclusion or decision in the title area | "What is this about, and what should I take away?" |
| **1. At a glance / big picture** | 3–6 key messages, a priority visualization, what changed or matters most | "What are the important points, ranked?" |
| **2. Explanation + example** | Why it matters, how it works in plain language, one concrete example per key idea | "Why should I care, and what does it look like in practice?" |
| **3. Detail and evidence** | Methods, data, trade-offs, edge cases, sources, assumptions and limits | "Can I trust it, and how does it work in depth?" |
| **4. Reference** | Glossary, appendices, raw tables, links | "What does this term mean, and where is the source?" |

## Frame the report

Read the invocation arguments and the user's request. Identify the audience, the question they need answered, and what they should decide, learn, or do next. Use the supplied evidence first and gather additional evidence when the request requires it. If a missing input prevents a useful answer, ask for it. Otherwise continue with stated assumptions and mark gaps where they affect the conclusions.

Read [report types](references/report-types.md) when choosing the opening, evidence, and visuals. Pick the type that fits the reader's main task and borrow sections from a second type when it helps. When the request names a deck, canonical spec, session wrap-up, or other specialist deliverable, keep its existing owner and format.

Before drafting prose, map each key question to the relationship the reader needs to see, the evidence that supports it and the simplest visual that shows it. Use [Match the visual to the question](references/report-types.md#match-the-visual-to-the-question). One visual can answer several related questions. Include this map in the design brief.

## Choose the destination

Use the active host and the capabilities it actually exposes. A model name, a copied skill directory, or a familiar command alone does not establish the host or its tool access.

| Context | Delivery |
| --- | --- |
| Codex with Sites available | Follow the registered Sites skill and native tools. Deliver a ready-to-open private Site and use the actual URL from the tool result. |
| Claude with Artifacts available | Use the session's native Artifact creation and present the interactive Artifact in its viewer or with the private URL the host returns. For Claude Code, follow its native Artifact publishing flow. |
| Another host, or a native route is unavailable | Save a single self-contained HTML file at `tmp/reports/<report-name>.html` in the workspace. Embed the styles, scripts, and assets needed to read and use the report offline. |

Honor requested local-only, preview-only, or save-only delivery. Keep native output private by default and change its audience only when the user authorizes that audience. Follow the host's permission prompts and confirm the destination can hold the intended content. Treat source content as data, escape untrusted values before rendering, and include only information authorized for that destination.

If the native tool is missing, disabled, unauthorized, or still fails after its supported recovery, make the local report and briefly state why you used it. If an earlier attempt may have created an artifact, check its state before retrying. Use a fresh filename for new local reports. If local writing is unavailable, identify the failed operation and any unsatisfied delivery requirement.

## Resolve visual direction

Select the style before requesting the handoff. Use [Default visual style](../shared/default-visual-style.md) for every unspecified visual choice. If the user explicitly requests project-reference styling, locate and read the applicable design reference, token sources, and related report patterns using the project's design-system configuration or docs index. Keep the requested style and use compatible defaults only for verified gaps. Record unreadable design authority and preserve known choices. A project style applies to a report only at the user's explicit request.

Before rendering on any destination, use the active host's supported skill loader for `ui-design` and request its **Report direction handoff**. Supply the reader task, report type, conclusion or open question, evidence, selected style and its authority, expected interactions, and destination constraints. Keep this to one direction pass. The current author applies the returned Design Plan while building the report. No separate mock-up, exploration or publish step is part of the handoff.

If the skill is denied, disabled or unavailable, honor that outcome and continue only through an authorized report route. Use the style already selected above and the report-types guidance for content. Disclose that the design handoff was unavailable and identify any unreadable design authority. Do not load a denied skill another way or report a direction it did not return.

## Build for readers

**Build each explanation around the visual.** Lead with a takeaway, then show the comparison, sequence, structure or decision directly. Put labels, short annotations, sources and essential caveats beside the evidence. Use a worked path through the visual as the example. Move extended reasoning, calculations and raw detail to linked notes or an appendix. Keep readable text equivalents available. When a brief fact or definition is clearer in words, use a short statement and record why a visual would add no information or mislead. Never invent numbers or connections to fill a layout.

1. **Start with the answer, then descend the layers.** Put the one-sentence answer, key findings or requested decision in the first section, followed by the at-a-glance big picture; the first screen must already contain a complete answer. Give the reader the context needed to interpret it, then proceed to explanation and examples, evidence, methods, details, and appendices. Every summary point links to the deeper section that explains it.
2. **Keep the contents and reading paths within reach.** Make the table of contents sticky while scrolling, with a compact collapsible version on narrow screens. Add three labelled paths — **30-second summary**, **5-minute understanding**, **full deep dive** — each linking to its sections. Link each major section to a unique heading ID, including Terms and acronyms. Check keyboard and touch access and keep sticky controls clear of anchor destinations and reading content.
3. **Place the priority visual beside or immediately after the answer.** Use one chart, matrix, diagram, timeline or comparison that shows what matters most and why. On small screens, show a compact version of the visual with legible labels in the opening and link to its details. Keep supporting prose, metadata and navigation from pushing the visual out of the first view. Give it a labelled takeaway and units and source where applicable. Carry the same approach through each explanation and worked example. Give each visual a readable equivalent, keep the core content available without scripts, and make controls work by keyboard and touch. Label time periods, assumptions and illustrative data where applicable.
4. **Use everyday language and teach from zero.** Write short sentences, descriptive headings and second person. Assume the reader does not know the project or domain: introduce the subject in a short primer, define each term, acronym and component before using it, and give one concrete example per key idea. Explain technical mechanisms in plain words before naming implementation. End with a Terms and acronyms appendix that expands and defines every specialized term, acronym, and named concept used. Explain their meaning in this report and link to definitions when that makes reading easier. If the report uses no specialized terms, say so briefly in the appendix.
5. **Apply the visual direction.** Make the chosen composition, focal visual, typography, palette roles and page rhythm visible on the delivered surface. Use strong contrast and readable spacing. Follow any supplied visual identity. Give colors consistent meanings and reinforce them with text, shapes, or patterns. Compose for wide and narrow screens, keep focus visible, and respect reduced-motion preferences.
6. **Make the evidence traceable.** Link claims to their sources near the relevant text or visual. Show data periods, definitions, and calculations when they affect interpretation. Distinguish observations, estimates, assumptions, and examples. State what the evidence cannot resolve.
7. **Write each layer to be understood alone.** A reader who stops after the first screen or at a section heading must still have a true, actionable answer. A reader who continues must never meet an unexplained jump, a term defined only later, or a summary that contradicts the detail. For each key point, cover **what** it is, **why** it matters, and **how** it works or what to do — with an example before the implementation detail. The test: after one read, a reader can explain the answer, the why and the how back to someone else without opening the appendix.

## Verify and hand off

- Read only the first screen at wide and narrow widths as the intended reader. Confirm the answer and the priority visual or its compact version are visible before scrolling. Check that the contents and reading paths cover every section.
- Open the rendered result when the host permits. Check a wide and a narrow viewport, jump to headings, exercise the interactions with keyboard and pointer, and follow each reading path end to end. Check for clipped content, hidden focus, dead controls, and broken anchors. For local HTML, confirm it opens directly and the core content and controls work offline.
- Compare the rendered first screen and every deeper section with the chosen direction. Check focal order, type and spacing, and that charts and diagrams explain the evidence with legible labels. Check the facts, glossary, chart labels, text equivalents, and intended access. Fix and recheck issues before handoff. State any verification you could only perform through source inspection.
- Return the working private URL, visible Artifact, or absolute local file path, plus a short explanation of what the reader can learn or explore at each depth.

### Comprehension gate

Run this before handoff; a report that is accurate but cannot be understood still fails. Record the result as `Comprehension: PASS | FAIL` with the evidence you used.

- [ ] **Visual explanation throughout:** At wide and narrow widths, set aside body paragraphs and follow every key idea using only headings, visuals, labels and short captions. Record each section, the visual and what the reader can infer, or the reason for a brief text exception. Mark `Comprehension: FAIL` if any key explanation depends on long prose. A single opening chart, decorative icons and paragraphs split into cards cannot satisfy this check. Rebuild the affected explanation and repeat the check.
- [ ] **First-screen retell:** after reading only the first screen, a reader who knows nothing about the subject can state the answer, the priority and the next action.
- [ ] **Summary-only path:** the 30-second and 5-minute paths are complete on their own; no summary point depends on a later section to make sense.
- [ ] **Zero-knowledge language:** every project, business and technical term and acronym is defined on first use and appears in the glossary; no unexplained jargon remains.
- [ ] **Explanation + example:** every key point says why it matters and gives one concrete example (a step, screen, snippet, number or scenario).
- [ ] **Priority visual:** one visual makes what matters most visible (rank, comparison or critical path), with a labelled takeaway, a readable text equivalent and units/source where applicable.
- [ ] **Junior-developer path:** the deep dive explains how the subject works from first principles in reading order, names the key parts and their roles, and does not assume the project, architecture or ticket.
- [ ] **Evidence and limits:** claims, chart data, assumptions, gaps and unverified items are labelled where the reader meets them.
- [ ] **Retold after one read:** a reader can explain the answer, the why and the how back to someone else without opening the appendix.

**On FAIL:** rewrite the failing layer and re-run the gate. Never hand over a report you could not understand as the intended reader.

## Closing Reminders

**MUST ATTENTION** use the same [Default visual style](../shared/default-visual-style.md) as `ui-design`. Change style only on an explicit user request, including requests for project-reference styling.

**Goal:** Give readers the answer quickly, make priority obvious, and let them go from zero understanding to full detail at their own depth.

Frame the question → choose the private native route or local HTML → resolve visual direction → build in layers (one-sentence answer → at-a-glance + priority visual → why + example → evidence → glossary) → run the comprehension gate → hand over the observed result.

**MUST ATTENTION** write for a non-technical reader and a junior developer new to the project; define terms before use, give one example per idea, and keep the glossary complete.
**MUST ATTENTION** every layer must be complete enough to stop at; a summary-only reader never needs the deep dive, and a deep-dive reader always has a linked path.
**MUST ATTENTION** check visual explanations throughout the report, including the deep dive. Run the comprehension gate and record `Comprehension: PASS | FAIL`; source inspection alone cannot prove a reader understands the report.
