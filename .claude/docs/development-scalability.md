# Checking development cost evidence

Read [the Engineering Foundation Catalog, F6](engineering-foundation-catalog.md#f6--build--change-scalability--cost-of-a-change-grows-with-the-change-not-the-repository) for applicability and the assessment record. The principle works without software for collecting results. For example, time a complete manual device check and try one known wrong revision with a witness. Record the refusal, effort, allowance and trigger for changing the procedure.

## Optional offline comparison

Use the same command on Windows, macOS and Linux from a framework checkout. Supply two regular UTF-8 JSON files up to 1 MiB each. No project configuration, package installation, remote service or special build layout is required by this Node utility.

```text
node .claude/scripts/development-scalability.cjs policy.json observations.json
```

Freeze the expectations independently of the selector. For example, an owner knows two consumers must be checked after a shared change. Save this as policy.json.

```json
{
  "version": 1, "growth": false,
  "cases": {
    "shared": {
      "candidate": "edit-42", "session": "one", "environment": "local",
      "scope": "full", "required": ["orders", "billing"], "setup": ["db"],
      "budgets": {"totalMs": 30000}
    }
  }
}
```

Save this observed run as observations.json. These numbers illustrate a local budget only.

```json
{
  "version": 1,
  "cases": {
    "shared": {
      "candidate": "edit-42", "session": "one", "environment": "local",
      "scope": "full", "selected": ["orders", "search"], "executed": ["orders", "search"],
      "setup": ["db"], "result": "passed", "measured": {"totalMs": 8000}
    }
  }
}
```

Both counts are two, but billing is missing. Expect exit 1 with `missing-required` and `extra-selection`. Repair the dependency declaration and rerun. For a positive fixture substitute billing for search in both observed lists. Exit 0 means no discrepancy in supplied checks, including an explicitly skipped known-empty focused selection. It grants no verification credit. Exit 2 means invalid or unavailable input. Never use this diagnostic as the merge, security, deployment or test command.

## Version 1 inputs

- Use `growth: true` for a complete growth exercise with exactly `edit`, `repeat`, `shared`, `growth`, `concurrent`, `restart` and `control`. False permits a nonempty subset for a focused comparison. Missing observations are gaps. Keep estimates, configuration and design-only scenarios out of measured data. A paper forecast is not a tenfold run.
- Use stable opaque identifiers of 1–160 ASCII letters, digits or `._:/-`. No secrets or private paths. Candidate includes local edits. Environment identifies comparable hardware, workload, tools and command. A mismatch invalidates comparison. Supply unique check and setup identities. Policy scope is `focused`, `full` or `unknown`. For the last two supply the entire required set. Observations are focused or full with result `passed`, `failed` or `skipped`. Extra work is a discrepancy to explain, even if expansion is safe. The report identifies unexpected setup by zero-based positions in the observed setup list (`extraSetupPositions`). Live ownership in the same observation overrides earlier cleanup approval.
- Supply project upper limits in `budgets` and actual nonnegative values in `measured`. Equality fits. Missing targets or required observations are gaps. Supported names are `coldMs`, `warmMs`, `unchangedMs`, `editMs`, `feedbackMs`, `successMs`, `totalMs`, `queueMs`, `setupMs`, `compileMs`, `testMs`, `cleanupMs`, `criticalPathMs`, `peakMemoryBytes`, `cpuMs`, `cpuPercent`, `diskBytes`, `extraBuilds` (integer) and `cost` (same declared billing unit). Compare like measurement windows. Retain the native trace for trend and critical-path analysis.
- For a control, set policy `fault` to the planted defect ID and report `control` as `{"fault":"stale","valid":"accepted","invalid":"rejected"}` for defect stale. For a reuse claim also freeze `inputs` covering all relevant inputs and provide `reuse` such as `{"inputs":"snapshot-2","reason":"unchanged","intact":true,"trusted":true,"complete":true}`. Measure savings separately. A rejected hit followed by a cold run is a control rejection, not reuse.
- For concurrency, freeze `sessions` including the current session, set machine-wide limits and report combined measurements. Example `peers` is `{"sessions":["one","two"],"aggregate":true,"mutableOwners":[{"session":"one","resources":["db1"]},{"session":"two","resources":["db2"]}]}`. Use canonical resource identities. For restart freeze `abandoned` as the exact list approved for cleanup and report `recovery` such as `{"removed":["old"],"partialAccepted":false}`.
- Treat observations as claims. Inspect original command results, provenance, resource ownership and the actual negative control independently. The reader cannot authenticate a producer, infer undeclared dependencies, enforce isolation or certify an artifact. It reads files without launching workloads. If evidence is unavailable, leave it unverified and use the existing safe full path.

Run `node --test .claude/scripts/tests/development-scalability.test.cjs` for deterministic probes. Read the [benchmark case guide](../skills/framework-benchmark/references/cases.md) for the separate seven-project review exercise.
