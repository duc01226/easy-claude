# Screenshot storyboard handoff

Read when composing an E2E demo. Preserve canonical case identities and capture references; this is a derived presentation ledger, not a new case registry.

## Case ledger

Write `demo-manifest.json` before composing the HTML and update it as chapters are rendered. Use the existing E2E result/capture records as evidence; reference their fields instead of changing their schema.

| Record | Required information |
| --- | --- |
| Source | Request/scope, resolved revision or base/head pair, dirty-content fingerprint when applicable, inclusion reasons and execution target/build identity |
| Evidence | Original run ID, result report and capture-manifest paths; original freshness/reuse status |
| Use case | Source story or requirement, role, goal, expected outcome, linked cases and chapter timestamp. Keep a row for each main use case even when evidence is missing. |
| Case | Canonical owner path, case/scenario ID and optional variant; actual test path/name and runner project/device when applicable |
| Result | Run and attempt/retry identity, original pass/fail/skip/blocked status, actual assertion/result reference |
| Captures | Ordered manifest references, verified image paths and hashes, relevant step/viewport, dedupe resolution, required-capture gaps |
| Presentation | Chapter output and scene start/end in milliseconds, caption and capture reference for each scene; result cards explicitly marked nonvisual |
| Narration | For each MP4, voice manifest path, cue IDs linked to scenes and use cases, and actual playback findings for each walkthrough |
| Summary | Selected/executed/shown/missing counts, uncovered identities, independent test/visual/coverage/export/inspection verdicts and any missing or unverified speech |

Use owner + case + variant as the canonical key; distinguish required runner/device instances without minting new case IDs. Determine counts by identity sets, not image count. A case may have multiple scenes or share a capture with another case only when each case's assertion/result and scene attribution remain explicit. Missing UI captures remain missing even if a text card accounts for the case.

## Walkthrough and voice

Write the spoken steps and captions from the same redacted evidence. For each main use case, introduce the goal, show the prerequisites, guide the viewer through the actions and pause on the result. State the expected outcome before reporting the observation. If they differ, show the discrepancy. A viewer should know exactly how to reproduce the check without reading the test code.

For example, if the evidence shows a rejected edit and a subsequent read, narrate the actual field and invalid value, point out the validation message, then show how to reopen the record and compare its saved value with the original. If the read is missing, state that persistence is unverified.

For MP4, follow the [voiceover handoff](../../voiceover/references/manifest-contract.md) when preparing cues and timing. Use a separate track per output video. Match each scene to the mastered `cue.start` and `cue.end` in seconds and set `window.__duration = Math.ceil(manifest.duration * 1000)` in milliseconds. Keep the relevant control or result visible while it is explained. If a step needs more time, adjust the script or pauses and regenerate the timing before export.

## Recordable HTML

Read [the animation recording contract](../../html-export/references/animation-recording.md) before writing the HTML. It owns `window.__ready`, `window.__seek(ms)`, `window.__duration` and the controlled-clock semantics.

- Build trusted local HTML from verified image files and escaped captions. Treat filenames and case labels as data; do not interpolate them into executable JavaScript or raw markup without appropriate escaping.
- Fit screenshots without stretching or clipping the demonstrated outcome. For tall full-page captures, use explicit crop/pan scenes that retain required states; caption the actual source viewport. Choose timing for legibility, not to simulate runtime latency.
- Define scene intervals from the ledger. Set `window.__duration` in milliseconds to the complete timeline, including the final outcome/coverage scene.
- Drive scene selection and any transitions solely from `window.__seek(ms)`. Do not wait for timers or animation frames inside `__seek`; the recorder pauses them during that call.
- Load/decode images before their scene is captured. Publish `window.__ready = false` during initial loading and `true` only after required initial assets are decoded; reject missing/undecodable images as page errors. For large scopes, use chapter-local asset sets rather than loading the entire suite into one page.
- Keep setup UI, play controls and download buttons outside the recording or mark them `data-export-hide`. Make the final chapter scene persist through the recorder's last sampled frame.
- Keep script data separate from prose and use safe JSON serialization/escaping when embedding it. Preserve the existing export trust policy; offline mode does not sandbox local file access.

## Reconciliation

Before export, check that every selected case has result evidence and scene attribution, required image paths resolve, intervals are ordered/nonoverlapping with no unintended blank gaps, and duration covers the complete timeline. For MP4, verify that every main use case has spoken setup, actions and checks, and that the final scene and voice track end together. The exporter trims to the shorter stream.

After export, confirm each chapter's exit status and manifest output path. Cross-check ledger timestamps with rendered chapter boundaries and each case's outcome. Listen to each MP4 walkthrough and check that the speech is intelligible, matches the displayed step and reaches the final check without clipping. Record missing, silent, mistimed or unverified segments by use case and timestamp. Return the complete case index alongside split videos, with any missing required captures and original failing/skipped/blocked results visible.
