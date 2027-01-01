# Live walkthrough storyboard handoff

Read when composing an E2E demo. Each interactive path needs a continuous recording of the live app, with narration for MP4. For release and report stills, use the capture records below. Preserve canonical case identities and evidence references in this derived ledger.

## Case ledger

Start `demo-manifest.json` before capture with the scene sheet from [demo-video-quality](../../shared/protocols/demo-video-quality.md) and update it as chapters are rendered. Use the existing E2E result/capture records as evidence; reference their fields instead of changing their schema.

| Record | Required information |
| --- | --- |
| Source | Request/scope, resolved revision or base/head pair, dirty-content fingerprint when applicable, inclusion reasons and execution target/build identity |
| Evidence | Original run ID, result report and capture-manifest paths; original freshness/reuse status |
| Use case | Source story or requirement, role, goal, expected outcome, linked cases and chapter timestamp. Keep a row for each main use case even when evidence is missing. |
| Case | Canonical owner path, case/scenario ID and optional variant; actual test path/name and runner project/device when applicable |
| Result | Run and attempt/retry identity, original pass/fail/skip/blocked status, actual assertion/result reference |
| Captures | Ordered manifest references, verified image paths and hashes, relevant step/viewport, dedupe resolution, required-capture gaps |
| Recording | Local clip path, hash, duration, viewport, build, case and variant, original run/attempt or separate walkthrough session, observed outcome and redaction check |
| Presentation | Chapter output, scene kind (live, slide or nonvisual result), start/end in milliseconds, caption and evidence reference. For live scenes record source clip and in/out times for each action and check. |
| Narration | For each MP4, voice manifest path, cue IDs linked to scenes and use cases, and actual playback findings for each walkthrough |
| Summary | Selected/executed/shown/missing counts, uncovered identities, independent test/visual/coverage/export/inspection verdicts and any missing or unverified motion or speech |

Use owner + case + variant as the canonical key. Distinguish required runner/device instances without minting new IDs. Count identities, not scenes. Share a clip only when it actually demonstrates each mapped case and each assertion, result and time range is attributable. Count an interactive case as shown only when playback confirms the complete path. Slides and result cards earn no interactive coverage. Keep missing required screenshots as separate gaps.

## Walkthrough and voice

Write the spoken steps and captions from the same redacted evidence. For each main use case, introduce the goal, show the prerequisites, guide the viewer through the actions and pause on the result. State the expected outcome before reporting the observation. If they differ, show the discrepancy. A viewer should know exactly how to reproduce the check without reading the test code.

For a rejected edit, show the tester typing the invalid value and submitting it. Name the field and explain the expected warning. Point out the actual message, then follow the tester reopening the record and comparing the saved value with the original. If the read is missing, state that persistence is unverified.

For MP4, follow the [voiceover handoff](../../voiceover/references/manifest-contract.md) when preparing cues and timing. Use one narration track per exporter invocation. For multiple voices, align all cue sets to one scene timeline, padding shorter cues and the ending before mastering. Use the same timeline for selectable captions and chapters. Keep every required voice in the final package. Match spoken steps to the actual action times within the mastered `cue.start` and `cue.end` intervals in seconds. Keep each control or result visible while it is explained. Adjust the script, pauses or recording pace and regenerate timing if needed. Include any slide time in the track. Set `window.__duration = Math.ceil(manifest.duration * 1000)` in milliseconds.

## Recordable HTML

Read [the animation recording contract](../../html-export/references/animation-recording.md) before writing the HTML. It owns `window.__ready`, `window.__seek(ms)`, `window.__duration` and the controlled-clock semantics.

- Build trusted local HTML from verified clips, optional slide images and escaped captions. Treat filenames and case labels as data. Fit the recorded viewport without stretching or clipping controls, inputs or results.
- Use a paused, muted `<video>` for each live clip. Set `window.__ready = false` during loading and `true` only after initial assets decode. Wait for each clip's metadata and first frame before use. Reject missing or undecodable media as page errors. Use chapter-local assets for large scopes.
- Drive scenes from `window.__seek(ms)`. For a live scene, add elapsed scene time to its source in-point and convert milliseconds to seconds. When the target changes, register a `seeked` listener before setting `video.currentTime` and await it before returning. Skip unchanged seeks. Never depend on autoplay, timers or animation frames for progress.
- Preserve the entire action and response at a readable speed. Trim idle time or hold an actual result for explanation. Keep slide transitions outside the walkthrough. For GIF use the same live timeline with captions and no audio.
- Keep setup UI, play controls and download buttons outside the recording or mark them `data-export-hide`. Make the final chapter scene persist through the recorder's last sampled frame.
- Keep script data separate from prose and use safe JSON serialization/escaping when embedding it. Preserve the existing export trust policy; offline mode does not sandbox local file access.

## Reconciliation

Before export, check results, required captures and clip attribution for every selected case. Check that source ranges fit the recordings and output intervals are ordered, nonoverlapping and gap-free. Require at least one complete live path in each video. For MP4, require spoken setup, actions and checks for every main use case. Match the final scene and voice track end times because the exporter trims to the shorter stream.

After export, confirm each chapter's exit status and manifest output path. Watch each path against the source and ledger. Check that the action leads visibly to the recorded response, including recovery or refusal. Listen to each MP4 for intelligible speech that matches the displayed step through the final check. Record missing, frozen, silent, mistimed or unverified segments by use case and timestamp. Return the full case index with gaps and original failing/skipped/blocked results.
