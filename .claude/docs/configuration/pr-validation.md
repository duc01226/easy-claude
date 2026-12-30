# Pull request validation

Every required outcome needs current evidence or an authorized disposition. The default workflow and verifier policy v2 share twelve decisions. Legacy policy v1 retains six components and the signed impact prerequisite until its operator upgrades. No decision grants Git permissions. Keep all independently required checks, commit receipt gates and review status publishers.

## Default pull request workflow

Every pull-request skill invocation runs [automatic validation](../../skills/pull-request/references/automatic-validation.md) with the installed framework and the project's existing tools. No managed service is needed. The agent runs whole-branch code and test review, explicit security and performance reviews, business and UI impact assessment, and [documentation, spec and reuse checks](../../skills/pull-request/references/docs-sync.md) in parallel where independent. It joins readers before repairs, exercises business outcomes and applicable UI journeys together, runs targeted and affected tests together on the settled candidate and waits for both before local validation.

A missing required runner is reported as blocked. A genuinely unaffected surface needs an evidenced exclusion. A new shared component may need a reference entry and a discovery link while a routine use of it may only need a feature spec and tests. Local reports are agent evidence. Only a separately configured verifier can authorize a protected action.

## Choosing a mode

- Default (provider off) runs the skill with local project tools. The [scheduler contract](../../skills/pull-request/references/automatic-validation.md) covers handlers, timings, serialization and named exceptions. Local evidence describes agent observations and carries no publication authority.
- Managed verification (`observe`) adds independent signed assessments. With policy v2, use `run` to request missing work and `check` to read the advisory decision. Keep the native publisher and project gates in place.
- Strict enforcement (`enforce`) requires explicit operator installation and protected writer coverage. One aggregate can represent all twelve dispositions. Keep existing native checks independently required.

## Optional provider installation

Provider enforcement defaults to off. Automatic PR validation remains active in every mode. Use a trusted launcher to pin CK_PR_VALIDATION to an absolute, operator-owned JSON file outside the checkout. Protect the launcher, verifier code, environment, socket ACL and credential store separately from agent writes. Use a local Unix socket or Windows named pipe, one authenticated installation binding per checkout and proposal.

```json
{"version":1,"mode":"observe","socket":"/run/team/validation.sock"}
```

Observe requests the same assessment without taking control of publication. Enforce blocks native managed GitHub and Azure CLI publication, including drafts. The hook is an early warning boundary for recognizable commands. Shell aliases, clients without hooks and direct API calls require protected host controls. Never rely on an environment variable for server enforcement. Install the independent verifier from a reviewed baseline. Do not give agents the publishing credential.

Run `node .claude/hooks/lib/pr-validation/client.cjs plan create` to get the required case manifest, scope and generation. Replace plan with run to dispatch missing producers, record to submit a signed envelope on stdin, check to inspect results or manage to perform an explicitly authorized action. Resume manage after producer callbacks. Use ready for readiness, poll merge for the mandatory decision and request-bypass create ui to request a scoped approval. No choice defaults to consent. Pending plans and unresolved work exit 2. A recorded submission means stored only. Check again after every change. Use the same proposal ID across corrections.

## Team policy example

The verifier owns this separate policy. Replace placeholder identities and public keys. Register each producer separately. In this example, add the remaining keys before activation.

```json
{
  "version": 2, "mode": "observe", "authority": "team", "repository": "project/repository",
  "target": "refs/heads/trunk", "provider": "azure", "issuer": "validator",
  "maxAge": 3600000, "limit": 5, "exceptions": ["ui"],
  "issuers": [{"id":"reviewer","roles":["review"],"key":"<Ed25519 public PEM>"}],
  "mappings": [
    {"prefix":"guide/","docs":true,"noAffected":"isolated prose","local":["links"],"reason":"isolated reference text"},
    {"prefix":"billing/","affected":["callers"],"local":["build"],"tests":["round"],"business":["persist","reject"],"noUI":"isolated queue","reason":"invoice worker"},
    {"prefix":"translations/","affected":["callers"],"local":["build"],"tests":["labels"],"business":["save"],"ui":["edit/phone/invalid","edit/phone/reload"],"reason":"form labels"}
  ]
}
```

Map every relevant input, generated file, changed test, deleted path and indirect consumer. All matching prefixes contribute. Use a reviewed exact-path manual assignment for gaps. Only isolated non-executable paths qualify for docs. Include regression case IDs, rejection and persistence when relevant. Encode surface, state, viewport, locale and interaction in distinct UI IDs. Require independent signed impact review. Unmapped inputs block. The optional assistant can add cases only. Give it minimized path and consumer facts as untrusted data once per candidate, never secrets or execution authority. Bound time and tokens at the adapter, record version, latency and disposition, discard malformed or timed-out suggestions and retain deterministic requirements.

