# Engineering Foundation Catalog — Project Setup Quality by Profile

Authoritative reference for `SYNC:engineering-foundation-gate`. The inline SYNC block is a condensed
pointer; **this file is the source of truth** for the profile axes, the seven dimensions, the verdict
vocabulary, and the warranting matrix. On any change here, re-run
`.claude/scripts/inject_engineering_foundation_gate.py` so every carrier re-propagates.

> **Companion gates — read the boundary before using this one.**
>
> | Gate                              | Asks                                                                                                 | Catalog                      |
> | --------------------------------- | ---------------------------------------------------------------------------------------------------- | ---------------------------- |
> | `scale-technique-gate`            | Is system-design technique X present at this scale?                                                  | `scale-technique-catalog.md` |
> | `scenario-stress-eval`            | Does the system SURVIVE failure/load scenario Y?                                                     | `scenario-stress-catalog.md` |
> | **`engineering-foundation-gate`** | **Can this team build, run, test and change the system safely — anywhere, repeatably, as it grows?** | **this file**                |
>
> The first two judge the **running system's design**. This one judges the **project's engineering
> foundation** — the setup that makes the system buildable, runnable, testable and changeable. They do
> not overlap: a system can score perfectly on caching and resilience while nobody but its author can
> build it.

## Contents

