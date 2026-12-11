# Local migration runner proof

Read when planning, setting up, reviewing or verifying a database migration or an adopting project's migration harness. [Migration Safety Gate](../../shared/protocols/migration-safety-gate.md) owns the rules. This reference owns the proof cases and evidence fields.

- Preserve integrated and applied versioned history. Compare runner journal, catalog and declared history before moving the target forward.
- Use the same engine and real project runner in a disposable local target with pinned inputs. Use synthetic or approved sanitized populated data and the project's existing local verification entry point. Apply [Harness Engineering](../../shared/protocols/harness-setup.md). Verify target ownership and isolation before invoking commands, including status or plan commands that connect. A host or port label supplies no ownership proof. Shared targets require separate target/action authorization.
- Reuse proof only for the same candidate, migration IDs/checksums, engine/runner, and scope. Missing, failed, stale or partly exercised required evidence prevents promotion.

## Required proof

| Case | Local execution and expected outcome |
| --- | --- |
| History | Compare the candidate's integrated artifacts and runner-native history with the pinned baseline. An edited, removed, reordered or duplicated versioned migration fails even if a legacy-risk record was rewritten. Confirm both a valid append and applicable native graph/metadata consistency. |
| Fresh install | Run the full canonical chain against an empty database on the selected engine/version, then compare the journal and owned schema. Exercise critical application reads and writes through their normal entry points. An ORM-created schema or a dry-run is insufficient. |
| Upgrade and coexistence | Recreate representative supported prior journal states, with populated records where correctness or cost depends on them. Rehearse each committed boundary that can be left by the runner or coexist with live versions. Exercise critical reads and writes from each relevant serving app and worker cohort. Verify constraints, defaults, grants, triggers, writer catch-up, per-tenant invariants and documented finalization where applicable. Record N/A with evidence for upgrade states that do not exist yet and cohorts that cannot overlap. |
| Recovery | Interrupt the runner at a representative commit or checkpoint boundary and verify the journal, affected database state, and observed failure/resume outcome. A failed or ambiguous run must never be treated as complete. Exercise the selected retry, resume or forward-recovery sequence and prove no duplicate effects or lost owned values. For lock-sensitive work, include bounded lock contention. Destructive persistent work needs a verified restore exercise for the affected scope, including how to preserve or reconcile writes made after the restore point, before approval. |

Exercise the smallest cases that prove the actual failure mode and expand to representative volume when work, locking or correctness depends on it. A small fixture can prove essential transitions and still leave the production lock budget or capacity unverified. At first setup, rehearse recovery with a disposable failure case even if the first planned migration is schema-only. Where nontransactional runner operations can leave state before journaling, exercise reconciliation rather than assuming rollback.

## Evidence and handoff

Persist a sanitized receipt with candidate identity, engine and runner versions, target identity/isolation, starting and ending journal/IDs/checksums, fixture and release cohorts, applicable committed boundaries, command and exit status, durations and lock/work budgets, writer strategy, observed outcomes, reconciliation and recovery owner. Record each case as PASS, FAIL, N/A with an evidenced reason, or NOT VERIFIABLE with the missing proof. Never include credentials, connection strings or raw production records.

Record the plan or observation in the [Local quality checks inventory](../../harness-setup/references/harness-inventory.md#local-quality-checks). Route the selected commands through existing project verification, with the same local entry point available to CI. Setup and pre-verification review may hand off pending proof to a named final verifier. Only current observed proof clears a required case. Audit consumes existing records and can report their limits. Promotion and target execution remain with their existing owners.

**Closing checks:** preserve applied history, prove relevant states through the real runner, and require authorization at the actual target boundary.