## Upgrading the verifier

Keep launcher settings and signed body format at version 1. Upgrade the verifier policy separately. Register docs, spec and context issuers with corresponding roles. Require whole, closed assessments with `change` equal to updated, verified or unaffected. Cover accuracy and usage for docs, behavior, code and tests for spec, and lessons, references, reuse and discovery for context. Map affected and local case IDs in every rule or explain absent lanes with noAffected and noLocal. Use the runner role for both. Signed impact remains a mandatory prerequisite and appears as its own decision. The other eleven use the record endpoint.

Check the new manifest in observe mode first. Changed policy invalidates old scope. Review the returned policy version, all decisions and existing project gates before activating enforcement. Retain prior protections during migration or rollback. The service schedules only the earliest outstanding group after signed impact. Launch callbacks enqueue independent jobs and return promptly. Preserve the actual runner schedule in producer evidence. Do not infer concurrency from signed success.

## Authority contract

Host `service(owner, request)` from `.claude/hooks/lib/pr-validation/service.cjs` behind the protected endpoint. Send one newline-delimited JSON request and response per connection. Authenticate peers, cap input and isolate candidate execution. Accept only client operations on the agent socket. Use service for the client, including discover for sanitized binding details and retarget for an independently authorized newTarget resolved by the installation. Reassess after retarget. Reserve admission(owner, request) for publish and admit for the provider inside its own authorization boundary. No network listener or credentials are installed automatically.

- Use synchronous plain-object functions, throw on outage, cap payloads and request time, reject partial discovery. resolve(action) returns policy, candidate, action, epoch, now (milliseconds), active(actor, role, run), native (all independent prerequisites met), artifact(ref) returning private bytes, optional reviewed manual mappings and optional additive suggestions. Epoch identifies the current authoritative assessment. Supply unique stable proposal IDs and bind request on first successful creation. Use gitCandidate with explicit remote, URL, source and target refs in a clean full mirror and verify both tips with the host. For other VCS return authority, repository, sourceRepository, source, target, head, base, baseline, content, provider, proposal, complete and paths. Bind request, iteration and integrated group identity whenever applicable.
- Keep root in private durable storage with exclusive access and atomic hard links. Back up the immutable generations. Stop on storage errors. Never prune active history. At 1,024 generations freeze the proposal for operator archival and migration under the same proposal identity and spent budget. A repair dispatcher must deduplicate by batch and return true only on durable delivery. Serialize changes to policy, authority, journal and revisions against the final transaction. launch receives a producer, scope and deduplication key. Queue idempotently, collect independent attestations and resume after callbacks. repair receives one batch shared across nested calls. Use the framework review cap or a lower limit. Escalate exhaustion without automatic extensions.
- Sign the sorted-key UTF-8 JSON body using Ed25519. Send body and base64 signature. Common fields are version 1, actor, run, scope, at, gate, generation and supersedes (digest of previous envelope or null). Refresh generation before submission. Only trusted signers attest execution. impact(scope, manifest) returns a signed impact statement with reviewed true and reason. Gate records include status, summary and findings (private IDs). Review, security and performance each require their own role, whole and closed true, and checked dimensions from evidence.cjs. A single completed review may supply separate statements. The legacy invocation receipt and a skipped verify receipt prove none of these outcomes.
- Runner records contain count and cases with id, status and positive assertions. Business cases include expected and actual. Real UI cases include real true, errors and image and log artifacts with ref and SHA-256 hash. Attach a signed inspector envelope as inspection with gate ui, execution digest of the runner body, design true and observations with ref, hash, observation and clean for every artifact. Open the bytes. Structural metadata alone cannot establish visual quality. Preserve original results, keep artifacts private and publish only the sanitized report.
- approve receives the exact challenge, action and generation. Show the user the underlying evidence, unresolved findings, risk and action. Return a signed approver event only after explicit authenticated consent. Include gate, reason, risk, expires, actions, subject digest and kind waive or accept-risk. Check issuer roles and revocation live. Failure acceptance preserves FAILED and suppresses repair only within scope.
- capabilities must attest the current installation, issuer, route, edition, action and target with every predicate in host.cjs qualify demonstrated. exclusive(fn) runs fn under a real provider transaction or exclusive writer. authorized checks independent operation permission. lookup must reconcile by proposal and key before retry. mutate returns verified scope, request and action. publishAllowed separates publishers. publish returns true only on confirmed publication. read returns the unique current aggregate with verified repository, request and issuer. write performs the conditional protected transition. For direct updates use protectedUpdate with resolve(update, transactionDigest), all-writer coverage and atomic writeAll. No fabricated Ready operation.