- [1 · Purpose](#1--purpose)
- [2 · Project profile — derive FIRST, from evidence](#2--project-profile--derive-first-from-evidence)
- [3 · Verdicts (per dimension)](#3--verdicts-per-dimension)
  - [Authority — when this gate blocks and when it only advises](#authority--when-this-gate-blocks-and-when-it-only-advises)
- [4 · The seven foundation dimensions](#4--the-seven-foundation-dimensions)
  - [F1 · Reproducible environment — "it runs the same way everywhere"](#f1--reproducible-environment--it-runs-the-same-way-everywhere)
  - [F2 · Supported execution modes — reproducible paths without a two-mode mandate](#f2--supported-execution-modes--reproducible-paths-without-a-two-mode-mandate)
  - [F3 · Environment-portable test execution — local, CI, and production-shaped](#f3--environment-portable-test-execution--local-ci-and-production-shaped)
  - [F4 · Test-strength proof — the suite is proven defect-sensitive](#f4--test-strength-proof--the-suite-is-proven-defect-sensitive)
  - [F5 · Performance & scale-under-data — an executable tier, not an opinion](#f5--performance--scale-under-data--an-executable-tier-not-an-opinion)
  - [F6 · Build & change scalability — cost of a change grows with the change, not the repository](#f6--build--change-scalability--cost-of-a-change-grows-with-the-change-not-the-repository)
  - [F7 · Mechanical quality harness — every machine-catchable defect is caught by a machine](#f7--mechanical-quality-harness--every-machine-catchable-defect-is-caught-by-a-machine)
- [5 · Warranting matrix (quick reference)](#5--warranting-matrix-quick-reference)
- [6 · Brownfield adoption ladder](#6--brownfield-adoption-ladder)
- [7 · Tool-agnosticism rule (binding)](#7--tool-agnosticism-rule-binding)
- [8 · Output — Foundation Readiness Matrix](#8--output--foundation-readiness-matrix)
- [9 · Closing reminder](#9--closing-reminder)

---

## 1 · Purpose

A project's foundation is what turns "the code is correct" into "the team can keep it correct". This
gate answers one question per dimension: **would an expert engineer joining this project tomorrow be
able to build it, run it, test it, trust its tests, and change it safely — on their machine, in CI,
and in production — and will that still be true when the codebase is ten times bigger?**

The gate is **purpose-stated and tool-agnostic by design.** It never names a linter, a container
runtime, a mutation-testing tool, a build system, or a load generator. Best practice and tooling turn
over faster than this document can; naming a tool would date the gate and would be wrong in half the
ecosystems it must serve. State the OUTCOME, detect the stack, research what the ecosystem currently
offers, present the top 2–3 options, let the user decide, and record the decision in the project's
config / reference docs so the next run reads it instead of re-deciding.

---

## 2 · Project profile — derive FIRST, from evidence

Every verdict below is relative to the profile. Deriving it is the first obligation; assuming it is a
defect. Cite `file:line`, config, CI definition, or infra manifest for every row below, with confidence.

| Profile element                    | Values                                                                                              | Read it from                                                                |
| ---------------------------------- | --------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| **Lifecycle** _(axis)_             | `G` greenfield (foundation being created) · `B` brownfield (foundation exists, under audit)         | presence of source history, existing build/CI config, the invoking workflow |
| **Scale tier** _(axis)_            | `T0` internal/single-instance · `T1` small SaaS (<10k) · `T2` high-scale (10k–1M) · `T3` massive    | **single-sourced in `scale-technique-catalog.md` — reuse, never re-derive** |
| **Business criticality** _(axis)_  | `B0` best-effort · `B1` important · `B2` business-critical · `B3` mission-critical/regulated        | **single-sourced in `scenario-stress-catalog.md` — reuse, never re-derive** |
| **Repo shape** _(axis)_            | `R0` single module · `R1` few modules (2–5) · `R2` many modules / multi-team · `R3` monorepo estate | LOGICAL modules now and at the planned horizon (domain/architecture map), team count, CODEOWNERS; record the package/deployable layout as current state, never as tier evidence |
| **Runtime surface** _(descriptor)_ | which of: service · web app · mobile · CLI · library · batch/worker · data pipeline                 | entry points, deploy manifests, package targets                             |

**Four axes, one descriptor — the distinction is load-bearing.** `Lifecycle`, `T`, `B` and `R` are the four
profile **axes**, and they are what the rest of this document reads: `Lifecycle` selects the authority split
(§3), and `T`/`B`/`R` drive the warranting matrix (§5). **Runtime surface is a descriptor, not an axis** — it
is ungraded, appears in no warranting column, and never raises or lowers a verdict by itself; it tells you
which dimensions are applicable at all (a published library has no deployment topology to run containerized).
Counting it as a fifth axis is the one way to read this table and disagree with the protocol consumers that
act on it, which enumerate four: the gate's `BLOCKED until` checklist (_"lifecycle + `T` + `B` + `R`"_) and
`SYNC:plan-quality` clause 12 (_"the four profile axes"_).

**Unknown axis → state the assumption explicitly and pick the LOWER tier.** Never default to `T3`/`B3`/`R3`:
over-stating the profile is how a gate turns into busywork that a small team correctly ignores.

**Never read the `R` tier from the layout under judgement.** `R` comes from logical modules and
measurements; the current layout is recorded beside it. A single-package layout cannot set the `R`
tier that then excuses that same layout.

**Criticality-signal floor (inherited from `scenario-stress-catalog.md`):** regulated / PII / financial /
health data, money movement, auth/identity, or legal-compliance scope raises `B` to **at least `B2`**
even absent SLA docs. `B` and `T` are independent — a low-traffic payroll run is low-`T`, high-`B`.

---

## 3 · Verdicts (per dimension)

| Verdict             | Meaning                                                                                 | Action                                                                          |
| ------------------- | --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| `PRESENT`           | Outcome is achieved and proven by cited evidence                                        | none                                                                            |
| `MISSING-WARRANTED` | Profile warrants it; no evidence it exists                                              | **greenfield: BLOCKING** · **brownfield: advise + name the smallest next step** |
| `PARTIAL-WITH-PATH` | Partly achieved; the remaining gap is named, with a concrete incremental step           | advise; carry the step into the plan                                            |
| `N/A-by-profile`    | Below the warranting profile — **a correctly-lean project scores PASS here, not a gap** | none — never report as a deficiency                                             |
| `OVER-ENGINEERED`   | Present but unwarranted at this profile; carrying cost exceeds value                    | **advise AGAINST**, name the carrying cost                                      |
| `UNVERIFIED`        | Could not be checked (no access, no runnable environment)                               | say so honestly — never score an unverified dimension as `PRESENT`              |

### Authority — when this gate blocks and when it only advises

This is the one place this gate deliberately differs from its two companions.

- **CREATING a foundation** (greenfield init, scaffold, a plan that stands up build/test/CI): a
  `MISSING-WARRANTED` dimension is **BLOCKING**. You are choosing the foundation right now; choosing
  to omit a warranted one is a decision that needs to be explicit, not a silent default.
- **AUDITING an existing foundation** (brownfield review, architecture audit, changes review): this
  gate is **ADVISORY**. It emits the matrix and a prioritized adoption path. It **NEVER mutates another
  review's score, `/20`, `/24`, verdict band, or PASS/FAIL** — the same rule that binds
  `scale-technique-gate` and `scenario-stress-eval`. Blocking a review of a ten-year-old codebase on
  foundations it never had produces a useless report, not a better project.

— why the split: the cost of adding a foundation is near zero at creation time and high afterwards.
The gate's strictness should track that cost, not the reviewer's mood.

---

## 4 · The seven foundation dimensions

Each dimension states an **Outcome** (what must be true — the checkable principle), **Proof** (the
evidence that settles it), **Warranted at** (the profile floor), an **Anti-over-engineering guard**,
and the **Depth owner** (the skill that owns detailed review, so this gate stays a gate and does not
duplicate a specialist).

---

### F1 · Reproducible environment — "it runs the same way everywhere"

**Outcome.** A person or machine that has never seen this repo can reach a working, running system by
following one documented path, and gets the same result every time. Nothing required to build or run
it lives only in someone's shell history, personal machine, or memory.

The failure this eliminates is **"works on my machine"** — which is not a joke about carelessness but
a structural property: the build depends on ambient state nobody declared.

**Proof — all of it cited, not asserted:**

- One documented bootstrap path (a command, script, or devcontainer-style definition) takes a clean
  machine to a running system; the doc is current enough that its steps match the repo.
- **Toolchain versions are pinned**, not floating — language runtime, package manager, build tool.
  A range that resolves differently next month is not pinned.
- **Dependencies resolve to exact versions** via a committed lock/manifest, so two people and CI
  install byte-identical trees. Transitive drift is the common leak.
- **Every external prerequisite is declared** (services, databases, brokers, certificates, ports,
  environment variables) with a documented way to obtain or fake each one. An undeclared prerequisite
  is the single most common cause of a broken first day.
- **Configuration is explicit and environment-injected**, never machine-implicit: no absolute local
  paths, no developer-specific hostnames, no "it only works if you already have X installed".
- **Determinism is real**: the same commit produces the same build output; anything intentionally
  non-deterministic (timestamps, build IDs) is named as such.

**Warranted at:** all profiles, from `T0`/`R0`. This is the floor. A one-person `T0` tool still has
a future maintainer, and that maintainer is usually the author, six months later.

**Anti-over-engineering guard:** hermetic/sandboxed build systems and fully-isolated dependency
graphs are warranted at `R2+`; requiring them of an `R0` script is `OVER-ENGINEERED`. A pinned
toolchain plus a lockfile plus an honest README satisfies `R0`/`R1` completely.

**Depth owner:** `scaffold` (greenfield), `architecture --mode=scalability` (brownfield audit).

---

### F2 · Supported execution modes — reproducible paths without a two-mode mandate

**Outcome.** The project has a documented, repeatable way to build, run, and test the capabilities it
actually supports. When it supports or requires multiple execution modes (for example, host and
container, local and managed service, simulator and device), those modes share configuration and
topology where possible and do not silently rot.

**Why this is a real dimension:** contributors need a reliable inner loop and the team needs a
repeatable path for CI, release, and incident reproduction. Host/container parity can provide that
for many services, but some project types have a single useful mode or depend on environments that
cannot be containerized (for example, a device toolchain or a managed/serverless runtime). Requiring
two modes everywhere adds setup and maintenance without improving those projects.

**Proof:**

- Name the execution modes the project uses or promises to contributors/operators and give the
  command or documented path for each.
- Exercise every claimed or required mode. If two modes are intentionally supported, use one source
  of truth for shared configuration/topology and test each mode to the extent its contract differs.
- If only one mode fits the runtime, platform, team, or delivery model, document why; verify that
  path and classify the second-mode comparison `N/A-by-profile` rather than inventing a mode.
- State which path CI/release exercises and explain any environment reach that is unavailable.
- **Cross-platform honesty:** if contributors use different operating systems/devices, document the
  supported path or name the tested boundary.

**Warranted at:** a reproducible build/run/test path is warranted whenever contributors or operators
must repeat those actions. A second mode is warranted only when the project uses/requires it or when
measured CI, deployment, debugging, or environment-parity needs justify maintaining it.

**Anti-over-engineering guard:** do not require containers, Compose, bare-host execution, device
simulation, or a second test direction solely to satisfy this dimension. The defect is a claimed or
required path that is broken or irreproducible, not a mode the project does not need.

**Depth owner:** `scaffold`, `production-readiness-review`.

---

### F3 · Environment-portable test execution — local, CI, and production-shaped

**Outcome.** The same test suites execute against a local environment, against CI, and against a
production-like (or production) environment — **parameterized by configuration, never by forked test
code**. What is unsafe to run against production is excluded by a declared, enforced mechanism, not by
a convention someone has to remember.

**Why:** a test that only ever runs against a developer's local stub proves the stub works. Value comes
from the ability to point the same assertions at a progressively more real environment. Forking the
suite per environment guarantees the environments diverge, because only one fork gets maintained.

**Proof:**

- The suite takes its target environment from **configuration/parameters**; there is no per-environment
  copy of the test code.
- **Environment-specific capability is discovered, not assumed**: a suite that needs a capability the
  target lacks reports `ENVIRONMENT-BLOCKED` — it does not silently pass.
- **Destructive/unsafe-in-production tests are explicitly categorized** and excluded from
  production-shaped runs by an enforced mechanism (a tag, a category, a gate) whose absence would fail
  loudly rather than quietly running something destructive.
- **Data strategy travels**: the suite's data setup works in each target environment it claims —
  which in practice means unique, additive, non-destructive data (see `SYNC:repeatable-test-principle`
  and `SYNC:test-data-isolation`, which own this depth).
- **Read-only/smoke tier for production**: where full suites cannot run against production, a
  declared subset (health, contract, smoke) can, and is.

**Warranted at:** local + CI at all profiles. Production-shaped target at `T1+` or `B2+`.
Running against _actual_ production is warranted only where a safe read-only subset exists — never
demand it otherwise.

**Anti-over-engineering guard:** do not require a production-target capability for a `B0` internal
tool, and never recommend running mutating tests against production. "Runs in prod" means a
**safe, declared, non-mutating subset** unless the project explicitly has an isolated production-shaped
staging environment.

**Depth owner:** `test-architecture-execution-contract` (the tier matrix), `integration-test --mode=review`.

---

### F4 · Test-strength proof — the suite is proven defect-sensitive

**Outcome.** There is evidence that the tests **actually fail when the code is wrong**. A suite that
passes is only meaningful if it is known to be capable of failing for the right reason. Assertions
that would hold regardless of whether the behavior is correct are worse than no tests: they cost
maintenance and buy false confidence.

**This is the dimension most projects get wrong**, because the usual proxy — line coverage — measures
which lines _ran_, not which behaviors are _protected_. A test can execute every line of a function and
assert nothing that would change if the function's logic inverted.

**Proof — choose a mechanism that fits the invariant, stack and budget:**

1. **Automated fault injection**: a tool systematically introduces small defects into the code under
   test and reports which survive undetected. A surviving defect is a missing or vacuous assertion —
   the killing test gets written. Use it as an automated gate only when its scope and threshold are
   meaningful and maintainable.
2. **Deliberate defect-seeding drill** — a local option for the highest-value protected behaviors
   (the invariants and business rules whose breach would be most costly), deliberately break the
   production code, run the suite, and record **which named test went red**. Restore the code. A
   behavior where nothing went red has no real protection — write the test that would have caught it.
   Record the drill: the behavior, the defect introduced, the test that caught it (or the gap found).
3. **Assertion-intent audit** (weakest, but always available): read the assertions and ask of each,
   _"what wrong behavior would this catch?"_ Flag assertions that would hold under an inverted
   implementation, that assert only non-nullness or a type, that re-assert the input, or that assert
   framework/infrastructure bookkeeping rather than the outcome the system owns.

**Line coverage is a DIAGNOSTIC, never a gate.** Low coverage is a useful negative signal (something is
untested). High coverage is not evidence of quality. Never fail a build on a coverage percentage — it
reliably produces tests written to touch lines rather than to protect behavior.

**Warranted at:** all profiles with tests. Match the standing mechanism to the risk and reuse
effective local tools. Static assertion review can assess lower-risk tests and identify where an
execution probe would add value. Independently, each change completes the failure and passing
proof that `SYNC:verify-last-order` and `SYNC:test-review-gate` require.

**Anti-over-engineering guard:** do not demand a full-repository mutation run on every commit — it is
slow and mostly redundant. Scope the automated signal to **changed code**, and scope the drill to the
**highest-value invariants**, not to every test.

**Scope boundary — do NOT re-litigate a solved question.** Per-change enforcement of this is already
owned by `integration-test --mode=review` **Gate 1**, whose _Mutation Probe Ledger_ is required on both the
tool path and the manual-fallback path, with no PASS without the ledger. **This dimension asks a
different question:** does the PROJECT HAVE a test-strength mechanism wired into its harness at all?
A project can pass every diff-level review and still have no standing sensor, because each review only
ever saw one change. Report the _setup_ gap here and the _assertion_ gap there — never both.

**Depth owner:** `SYNC:harness-setup` (sensor design), `integration-test --mode=review` (per-change
enforcement and assertion quality), `spec [mode=tests]` (which behaviors must be protected).

---

### F5 · Performance & scale-under-data — an executable tier, not an opinion

**Outcome.** Performance is **measured by something that runs and can fail**, against data volumes
representative of the target scale — not merely reasoned about in review. The system is shown to hold
its performance as data grows, and to **degrade rather than die** under volume: no unbounded memory
growth, no out-of-memory crash, no exhausted connection pool, no query that loads an entire table
because nobody ever ran it against a big one.

**Why this is separate from the analysis gates:** `scale-technique-gate` asks whether an index or a
cache is _present_, and `scenario-stress-eval` asks whether the design _would survive_ a data-growth
scenario. Both are reasoning, both are deliberately advice-only, and both can be satisfied by a system
that has never once been run against a large dataset. This dimension asks for the **executable
counterpart**: seed a lot of data, run it, and let the numbers fail the build.

**Proof:**

- A **performance/load tier exists and is locally runnable** with a documented command under [Harness Engineering](../skills/shared/protocols/harness-setup.md), like any other test
  tier (it belongs in the tier matrix — see `SYNC:test-architecture-execution-contract`).
- **Representative data volume** can be generated on demand — a seeding path that produces realistic
  quantities and realistic _shapes_ (distribution, cardinality, skew), not a million identical rows.
  A hot-path query behaves differently against uniform data than against real skew.
- **Explicit budgets that FAIL**: named latency/throughput/memory/resource thresholds that the run
  asserts against. A performance test that only reports numbers is a dashboard, not a gate — someone
  has to read it, and eventually nobody does.
- **Growth is exercised**: behavior is compared across at least two volumes (e.g. 10× apart) so that
  a super-linear curve is visible. A single data point cannot distinguish O(n) from O(n²).
- **Resource exhaustion is a tested outcome**: the system's response to volume beyond its budget is
  known and bounded — backpressure, paging, a clean error — rather than an OOM kill. Unbounded
  result-set loading, unbounded in-memory accumulation, and unbounded concurrency are the three
  recurring causes; each should be provably absent or provably bounded on the paths that matter.
- **Runs where it means something**: a performance number from a laptop under a container CPU limit is
  a regression signal, not a capacity statement. Say which it is.

**Warranted at:** `T1+` or `B2+` for a real tier with budgets. At `T0`/`B0`: use one local command
that exercises the largest expected volume with a bounded-work or resource assertion. The developer
can start that command manually. At `T2+`: growth curves and resource-exhaustion behavior become
non-optional.

**Anti-over-engineering guard:** do not recommend a distributed load-generation platform for a
small internal service. The floor is "we ran it against a lot of data on purpose, and we know what
broke first."

**Depth owner:** `performance-review` (analysis depth, budgets, symptom→cause triage),
`seed-test-data` (volume generation), `scenario-stress-eval` (design-level survival).

---

### F6 · Build & change scalability — cost of a change grows with the change, not the repository

**Change-proportional development cost.** Treat the cost of change as an architectural quality
alongside runtime and data scalability. An isolated edit should have an isolated development and
verification path wherever feasible. Count all affected dependencies and prerequisites. Explain,
justify, measure and bound unavoidable global work. Apply the same principle to a script, a
modular monolith, a device or a distributed system. A build may mean loading, generating,
packaging or preparing a device. Use the equivalent local or manual operation where no automated
stage exists. A single inexpensive full path can meet both feedback and authoritative needs.

**When to apply.** At initialization capture expected logical growth, typical edits, workload,
team and concurrent sessions. During stack selection and design compare at least the simplest
viable approach and the next option at that horizon. At scaffold establish commands or repeatable
steps and a baseline. At the first runnable milestone replace assumptions with observations.
For a relevant plan or diff recheck only changed reach, setup, reuse, resource or delivery costs.
At audit compare equivalent baselines and rank incremental remedies by impact, risk and effort.
At release verify the actual critical path and preservation of mandatory evidence. Reuse current
proof across steps. Ordinary changes use deterministic checks. Schedule costly drills separately
or run them on explicit request. Never start a workload solely because an audit lacks proof.

**Profile for F6.** Read `R` from the LOGICAL module count now and at the plan horizon (from the
domain/architecture map), the team count and MEASURED stage times. Record the current packaging
(packages, workspaces, deployables) as an observation; it is the decision under review, so it never
grades itself and never justifies `N/A` (§2).

**Checks (BC-1..BC-7).** Judge each as warranted; satisfy it with the stack's existing tools, and
research, present and record a new one per §7.

- **BC-1 Measure first.** Per-stage wall time of the inner-loop check and of the CI critical path,
  warm and cold, with the hot spot named and a budget recorded. Restructure only a measured hot spot
  over budget. _Proof:_ the recorded numbers, the command that produced them and the budget.
- **BC-2 Units follow modules.** A **declared** architecture style, written where the next engineer
  finds it; each logical module maps to a build unit the project's build tool can select, or the gap
  is recorded with a measured trigger; boundaries are enforced **mechanically** (an import against the
  intended direction fails a check), so the affected set does not decay into "everything"; technical
  implementation sits behind abstraction so a technology swaps without touching business logic (depth:
  `SYNC:complexity-prevention`). _Proof:_ the module→unit map and the enforcing check.
- **BC-3 Affected scope.** Lint, type and unit checks run per affected unit plus its dependents,
  computed from declared dependencies: by graph (workspace task runner, build tool with a dependency
  graph, solution/project filters, workspace modules, graph-based test selection) or by declared path
  rules — whichever the stack uses. Caching is real and **measured**: an unchanged unit is not rebuilt,
  a no-op build is fast, and the hit rate is observed, not assumed. Shared roots (lockfile, toolchain,
  CI definition, shared config) escalate to the full run, and so does a selection too broad to save
  time. An empty computed selection exits cleanly and is reported SKIPPED, naming what it skipped —
  never green evidence. The selection is advisory: only the full run is merge and default-branch evidence.
- **BC-4 Whole-app stages named.** Stages that cannot be scoped — a single deployable's build,
  integration against a shared database, E2E, migrations — are listed with their measured cost and
  their bound (path filters, sharding, cache, schedule), and are never presented as affected-scoped.
  Some stacks cannot partially build one deployable: an affected build or deploy needs separate
  deployables, while affected lint/type/unit needs build units or graph-based test selection.
- **BC-5 Shared generated artifacts.** A generated types/schema/client file or a single migration
  chain that spans modules is owned per module, or recorded as an accepted coupling with the trigger
  that splits it.
- **BC-6 Aggregate gates reconciled.** A coverage threshold, zero-match rule or id-tagging rule the
  project declares holds per unit on affected runs and in aggregate on the full run, and the full run
  stays the merge evidence. This reconciles a gate the project already has; it does not make line
  coverage a gate (F4).
- **BC-7 Cost and parity.** CI minutes, including runner-OS multipliers, compared with the allowance;
  a local-first entry point runs the same scoped command CI runs (F7), and the inner loop stays scoped
  and quick while the exhaustive run belongs in CI. If the only available check is the slow
  exhaustive one, that is the finding.

**Warranted at:** `R0` — BC-1 as one measured warm run with its budget, plus BC-7 parity; the rest `N/A-by-profile`
citing that number. `R1` — BC-1; BC-2 as a declared style plus the module→unit map or its trigger;
BC-4; BC-5; BC-6 when the project declares an aggregate gate; BC-7. `R2+` — all seven, including a
computable affected set, measured caching, enforced boundary checks and scoped pipelines. `R3` —
additionally build-graph-level scoping across the estate.

**Revisit triggers.** Record at least one with every `N/A` or deferred check: a measured stage time
crossing the recorded budget, logical modules outgrowing build units by the recorded ratio, or CI
minutes nearing the allowance.

**Anti-over-engineering guard:** a single-module `R0` project does not need affected-set computation,
a build graph, or module-boundary enforcement — recommending them is `OVER-ENGINEERED`. Do not demand
workspace packages, a task runner, a remote cache or split pipelines while measured stage times sit
inside the recorded budget; `N/A-by-profile` then cites the measurement and the trigger that reopens
it. Conversely, splitting a small system into many modules to look modular creates a distributed
monolith: coupling survives the split while the build cost doubles. The trigger is real module count,
real team count and measured time, never aesthetics.

**Evidence for BC-1 through BC-7.** Use the profile above to size the work. For expected growth
answer all seven scenarios below, even before implementation. A mechanism may be inapplicable.
Name the equivalent question, reason and revisit trigger instead of requiring new infrastructure.
Where a mechanism is used, its correctness and isolation obligations apply at every size.

1. **Isolated edit (BC-1/2/4).** Trace one implementation file through direct and transitive
   consumers, invalidation, rebuilds, checks, startup and first useful feedback. Challenge a
   forbidden dependency. Inspect global registries, barrel exports, eager loading and common
   setup. Compare independent units, incremental compilation and type checking, persistent
   state, artifact reuse, and lazy or on-demand startup where supported. For each whole-system
   stage state why, expected and observed cost, budget, mitigation and owner.
2. **Unchanged repeat (BC-1/3).** Repeat the same command with matching inputs. Record work
   avoided and repeated, hit and miss reasons and elapsed savings against a cold run. Inspect
   dependency, compiler, task, artifact and test caches across local, remote and later sessions.
   A configured cache or a hit alone proves neither useful savings nor correctness.
3. **Shared change (BC-3/5/6).** Compare independent expected consumers with actual selection
   and execution, including unit, integration, end-to-end, contract, database and performance
   checks and the services, fixtures, data and builds each requires. Use a dependency graph,
   declared ownership, rules or validated runtime evidence. Probe a shared contract, configuration,
   lockfile and generated change. Unknown reach requires full verification. A computed empty
   set is skipped, an explicit unmatched filter fails. Focused feedback cannot replace mandatory
   merge, production, security or release proof. One run may serve both if it meets every obligation.
4. **Tenfold growth (BC-1/2/7).** Grow logical modules, routes, tests, data or generated outputs
   tenfold in a model or controlled fixture. Explain which boundary limits unrelated work,
   the extra edit sites and what measured threshold triggers restructuring. Include repeated
   setup, shard imbalance, runner capacity, queueing, failure and retry costs. Trace the longest
   dependent delivery path to a trustworthy result. Compare building once and promoting verified
   outputs with rebuilding. Count elapsed time separately from aggregate billed work.
5. **Concurrent sessions (BC-1/4/7).** Compare sequential and concurrent work across worktrees,
   developers and agents. Measure combined CPU, memory, storage, waiting and duplicated builds.
   Bound admission by live shared capacity. Share only safe immutable inputs. Isolate mutable
   outputs, temporary files, instances, ports, databases, fixtures, browsers and evidence. Match
   each result to the exact candidate including local edits, session, environment and command.
6. **Restart (BC-3/4).** Cancel a job or resume after shutdown. Check child termination, cold
   recreation, abandoned state and concurrent publishers. Inventory size, owner, expiry and
   safe reclamation for installations, caches, containers, servers, worktrees, databases, build
   outputs and test artifacts. Bound total storage and idle time, expose consumption and eviction.
   Verify active peers survive cleanup. Unknown ownership forbids deletion.
7. **Incorrect optimization (BC-3/6).** In an isolated fixture first prove a valid control, then
   substitute a stale result or omit a known consumer. Observe rejection or correct cold fallback
   before crediting enforcement. Freeze expectations independently of the selector. For reusable
   computation check source, transitive inputs, tools, platform, environment, configuration,
   lockfiles, generated files, renames and deletions. Check integrity, authorized producers and
   atomic publication under interruption, corruption and competing writers, even with content
   addressing. For executable artifacts also verify provenance and exact identity before use.
   Verification evidence separately needs current scope, actual outcomes and policy authority.
   Bypass suspect entries and recompute safely or stop. Never accept a stale pass.

**Assessment record.** Derive budgets from technology, projected growth, hardware, team,
concurrency, business need and cost. Label each figure measured, estimated, assumed or target.
Before code exists give a verification method, responsible owner and milestone. Once runnable,
require actual evidence or mark the gap unverified. Compare equivalent inputs and conditions.
Record cold, warm, unchanged and single-edit build times, first useful feedback, first successful
validation and total elapsed time. Separate waits, setup, compilation, tests and cleanup. Record
selected versus executed checks, avoidable builds, reuse reasons, peak memory, CPU time and
utilization, queue time, disk, concurrent demand, critical path and delivery cost as applicable.

For each concern report requirement | applicability | evidence | current capability | gap or risk |
growth impact | prevention | effort | trade-offs | verification method | revisit trigger. Distinguish
configured, observed, mechanically enforced (a demonstrated refusal), missing, unverified,
not applicable and over-engineered. These describe evidence within existing verdicts and severity,
never a new score. Record the smallest useful next step. Prefer native reports or witnessed repeatable
checks. Read [the optional offline assessment](development-scalability.md) when comparing structured
observations to project expectations or reproducing the controls.

**Scope boundary.** `architecture --mode=scalability` already SCORES this: gate **G2 Build & CI
Scalability** (BC-1..BC-7 present, or `N/A` citing a measured stage time within the recorded budget
plus its revisit trigger) and gate **G4 Boundary Enforcement** ("dependency direction and module
boundaries are explicit and enforceable"). Where that review has run, **cite its verdict rather than
re-scoring** — this dimension only confirms the question was examined and is not silently absent.

**Depth owner:** `architecture --mode=scalability` (G2/G4 — build/CI scalability, module isolation,
distributed-monolith risk), `architecture --mode=review` (diff-level boundary drift and build-scope
drift), `harness-setup` (affected command and build-scalability fitness),
`SYNC:complexity-prevention` (cost of change in the code itself).

---

### F7 · Mechanical quality harness — every machine-catchable defect is caught by a machine

**Outcome.** No human reviewer spends attention on a defect class a machine could have caught, and no
such defect reaches the main branch. Every mechanical check runs **locally on the same command CI
runs**, and fires at the earliest cheap point.

**Why:** reviewer attention is the scarcest resource in the project. Every formatting nit, unused
import, or obvious type error that reaches a human is attention stolen from the design and correctness
questions only a human can answer. And a check that exists only in CI teaches people to push to find
out — which is the slowest possible feedback loop.

**Coverage — the classes to account for.** Name them by the defect class they catch, and select
current tooling per ecosystem at decision time:

| Class                      | Catches                                                                   |
| -------------------------- | ------------------------------------------------------------------------- |
| Formatting                 | style churn and diff noise — should be automatic and unarguable           |
| Lint / correctness rules   | known bug patterns, unsafe constructs, dead or unreachable code           |
| Type / static analysis     | contract violations before runtime; the strongest available strictness    |
| Complexity & duplication   | change-amplifying structures, copy-paste divergence                       |
| Architecture fitness       | boundary/dependency-direction violations, layering breaches (executable)  |
| Dependency health          | known vulnerabilities, unmaintained/abandoned packages, license conflicts |
| Secret scanning            | credentials committed to history                                          |
| Build/test gates           | the suite itself, plus the test-strength signal from **F4**               |
| Documentation/config drift | generated artifacts, references, and configs that no longer match source  |

**Proof:**

- Each warranted class is either **present with its command cited**, or explicitly recorded as
  `N/A-by-profile` with a reason. An unlisted class is an unexamined class.
- [Harness Engineering](../skills/shared/protocols/harness-setup.md) requires a locally runnable baseline for correctness, security and performance with no required paid service or vendor account. Existing CI runs the same local command, configuration and version. Record observed results and enforcement separately.
- **Checks are enforcing, not advisory**: a violation fails something. A warning stream nobody reads
  is not a harness. Where a check is newly introduced to a brownfield project, a **ratchet** (fail on
  new violations, tolerate the existing baseline) is the correct pattern — it is `PRESENT`, not
  `PARTIAL`, because it prevents regression from day one. This is regression prevention, not risk acceptance: read `.claude/docs/security-harness-catalog.md#brownfield-and-exceptions` when baselining security findings. Never silently accept live credentials or exploitable high-consequence paths; exact exceptions need evidence, a compensating control, responsible owner, expiry and revisit trigger.
- **Strictest reasonable defaults**, loosened only deliberately and with a recorded reason. Every
  disabled rule should be explicable; a large silent suppression list is itself a finding.
- **Fast feedback ordering**: cheap checks first (pre-commit/pre-push), expensive last (CI, scheduled).

**Warranted at:** formatting, lint, type/static analysis, and build/test gates at **all** profiles —
these are the floor. Architecture fitness at `R1+`. Dependency health and secret scanning at any
profile that ships or handles real data (and unconditionally at `B2+`). Complexity/duplication and
drift checks at `R1+`/`T1+`.

**Anti-over-engineering guard:** do not stack four overlapping analyzers that report the same class;
the carrying cost is noise and slow builds, and the result is people learning to ignore output.
One well-configured enforcing check per class beats three advisory ones.

**Depth owner:** `linter-setup` (selection and configuration), `SYNC:harness-setup` (feedforward vs
feedback control design), `security-audit` (dependency/supply-chain and secret depth).

---

## 5 · Warranting matrix (quick reference)

`✓` warranted · `·` not warranted at this profile (a `PASS`, not a gap) · `◐` warranted in reduced form

| Dimension                         | T0/B0/R0 | T1/B1/R1 | T2/B2/R2 | T3/B3/R3 |
| --------------------------------- | :------: | :------: | :------: | :------: |
| F1 Reproducible environment       |    ✓     |    ✓     |    ✓     |    ✓     |
| F2 Supported execution modes      |    ◐     |    ◐     |    ◐     |    ◐     |
| F3 Environment-portable tests     |    ◐     |    ✓     |    ✓     |    ✓     |
| F4 Test-strength proof            |    ◐     |    ✓     |    ✓     |    ✓     |
| F5 Performance & scale-under-data |    ◐     |    ✓     |    ✓     |    ✓     |
| F6 Build & change scalability     |    ◐     |    ◐     |    ✓     |    ✓     |
| F7 Mechanical quality harness     |    ◐     |    ✓     |    ✓     |    ✓     |

`◐` means the applicable scope depends on project evidence, as described in that dimension's
_Anti-over-engineering guard_. For F2, a second execution mode is warranted only when the project
supports or requires it; a single reproducible mode may make the comparison `N/A-by-profile` at any
scale. For other dimensions, reduced checks may be appropriate at `T0/B0/R0` (for example F4 = proof
for top invariants; F5 = one documented volume check; F6 = one measured warm run plus local/CI
parity; F7 = the relevant formatter/lint/type/test checks). Read the guard and runtime profile, not just the tick.

**The matrix reads on the highest applicable axis as a starting point.** A `T0` system handling
regulated data is `B2` and takes the `B2` column. Repo shape (from logical modules) and measured stage
times drive F6; scale and criticality drive the other baseline tiers. Runtime, deployment, and platform evidence may change applicability; record
the reason rather than forcing a tool or mode from the matrix.

---

## 6 · Brownfield adoption ladder

A brownfield audit that returns seven `MISSING-WARRANTED` verdicts and no path is a demoralizing
document nobody acts on. Every brownfield finding must name **the smallest next step that produces
value on its own**. Recommended ordering — each rung is independently valuable and makes the next
cheaper:

1. **Pin and lock (F1).** Pin the toolchain, commit the lockfile, write down the prerequisites.
   Cheapest possible step; immediately stops a class of "works on my machine".
2. **One command, one truth (F1/F7).** Make the checks a developer needs runnable by one local command
   — the same one CI runs. Nothing new is enforced yet; the loop just gets honest.
3. **Ratchet the harness (F7).** Turn on format/lint/types/dependency+secret scanning in
   fail-on-new mode. The existing baseline is tolerated; regression stops today.
4. **Prove the tests (F4).** Run the seeding drill against the top invariants. This usually finds the
   most alarming result of the whole audit, and it needs no tooling or budget.
5. **Repair an applicable execution/environment path (F1/F2/F3).** Verify the project's supported
   modes and target reach; add another mode only when its runtime, team, CI, or deployment contract
   warrants it. Parameterize the suite by target when that fits the existing harness.
6. **Measure before optimizing (F5).** Seed a realistic volume, get one honest number and one budget.
   A single asserted budget beats an unread dashboard.
7. **Measure, then draw the boundaries (F6).** Record build/test stage times and name the hot spot;
   declare the style, then enforce the dependency direction mechanically; computable affected sets
   follow from enforced boundaries, not before them.

Sequence deviations are fine when evidence justifies them — say why. What is not fine is a list of
seven gaps with no first step.

---

## 7 · Tool-agnosticism rule (binding)

**Never hardcode a tool choice in this gate, in a report it produces, or in a protocol derived from
it.** State the outcome; detect the stack; research what the ecosystem currently offers; present the
top 2–3 options with trade-offs; let the user decide; record the decision in the project's config or
reference docs so subsequent runs read the decision instead of re-litigating it.

— why: this gate must stay correct across ecosystems it has never seen and across years of tooling
turnover. An outcome ("mechanically enforced dependency direction") stays true; a tool name is wrong
in most ecosystems on the day it is written and wrong in all of them eventually.

A project that has already recorded its choices is `PRESENT` on that dimension regardless of which
tools it picked, provided the outcome is achieved and proven.

---

## 8 · Output — Foundation Readiness Matrix

Emit one row per dimension, always all seven, never a filtered subset (an omitted row is
indistinguishable from an overlooked one):

| dimension | warranted at this profile? | present? | verdict | evidence (`file:line` / config / CI) | smallest next step |
| --------- | -------------------------- | -------- | ------- | ------------------------------------ | ------------------ |

Precede it with the derived profile — the four axes (`Lifecycle · T · B · R`) each with its confidence and
evidence, plus the runtime surface as a descriptor. Follow it with the ordered adoption path for brownfield,
or the blocking list for greenfield.

---

## 9 · Closing reminder

**Derive the profile from evidence before judging anything.** Never default to the highest tier.

**A lean project that correctly needs less is a PASS, not a gap.** The anti-over-engineering guard is
first-class, symmetric with the criticality floor, and applies to every dimension.

**Blocking when creating a foundation; ADVISORY when auditing one.** When advisory, emit the matrix as
guidance and **NEVER mutate any score, `/20`, `/24`, verdict band, or gate PASS/FAIL.**

**State outcomes, never tools.** Best practice turns over; the outcome does not.

**Drift-guard:** the profile axes, dimensions, verdicts, and warranting matrix are AUTHORITATIVE in
this file. On any change, update this catalog FIRST, then re-run
`.claude/scripts/inject_engineering_foundation_gate.py` to re-propagate the condensed inline block.
Scale tier stays single-sourced in `scale-technique-catalog.md`; business criticality in
`scenario-stress-catalog.md`.
