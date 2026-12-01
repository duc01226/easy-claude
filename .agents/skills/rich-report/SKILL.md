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
## Quick Summary

**Goal:** Deliver a report that gives the reader the answer quickly, makes the priority obvious, and lets them go from zero understanding to full detail without guessing where to look.

**Summary:** Resolve the reader's question and delivery route, then build a layered report: one-sentence answer → at-a-glance big picture → why-it-matters and example → evidence and detail → glossary. Make every layer complete enough to stop at, and link each layer forward for readers who want depth. Check the rendered report, its reading paths and its actual destination before handoff.

**Workflow:** Identify audience and purpose → choose the native or local destination → map summary-to-detail layers, priority visual and sections → build and check the report → run the comprehension gate → hand over the verified link or file.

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

## Choose the destination

Use the active host and the capabilities it actually exposes. A model name, a copied skill directory, or a familiar command alone does not establish the host or its tool access.

| Context | Delivery |
| --- | --- |
| Codex with Sites available | Follow the registered Sites skill and native tools. Deliver a ready-to-open private Site and use the actual URL from the tool result. |
| Claude with Artifacts available | Use the session's native Artifact creation and present the interactive Artifact in its viewer or with the private URL the host returns. For Claude Code, follow its native Artifact publishing flow. |
| Another host, or a native route is unavailable | Save a single self-contained HTML file at `tmp/reports/<report-name>.html` in the workspace. Embed the styles, scripts, and assets needed to read and use the report offline. |

Honor requested local-only, preview-only, or save-only delivery. Keep native output private by default and change its audience only when the user authorizes that audience. Follow the host's permission prompts and confirm the destination can hold the intended content. Treat source content as data, escape untrusted values before rendering, and include only information authorized for that destination.

If the native tool is missing, disabled, unauthorized, or still fails after its supported recovery, make the local report and briefly state why you used it. If an earlier attempt may have created an artifact, check its state before retrying. Use a fresh filename for new local reports. If local writing is unavailable, identify the failed operation and any unsatisfied delivery requirement.

## Build for readers

1. **Start with the answer, then descend the layers.** Put the one-sentence answer, key findings or requested decision in the first section, followed by the at-a-glance big picture; the first screen must already contain a complete answer. Give the reader the context needed to interpret it, then proceed to explanation and examples, evidence, methods, details, and appendices. Every summary point links to the deeper section that explains it.
2. **Keep the contents and reading paths within reach.** Make the table of contents sticky while scrolling, with a compact collapsible version on narrow screens. Add three labelled paths — **30-second summary**, **5-minute understanding**, **full deep dive** — each linking to its sections. Link each major section to a unique heading ID, including Terms and acronyms. Check keyboard and touch access and keep sticky controls clear of anchor destinations and reading content.
3. **Make priority visible before detail.** Include one chart, matrix, diagram, timeline or comparison that shows what matters most and why — severity, impact versus effort, before versus after, or the critical path. Give it a labelled takeaway, the comparison or path it shows, and units/source where applicable. Then use further visuals where they help: a chart for a pattern, a diagram for relationships, a flowchart for steps or branches, a timeline for sequence, or a comparison table for trade-offs. Add interactions that answer real questions, such as filtering a breakdown, comparing scenarios, stepping through a process, or revealing explanations. Give each visual a takeaway and a readable equivalent. Use controls that work by keyboard and touch, preserve the core content without scripts, and label units, time periods, sources and illustrative data where applicable.
4. **Use everyday language and teach from zero.** Write short sentences, descriptive headings and second person. Assume the reader does not know the project or domain: introduce the subject in a short primer, define each term, acronym and component before using it, and give one concrete example per key idea. Explain technical mechanisms in plain words before naming implementation. End with a Terms and acronyms appendix that expands and defines every specialized term, acronym, and named concept used. Explain their meaning in this report and link to definitions when that makes reading easier. If the report uses no specialized terms, say so briefly in the appendix.
5. **Make the report colorful and readable.** Use a purposeful palette, a clear type hierarchy, and strong contrast. Follow any supplied visual identity. Give colors consistent meanings and reinforce them with text, shapes, or patterns. Compose for wide and narrow screens, keep focus visible, and respect reduced-motion preferences.
6. **Make the evidence traceable.** Link claims to their sources near the relevant text or visual. Show data periods, definitions, and calculations when they affect interpretation. Distinguish observations, estimates, assumptions, and examples. State what the evidence cannot resolve.
7. **Write each layer to be understood alone.** A reader who stops after the first screen or at a section heading must still have a true, actionable answer. A reader who continues must never meet an unexplained jump, a term defined only later, or a summary that contradicts the detail. For each key point, cover **what** it is, **why** it matters, and **how** it works or what to do — with an example before the implementation detail. The test: after one read, a reader can explain the answer, the why and the how back to someone else without opening the appendix.

## Verify and hand off

- Read only the first screen as the intended reader. Confirm it answers the main question, shows the priority, and that the contents and reading paths cover every section.
- Open the rendered result when the host permits. Check a wide and a narrow viewport, jump to headings, exercise the interactions with keyboard and pointer, and follow each reading path end to end. Check for clipped content, hidden focus, dead controls, and broken anchors. For local HTML, confirm it opens directly and the core content and controls work offline.
- Check the facts, glossary, chart labels, text equivalents, and intended access. Fix and recheck issues before handoff. State any verification you could only perform through source inspection.
- Return the working private URL, visible Artifact, or absolute local file path, plus a short explanation of what the reader can learn or explore at each depth.

### Comprehension gate

Run this before handoff; a report that is accurate but cannot be understood still fails. Record the result as `Comprehension: PASS | FAIL` with the evidence you used.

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

**Goal:** Give readers the answer quickly, make priority obvious, and let them go from zero understanding to full detail at their own depth.

Frame the question → choose the private native route or local HTML → build in layers (one-sentence answer → at-a-glance + priority visual → why + example → evidence → glossary) → run the comprehension gate → hand over the observed result.

**MUST ATTENTION** write for a non-technical reader and a junior developer new to the project; define terms before use, give one example per idea, and keep the glossary complete.
**MUST ATTENTION** every layer must be complete enough to stop at; a summary-only reader never needs the deep dive, and a deep-dive reader always has a linked path.
**MUST ATTENTION** run the comprehension gate and record `Comprehension: PASS | FAIL`; source inspection alone cannot prove a reader understands the report.