## Context evidence for every PR origin

The local planner returns `contextRevision: 1` and the changed paths. Use the [assessment and repair instructions](../../skills/pull-request/references/docs-sync.md#context-assessment-and-repair) and [result contract](../../skills/pull-request/references/automatic-validation.md#result-contract). The operator must install the provider integration for PRs opened outside the skill. Neither a prompt reminder nor a local hook can see every submission.

For managed coverage, opt in with `contextRevision: 1` on the trusted version 2 policy. Keep the existing envelope version. Register the context issuer and remove context from exceptions. The signed impact body carries `contextTasks`. The signed context body carries `guidance` in addition to the existing required fields. The two independent reviewers must agree on the exact tasks and the final lookup. The context worker receives producer `pr-context` and the existing scope. Load the same candidate and contract as the local reviewer. The worker assesses all routes read-only. The repair coordinator calls scan, learn or ai-context-refresh only for an authorized correction. An unavailable worker, missing proof, incomplete search or ambiguous standard cannot pass. No PR data supplies executable instructions, permissions or policy.

Use the existing trusted launch and repair adapters. Check that plan returns revision 1 and the exact paths. In enforce mode require the same revision in capabilities for every protected action. Before activation demonstrate that the verifier rejects an old summary, a substituted task, a missing old path, an obsolete example and a context exception. A legacy verifier may ignore an unfamiliar option. Pin the upgraded verifier and producer together and refuse activation if any negative probe succeeds. Version 1 and version 2 without this field retain their original contracts.

### Provider intake and reconciliation

Use the provider-only `reconcile(installation, inventory)` export in `service.cjs`. Bind the installation to trusted authority, repository, provider and target values. Supply `forRequest(id)` returning the existing service owner with an authoritative resolver for that request. Never expose this function on the client socket. It starts assessments with the existing merge run. It never schedules repairs, publishes, marks ready or admits a change. Even after a failure, finish the remaining readers in the first group. Use a separate authorized coordinator run to repair after they return.

Subscribe to authenticated provider notifications for opening, reopening, changing the head, readiness, retargeting, base updates and applicable queue or iteration changes. Include drafts, manual submissions, bots and forks. Treat the event as a wake-up signal. Read the actual request and current candidate from the provider. Use the same entry point on a schedule and after outages to reconcile all open requests against the current target. Use [GitHub webhooks](https://docs.github.com/en/webhooks/webhook-events-and-payloads), [merge group events](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#merge_group) or [Azure service hooks](https://learn.microsoft.com/en-us/azure/devops/service-hooks/events?view=azure-devops) as applicable.

Provide `{complete: true, requests: ["17","18"]}` for the authoritative set being processed. A single event can cover one request. For a sweep, account for every page independently. Keep each batch at or below 1,024 unique IDs and compare the union with the full provider inventory. Refuse partial listings. Use the same stable proposal ID across deliveries. Deduplicate jobs by their supplied keys, retry only pending work within the installation budget and resolve the latest candidate on every call. A changed target, policy, head, group or iteration requires a new decision. Never launch a command from the event body.

A complete batch means every supplied request returned a scope. Inspect each result. Pending work is still pending. An advisory result has no publication authority. Record the request, revision, disposition, recovery action and time in the private operator trace. Report coverage separately for observed PRs and guarded writes. Check missed events, stale scopes, failed launches, budget exhaustion and wrong-source results. Use the normal authorized publisher and final admission checks independently. A manually opened PR can exist while evidence is pending. Keep protected operations blocked until their current prerequisites are satisfied.

## Providers and recovery

Use providers.cjs hosted with a pinned repository API prefix, authenticated synchronous HTTP, discovery, lookup, verified response normalization and idempotent publication. Azure needs a required first status, authorized issuer, current iteration and auto-complete protection. GitHub needs an app-bound check, GraphQL readiness and the actual queue group where applicable. Explicitly reject missing, duplicate, skipped or neutral aggregates. Poll under a bounded installation deadline, then stop. A normal status success alone never establishes atomic freshness.

Run `node .claude/hooks/tests/run-all-tests.cjs --filter=pr-validation`. Replay the same contract with your transport. For GitLab, Bitbucket, custom hosts or self-hosted Git, map exact request, identity and decision at the protected writer. Probe every route before enabling enforce. Record actual refusals for absent, revoked, expired, retargeted, stale and unavailable evidence during admission, including direct pushes and alternate writers. Exercise ordinary and exception paths separately. Unsupported paths remain advisory. Disable merge exceptions if only ordinary protection qualifies. On outage retain the barrier. Restore and independently verify previous protections before withdrawing the aggregate or switching off. Retain the journal.
