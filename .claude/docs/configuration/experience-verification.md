# Experience verification configuration

`experienceVerification` is an optional project-config contract for reviewing
what users or downstream consumers actually experience. It is deliberately
not a web-test setting and does not replace a project’s existing test, lint,
accessibility, device, API, CLI, or generator tooling.

## Contents

- [Relationship to E2E execution](#relationship-to-e2e-execution)
- [Minimal shape](#minimal-shape)
- [Local bring-up (`localRun`)](#local-bring-up-localrun)
- [Runtime-log and visual evidence](#runtime-log-and-visual-evidence)
- [Lifecycle](#lifecycle)
- [Honest non-applicability](#honest-non-applicability)
- [Acceptance record](#acceptance-record)
- [UI-changing tasks and pull requests](#ui-changing-tasks-and-pull-requests)

## Relationship to E2E execution

`experienceVerification` owns observable surfaces, local lifecycle ownership,
runtime evidence, and human/owner acceptance. When a project needs generated or
executed E2E journeys, the optional `e2eTesting.execution` profile owns the
execution handoff: linked `surfaceIds`, auth mode and non-secret references,
data/seed policy, browser runner/visibility, evidence capture/redaction, and
bounded convergence. The profile links to this document's
`experienceVerification.surfaces[]`; it does not duplicate `startCommand`,
`dependencyCommand`, or readiness ownership.

Agents must read both sections before a feature, bugfix, prompt-driven, or
whole-project E2E run. If `e2eTesting.execution` is absent, perform bounded
repository discovery from the configured surface and cite the evidence. Do not
invent a port, account, seed, selector, command, or credential. A missing
capability is `N/A` only when no applicable surface exists; an applicable but
unrunnable or uninspectable surface is `ENVIRONMENT-BLOCKED`.

## Minimal shape

```json
{
  "experienceVerification": {
    "enabled": true,
    "evidenceRoot": "tmp/experience",
    "baselineRoot": "tests/experience-baselines",
    "acceptancePolicy": "manual-acceptance-required",
    "reviewOn": ["new-surface", "changed-surface", "bugfix", "baseline-mismatch"],
    "surfaces": [
      {
        "id": "primary-output",
        "kind": "api|library|terminal|web|mobile|desktop|background|generated",
        "runner": "project-configured-runner-or-manual-tool",
        "entryPoints": ["project-specific entry point"],
        "changeTriggers": ["paths or impact labels"],
        "fullCommand": "optional project command",
        "focusedCommand": "optional project command",
        "states": ["default", "error", "recovery"],
        "localRun": {
          "dependencyCommand": "optional command that starts backing services",
          "startCommand": "optional command that starts this surface",
          "workingDir": "optional directory the commands run from",
          "readyCheck": "optional health command/URL to poll or ready log line",
          "readyTimeoutSeconds": 120,
          "teardownCommand": "optional command that stops what was started",
          "logSources": ["optional log file paths or service log commands"],
          "credentialsRef": "optional pointer to the local fixture identity — never the secret"
        }
      }
    ]
  }
}
```

The `kind`, runner, entry points, commands, and states are project facts, not
framework defaults. Use the project’s existing commands and tools. A surface
is `APPLICABLE` only after the agent verifies that the configured entry point,
runner, fixture/data, and inspection capability work in the current
environment. Configuration alone cannot prove applicability.

Candidate captures, runtime logs, reports, and other repeatable evidence are
disposable outputs: keep them below the project-root `tmp/` or `temp/` directory
(the default is `tmp/experience`) and ensure both directories are ignored by the
root `.gitignore`. The `baselineRoot` is the explicit exception for accepted,
intentionally versioned expectations; it is not a place to store run output.

## Local bring-up (`localRun`)

`experience-review` reads what the system DOES, so it brings the surface up as a
whole running system before observing anything. `localRun` is where a project
records HOW, so every review starts from the same recipe instead of re-deriving
it from scripts and manifests each time.

Every field is optional and every value is a project fact:

| Field | Purpose |
| --- | --- |
| `dependencyCommand` | Starts the backing services the surface needs first — database, broker, cache, object store, emulator, external stubs. |
| `startCommand` | Starts the surface itself. Long-running: the reviewer runs it in the background. |
| `workingDir` | Directory the commands run from, when it is not the project root. |
| `readyCheck` | The observable readiness signal — a health command/URL to poll, or the log line that means ready. |
| `readyTimeoutSeconds` | How long readiness may take before the surface is recorded `ENVIRONMENT-BLOCKED`. |
| `teardownCommand` | Stops what the start/dependency commands started, so a review leaves nothing running. |
| `logSources` | Runtime log channels to capture besides the surface itself — log file paths or container/service log commands. A web surface's browser console and page errors are captured inherently and need no entry. |
| `credentialsRef` | Pointer to the local fixture identity used to sign in — an env var name, secret-manager key, or setup doc. **Never the secret value.** |

Readiness is **polled**, never assumed: a started process, an open port, and a
fixed sleep are not readiness signals. A surface whose bring-up fails is
`ENVIRONMENT-BLOCKED` with the failing command, exit status, and logs preserved
— never a pass, and never repaired by stubbing the failing dependency, disabling
auth, or skipping a service, because that makes every later observation evidence
about a system nobody ships.

When `localRun` is absent, the review derives the recipe from repository
evidence (package/task scripts, compose manifests, Makefile targets, CI run
configurations, the README's run section), cites the file and line each command
came from, and proposes the resulting `localRun` block in its report. It never
invents a port, script name, or default command.

## Runtime-log and visual evidence

Two evidence channels are captured on every exercise and re-captured every
remediation round:

- **Runtime logs**, attached BEFORE the first interaction so the startup window
  is included, and kept until teardown. For a web surface that means browser
  console messages, uncaught exceptions, unhandled promise rejections, and
  failed network requests, plus the server-side log of whatever it called; for
  every other surface it means process stdout/stderr and each `logSources`
  channel. A runtime **ERROR** is a defect even when the output looked correct;
  a **WARNING** is advisory, gets a bounded best-effort fix, and never blocks
  acceptance on its own. A log is never silenced, filtered, level-raised, or
  swallowed to clear it — that edits the evidence, not the defect.
- **Screen captures** for a visual surface: each configured state at each
  configured viewport, including loading, empty, error, permission, and
  post-submit states. Captures are stored under `evidenceRoot` and then READ —
  an unread capture is a file, not an observation, and an empty log capture
  proves nothing unless the listener can be shown to have been attached.

Usability and accessibility floor breakage is blocking; visual identity and
polish are advisory. The project's own design-system, SCSS, and frontend-pattern
docs outrank any generic clause, and no measurement is ever invented from an
image.

## Lifecycle

1. Read the intended purpose and configure only observable surfaces that matter
   to actors, operators, downstream callers, or generated-artifact consumers.
2. Store candidate observations and reports below `evidenceRoot`. Record the
   exact command/tool, entry point, fixture/identity, platform/device/viewport/
   locale/network conditions, actions, settle signals, and evidence references,
   plus the local-run recipe actually used, the readiness observation, the
   runtime-log summary, and the screen-capture inventory.
3. Keep accepted expectations below `baselineRoot` only after an explicit
   human/owner decision. `experience-review` records the decision but does not
   silently rewrite tests, snapshots, fixtures, or baselines.
4. On mismatch, retain the prior accepted evidence and classify the result as a
   possible regression, intended change pending acceptance, invalid condition,
   blocked environment, unverified, or ambiguous. Unaffected cases retain
   their existing protection.

## Honest non-applicability

Set `enabled` to `false`, keep `surfaces` empty, and supply a nonempty
`experienceVerification.notApplicableReason` in the JSON when no applicable
surface is present yet. For example, merge this block into the project config,
replacing the reason with verified project facts:

```json
{
  "experienceVerification": {
    "enabled": false,
    "evidenceRoot": "tmp/experience",
    "baselineRoot": "tests/experience-baselines",
    "acceptancePolicy": "manual-acceptance-required",
    "surfaces": [],
    "notApplicableReason": "No observable application surface is configured in this repository."
  }
}
```

The project-init report must also state why this is
`NOT-APPLICABLE` or what capability is pending; it must not claim a live review.
If a relevant surface exists but cannot run or be inspected, record
`ENVIRONMENT-BLOCKED`, not `NOT-APPLICABLE` and not PASS.

## Acceptance record

An accepted record names `acceptedBy`, `acceptedAt`, `intentRef`,
`evidenceRefs`, accepted scope, and residual risk when relevant. Agent
confidence, a passing automated test, a generated screenshot, or a current
implementation is never a substitute for that record. Ordinary regression
tests remain model-free and reproducible without an AI service.


## UI-changing tasks and pull requests

Read `.claude/skills/shared/protocols/experience-acceptance-contract.md` when a task
changes an actual UI surface. Classification follows rendered behavior and callers,
including templates, assets and configuration; a file extension alone proves neither
applicability nor absence. Plans name the changed journeys, relevant states, supported
viewports/input modes and the final verification owner.

The required lenses are `/ui-design --mode=review` for source design/UX and accessibility,
a real changed-journey E2E walkthrough through the configured runner or native interface,
and `/experience-review` of the actual screenshots and runtime logs. Perform source review
first and reuse one final runtime exercise for the latter two lenses. `--tests=defer`
assigns that exercise to the named later verifier. UI changes require visual review even
without changed E2E files; `--visual-review=false` cannot waive this requirement.

Changes to accessible names, navigation, input, focus or status feedback count
even when the pixels stay the same. Read
`.claude/skills/shared/protocols/accessible-navigation.md` for semantic journey
evidence, applicable accessibility standards and proof for any declared AI client.
Review these outcomes in the same final-candidate exercise.

An unavailable app, runner, fixture or screenshot-inspection capability permits a
clearly marked **UNVERIFIED** handoff: attempted check, missing proof, reason, next
owner/action. No additional bypass question is required. It is neither PASS nor a
user-requested skip. Known failed checks, blocking defects and stricter project gates
still block their own verdicts. No UI effect needs evidence-backed N/A. Report the three
lens statuses separately and limit a clean claim to the checked scope.

### Structural UI evidence check

Node with built-ins only, portable across Windows, macOS and Linux (probe: `node --version`):

```text
node .claude/scripts/lib/experience-verification.cjs ui-evidence
```

Supply a JSON object on stdin with `uiChange: true`, the current `candidateTree`,
`surfaceIds` naming every required UI surface, and `records` containing the existing
runtime evidence records. For each required surface the checker needs one reconciled
valid applicable record of that candidate, explicit zero `blockingCount`, all PASS
judgments, and at least one screenshot; every included screenshot must be read and
redacted. An old record cannot supply current proof, and a known current failure
cannot be hidden by conflicting records or another surface's missing proof.

`COMPLETE` means only supplied runtime metadata is structurally complete;
`UNVERIFIED` allows a labelled handoff; `FAILED` preserves a known failure and denies
that handoff. `NOT-APPLICABLE` requires `uiChange: false` and a printable bounded
`reason`. `complete` is true only for COMPLETE. `canHandoff` does not grant acceptance,
publication permission or clearance of any stricter gate. A well-formed decision exits
0, including FAILED/UNVERIFIED; malformed input exits 2. Callers must inspect the status.

Per call: at most 64 unique surface IDs (256 characters each), 256 records and 512
observations/judgments per current record; the existing record validator also bounds
strings and captures. These are review-batch bounds, not project size limits. Reconcile
larger matrices across explicit batches without dropping scope; an oversized current
record stays UNVERIFIED and an oversized scope is rejected. The helper never launches
an app, reads an image, authenticates reviewer claims, saves a receipt, approves design,
accepts evidence or promotes a baseline. Existing record validation and PR rendering
remain compatible. Media attachment keeps its separate per-PR consent.
