# Guidance that accompanies a deterministic check

Read this when adding a deterministic lint rule, architecture check, test that acts as a standing guard, or other enforced sensor. Apply it when changing what an existing check accepts, rejects, or exempts. A change to invocation or wording alone only needs a guidance update when it changes what contributors need to know.

## Before the check runs

Keep one short, tracked rule at the existing owner for the code or process the check governs. Use an existing reference, design rule, maintained example, or local quality inventory entry. Reuse a matching rule if it already explains the decision. Cover these points in a few lines:

- **Scope and trigger.** Name the affected files, operation or boundary and when the rule applies.
- **Protected intent and required behavior.** Explain the failure the check prevents and what to do at the owning layer. Include the meaningful permitted alternative or exception when one exists.
- **Example and enforcement.** Link a real conforming example or give a minimal correction. Name the rule, test or hook and the existing local command that verifies it. Diagnostics identify the offending location when feasible and point to the expected correction or rule.

Put a read-when pointer in an existing route agents use **before planning or editing and during static review**, such as root project instructions, a selected reference, the docs index, or a configured per-file convention with an explicit pre-action lookup. Check that the route reaches the guide from an affected path without requiring the check to fail first. A file header and failure message can link to the same rule. Group stock rules under the existing tool profile when its documented examples and corrections cover them. Keep check-specific advice beside custom rules and meaningful exceptions.

For example, a module boundary check can say: “Handlers call the published service interface. Direct storage imports bypass the service's authorization checks. Follow the adjacent handler's service call. The architecture check rejects a direct import and permits the service dependency.” Link the actual implementation and check command in the project guide.

## Plan, build, review, and learn

- **Plan:** For affected paths, read the applicable rules and reuse the shown compliant pattern. For a proposed check, name the guidance owner, discovery route, valid example and violation to exercise. Put the guide change in the same phase as the check.
- **Implement:** Follow the rule at the owning boundary. Save the guidance, its route and the check in the same change. Use the existing local/CI runner for valid and invalid examples. Preserve approvals and baselines. Leave final execution to the task's verification step.
- **Review:** Before running checks, inspect the affected code against the applicable rule and example. For a new or changed check, trace from the affected path to the guidance, then compare its scope, permitted alternative and correction with the actual matcher, fixtures and diagnostics. Missing, unreachable or contradictory guidance paired with a new or changed check is an incomplete change. Report the missing owner or route in the same review.
- **Learn:** When a repeat failure shows the rule was missing, hard to find or misleading, repair that guidance or its route at the existing owner. Preserve the guard and use the learning workflow for a reusable judgment the rule cannot express. Record the executed check result and judge whether authors can find and apply the instruction from evidence of the read path.
