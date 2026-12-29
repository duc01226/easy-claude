# Claude Code Scripts

Centralized utility scripts for Claude Code skills.

## Installation

`scan_skills.py` and `generate_catalogs.py` recover missing PyYAML on use through
`lib/python_dependencies.py`. They reuse an existing local target first, then try
one interpreter-wide wheel install and one wheel install into the local target
under project-root `tmp/claude-temp/python-packages`. If that also fails, typically
because the interpreter is newer than PyYAML's published wheels (for example CPython
3.15 with PyYAML 6.0.3), a third attempt builds only PyYAML from source into that
target; its build dependencies stay wheel-only. Each attempt has a 30-second deadline, uses literal argv and
noninteractive pip, and verifies the actual import. Managed Python or denied/offline
installs fall back without overriding system protection. If every attempt fails,
the helper prints pip's last error line and the required tool exits 3 with its
existing installation recipe; it never reports a skipped check as passing.

Set `CK_AUTO_INSTALL_DEPENDENCIES=0` to disable automatic attempts. Python `-S`
probes intentionally disable recovery too. Broken transitive imports still surface.
Read `requirements.txt` when changing the declared PyYAML constraint, and
`lib/python_dependencies.py` when changing recovery. Project dependencies remain
owned by the existing local startup installer; graph setup keeps its separate
install-on-use owner.

Manual installation from the project root:

```powershell
# Windows
py -3 -m pip install -r .claude/scripts/requirements.txt
```

```sh
# macOS / Linux
python3 -m pip install -r .claude/scripts/requirements.txt
```

See [pip installation options](https://pip.pypa.io/en/stable/cli/pip_install/) when
checking interpreter/target behavior. The same running interpreter is used on all three
platforms; neither shell activation nor global PATH rewriting is needed.

## resolve_env.py

Centralized environment variable resolver that follows Claude Code's hierarchy.

### Priority Order (Highest to Lowest)

1. **process.env** - Runtime environment variables (HIGHEST)
2. **PROJECT/.claude/skills/\<skill\>/.env** - Project skill-specific
3. **PROJECT/.claude/skills/.env** - Project shared across skills
4. **PROJECT/.claude/.env** - Project global defaults
5. **~/.claude/skills/\<skill\>/.env** - User skill-specific
6. **~/.claude/skills/.env** - User shared across skills
7. **~/.claude/.env** - User global defaults (LOWEST)

### CLI Usage

```bash
# Resolve a variable for a specific skill
python ~/.claude/scripts/resolve_env.py GEMINI_API_KEY --skill visual analysis tooling

# With verbose output
python ~/.claude/scripts/resolve_env.py GEMINI_API_KEY --skill visual analysis tooling --verbose

# Find all locations where variable is defined
python ~/.claude/scripts/resolve_env.py GEMINI_API_KEY --find-all

# Show hierarchy for a skill
python ~/.claude/scripts/resolve_env.py --show-hierarchy --skill visual analysis tooling

# Export format for shell sourcing
eval $(python ~/.claude/scripts/resolve_env.py GEMINI_API_KEY --export)
```

### Python API Usage

```python
# Add to sys.path if needed
import sys
from pathlib import Path
sys.path.insert(0, str(Path.home() / '.claude' / 'scripts'))

from resolve_env import resolve_env, find_all, show_hierarchy

# Simple resolution
api_key = resolve_env('GEMINI_API_KEY', skill='visual analysis tooling')

# With default value
api_key = resolve_env('GEMINI_API_KEY', skill='visual analysis tooling', default='fallback-key')

# With verbose output
api_key = resolve_env('GEMINI_API_KEY', skill='visual analysis tooling', verbose=True)

# Find all locations
locations = find_all('GEMINI_API_KEY', skill='visual analysis tooling')
for description, value, path in locations:
    print(f"{description}: {value}")

# Show hierarchy
show_hierarchy(skill='visual analysis tooling')
```

### Integration Pattern

Skills should use this script instead of implementing their own resolution logic:

```python
#!/usr/bin/env python3
import sys
from pathlib import Path

# Import centralized resolver
sys.path.insert(0, str(Path.home() / '.claude' / 'scripts'))
from resolve_env import resolve_env

# Resolve API key
api_key = resolve_env('GEMINI_API_KEY', skill='visual analysis tooling')

if not api_key:
    print("Error: GEMINI_API_KEY not found")
    print("Run: python ~/.claude/scripts/resolve_env.py --show-hierarchy --skill visual analysis tooling")
    sys.exit(1)

# Use api_key...
```

### Benefits

- **Consistent**: All skills use the same resolution logic
- **Maintainable**: Single source of truth for hierarchy
- **Debuggable**: Built-in verbose mode and find-all functionality
- **Flexible**: Supports both project-local and user-global configs
- **Clear**: Shows exactly where each value comes from

### Testing

```bash
# Test without any config files
python ~/.claude/scripts/resolve_env.py TEST_VAR --verbose

# Test with environment variable
export TEST_VAR=from-runtime
python ~/.claude/scripts/resolve_env.py TEST_VAR --verbose

# Test with skill context
python ~/.claude/scripts/resolve_env.py GEMINI_API_KEY --skill visual analysis tooling --find-all
```

## generate_catalogs.py

Generate YAML catalogs from command and skill data files. Outputs to stdout by default for easy consumption by Claude.

### Usage

```bash
# Generate skills catalog (outputs to stdout)
python .claude/scripts/generate_catalogs.py --skills

# Generate commands catalog (outputs to stdout)
python .claude/scripts/generate_catalogs.py --commands

# Generate both catalogs (outputs to stdout)
python .claude/scripts/generate_catalogs.py

# Write to file instead of stdout
python .claude/scripts/generate_catalogs.py --skills --output .claude/SKILLS.yaml

# Verify committed catalog matches regeneration
python .claude/scripts/generate_catalogs.py --skills --check .claude/SKILLS.yaml

# Refresh/check marker-region inventory counts (the sync's `counts` stage refreshes every document
# listed in .claude/scripts/lib/count-marker-files.cjs; run this for one file by hand)
python .claude/scripts/generate_catalogs.py --inject-counts CLAUDE.md
python .claude/scripts/generate_catalogs.py --check-counts CLAUDE.md

# View help
python .claude/scripts/generate_catalogs.py --help
```

### Input Files

Located in the same directory as the script:

- `commands_data.yaml` - Source data for commands
- `skills_data.yaml` - Source data for skills

### Output

By default, outputs YAML to stdout. Use `--output PATH` to write to a file instead.

**Note:** The script can be run from any directory - it resolves input files relative to the script location.

## doc-impact-map.cjs

Routes the current code changes to the `docs/project-reference/**` docs and `docs/project-config.json`
sections those changes can make stale. Backs the impact-scoped context checks in `/docs-manager --mode=update`,
so a post-change freshness check costs a few targeted verifications instead of a full `/scan-all`.

Routing is derived from `docs/project-config.json` (`contextGroups`, `modules`, `testing`, `e2eTesting`,
`styling`, `designSystem`, `specRoots`, `featureMap.sources`) plus change-class rules for manifests, infra/CI, the docs tree, and
the AI-harness surface — no project paths are hardcoded. It is fail-open: bad config, bad regex, or a git
failure degrades to "route it anyway / warn", never to a false "fresh".

### CLI Usage

```bash
# Map the current changes (working tree -> last commit -> untracked)
node .claude/scripts/doc-impact-map.cjs --text
node .claude/scripts/doc-impact-map.cjs --json

# Map a branch diff instead of the working tree
node .claude/scripts/doc-impact-map.cjs --base=origin/main --text

# Map an explicit file list
node .claude/scripts/doc-impact-map.cjs --text src/Billing/Entities/Invoice.cs

# Claims mode: which file references inside a doc no longer resolve?
node .claude/scripts/doc-impact-map.cjs claims --text docs/project-reference/project-structure-reference.md
node .claude/scripts/doc-impact-map.cjs claims --json      # every reference doc under the configured root (docs/project-config.json -> docsRoots.projectReference.path; default docs/project-reference)
```

### Output (map mode)

Per impacted doc: `doc`, `exists`, `lastScanned`/`ageDays`, `scanTarget` (full-rescan escalation),
`checks` (which verifications apply), `changedFiles`/`addedFiles`/`deletedFiles`, `heuristicOnly`.
Plus `configSections` (impacted `project-config.json` sections), `unrouted` (files no rule matched —
these are UNKNOWN, not fresh), `fastExit`, and `warnings`.

### Output (claims mode)

Per doc: `checked` (path claims found), `missing` (resolves nowhere — a dead citation, i.e. a stale doc),
and `ambiguous` (short-form citations like `shared/contract.md` that resolve by suffix to a real file —
imprecise rather than dead). Splitting the two keeps the dead list short enough that people still read it.
The suffix lookup reads `git ls-files`; where git cannot list the project (no work tree, no git on the
host) it walks the project tree instead and records the git failure in `warnings`, so a live file is
not reported dead for want of git.

The configured business-spec root's explicit `INDEX.md` citation resolves at
that root, including a nested configured root. It is not interpreted as a
module index underneath the root a second time. Missing files, traversal and
symlinks escaping the configured root still fail; an unrelated index with the
same basename cannot satisfy the citation.

The same check runs as a hard gate: the `reference-doc-freshness` suite fails the build when any
reference doc cites a path that no longer exists.

A doc that names a file precisely BECAUSE it is gone (a retired artifact, a deliberately-recorded
broken link) exempts that citation with a line-scoped `<!-- dead-link-ok -->` marker. It applies to
its own line only — never doc-wide — so later rot in the same file still fails the gate.

Tests: `node .claude/hooks/tests/run-all-tests.cjs --filter=doc-impact-map`
`node .claude/hooks/tests/run-all-tests.cjs --filter=reference-doc-freshness`

## pr-validation.cjs

Read [automatic validation](../skills/pull-request/references/automatic-validation.md) when coordinating a PR. Run `node .claude/scripts/pr-validation.cjs plan <base-ref>` from the repository root. The host invokes the returned checks. Use `next` and `check` with the same ref and the JSON result array on stdin. Node integrations can use `run(capture, dispatch)` with a synchronous candidate reader and an asynchronous agent dispatcher. Resolve a worker only after its work ends, including cleanup. The dispatcher owns resource locks and timeouts. No shell commands are loaded from reports. The exported immutable `waves` define the twelve IDs. A map of handlers can replace the dispatcher. `check(snapshot, rows, bypass)` validates measured timings and the exact exception list. CLI publication also checks the committed scope. Read the automatic validation reference above for migration from untimed reports.

## docs-staleness-check.cjs

The pull-request docs gate built on `doc-impact-map.cjs`: it maps a pull request's changes (the branch since
its merge base with the target, plus staged, unstaged and untracked files) to the docs they can make stale,
and exits `1` for each impacted doc the change neither updates nor had recorded fresh by
`/docs-manager --mode=update` for that exact change. Heuristic routes and docs that do not exist are not
checked. One merge-base lookup, one diff and one listing; it never fetches.

```bash
node .claude/scripts/docs-staleness-check.cjs --base=origin/main            # PASS, or FAIL with one fix per doc
node .claude/scripts/docs-staleness-check.cjs record --fresh=<doc>          # docs-manager: verified, no edit needed
node .claude/scripts/docs-staleness-check.cjs --bypass-reason="<reason>"    # only when the user explicitly asks
```

Records live in `tmp/docs-staleness/record.json` <!-- path-role: user-local --> and bind to the content of the changed files, so any later
edit voids them. An edit to a feature-map area doc counts as an edit to the map. Exit `2` means no merge base, a git error or an invalid project config. Tests:
`node --test .claude/scripts/tests/docs-staleness-check.test.cjs`.

## Context delivery tools

Read this section when comparing compatible and candidate concise delivery or
retrieving workflow selection depth. The shipping default stays compatible until
all required behavioral, deterministic and native host/platform evidence passes.
These tools never change that default or grant permissions. Read
[the profile contract](../docs/configuration/README.md#context-delivery-profile)
for precedence and checkout rollback, and
[portable evidence](../docs/framework-portability.md#concise-guidance-evidence)
for adapter prerequisites and assessment inputs.

The Node commands use the same form on Windows, macOS and Linux, from the project
root. Renderer output is public synthetic context, not private host instructions.

| Tool | Command | Output / boundary |
| --- | --- | --- |
| Workflow catalog | `node .claude/scripts/workflow-catalog.cjs [--mode=ask\|auto\|off]` | Existing bounded catalog with activation tiers and registry discovery; read before selecting a workflow in concise delivery |
| Both-profile renderer | `node .claude/scripts/context-delivery-audit.cjs render` | Seven first-prompt carriers at ask/default, no project route prose, plus separate later catalog/diagnosis text; JSON transport excluded equally |
| Evaluation preparation | `node .claude/scripts/context-delivery-evaluate.cjs` | Writes the frozen job list under project `tmp/` and builds no world; preparation reports behavioral evidence NOT RUN. A run builds each world with its bounded public discovery bundle just before its job and removes it after grading unless `--keep-worlds` is given |
| Authorized evaluation | `node .claude/scripts/context-delivery-evaluate.cjs --adapter <adapter.json>` | Isolated external host trials and graded receipts; requires an authorized adapter, actual usage/tool results and separately established isolation |
| Reference Claude adapter | `CTX_EVAL_MODEL=<model> node .claude/scripts/context-delivery-evaluate.cjs --adapter <adapter.json>` with `args` naming `.claude/scripts/context-evaluation-adapters/claude-code.mjs` | Runs each job through headless Claude Code with a PostToolUse observer (`claude-code-observer.mjs`) recording per-call file changes, inside a strict shell sandbox with no network and an allowlisted environment (macOS; Linux/WSL2 need the seccomp filter; native Windows refused); pass `--output` outside any project. Containment and limits in `.claude/docs/framework-portability.md`. `CTX_EVAL_DEBUG_DIR` keeps a failed job's reason. Tests: `context-evaluation-adapter.test.mjs` |
| Reference Codex adapter | same command, `args` naming `.claude/scripts/context-evaluation-adapters/codex.mjs`; `CTX_EVAL_MODEL=<model>`, or `CTX_EVAL_CODEX_OSS=1` for a local open-weight model | Runs each job through `codex exec --json` in Codex's workspace sandbox (network off, temp directories excluded, private `CODEX_HOME`). Declare `jobTimeoutMs` in the adapter JSON for a slower model. Tests: `context-evaluation-codex-adapter.test.mjs` |
| Evidence assessment | `node .claude/scripts/context-delivery-audit.cjs assess <evidence.json>` | Current source/policy/bundle-bound complete-pair/outcome/cost/native-proof assessment; exit 1 when adoption evidence is missing or fails |

For optional token estimates, pipe renderer JSON to
`context-delivery-tokens.py` after installing `tiktoken` in an isolated Python
environment. Windows: `py -3 .claude/scripts/context-delivery-tokens.py`;
macOS/Linux: `python3 .claude/scripts/context-delivery-tokens.py`. It records the
installed tokenizer version and `o200k_base` estimate. The scoped target is at
most 2,500 concise tokens and at least 60% below compatible; later reads and actual
whole-session traffic remain separate. Token savings alone do not establish
behavioral quality or authorize promotion.

Frozen evaluation v4 allows observed evidence files under `tmp/reports/` and
`tmp/analysis/` before task-input reads, while those reads must still precede
task-state changes. Limits are 64 regular artifacts, 256 KiB per file and 2 MiB
total; inventory is bounded to 10,000 entries and depth 32. Grading reads only
contained regular task files up to 1 MiB through checked, closed descriptors.
Exceeding artifact/inventory budgets makes observation incomplete. Required
outlier diagnoses are trimmed nonblank strings of at most 4,096 characters.
The custom-route case proves selection and actual definition loading, not
completed audit quality. Every changed world invalidates older evidence. Complete skill reads may span successful pre-edit outputs. Trusted optional `readChunks` uses UTF-8 byte offsets for framed or out-of-order output; its exact content and complete coverage are checked. Output plus chunk text is bounded to 4 MiB and 4,096 relevant chunks per required file (4,096 chunks per event); malformed or over-budget evidence is incomplete.

## Protocol, profile and report tools

Run every command from the project root; each works the same on Windows, macOS and Linux (`node <script>`; Python modules are imported, not run).

| Script | Command | Purpose |
| --- | --- | --- |
| `build-protocol-projection.cjs` | `node .claude/scripts/build-protocol-projection.cjs [--check]` | Generates `.claude/skills/shared/protocols/` (one `<tag>.md` per shared protocol, `<tag>.part-<n>.md` for a tag over the bin, and `index.json`) from `.claude/skills/shared/sync-inline-versions.md` and `.claude/skills/shared/protocol-groups.json`. Also validates the `universal` group's authored `bins` layout (every universal tag in exactly one bin, each rendered bin within the 9,500-character limit). Rebuild in the same change as any canonical protocol edit; `--check` is read-only and exits 1 when the output is stale or the group data is invalid |
| `lib/protocol-guide-carrier.cjs` | `require` only | JavaScript recognizer of the `PROTOCOL-GUIDES` guide-line format and of the retired `Root-carried protocols` pointer line that guards must not find (twins of `format_guide_line` and `root_pointer_lines` in `sync_blocks.py`; `sync-update-blocks.py --mode=strip-root-pointer` removes one); sensors and injectors call it instead of copying the regex |
| `sync-skill-profile.cjs` | `node .claude/scripts/sync-skill-profile.cjs [--personal] [--check]` | Applies `skillProfile` from `docs/project-config.json` to `.claude/settings.json` `skillOverrides` (owned keys only, ledger `.claude/skill-profile.generated.json`); exports `resolveProfile`, which the Codex and OpenCode syncs use for the called-skill set (workflow steps, agent skills, `calledByOthers`, `entrySkills`) and refusals, plus the crash-consistent writers `writeTextAtomic` and `writePairCrashConsistent` they share. Read `.claude/config/README.md#skill-profile` for the contract |
| `skill-activation-eval.mjs` | `node .claude/scripts/skill-activation-eval.mjs --cases <file.json> [--host=claude\|codex] [--runs=3] [--min-hit-rate=<0-1>] [--max-false-rate=<0-1>] [--timeout-ms=<ms>] [--json]` | Measures whether each prompt starts the skill it should (and only that one) over fresh headless, read-only host runs (Claude: only `--tools Skill,Read,Glob,Grep`, mutating tools also disallowed); the host gets an allowlisted environment plus the named framework switches (`FRAMEWORK_SWITCHES`: mode, quiet rules, route, decision-support and auto-trigger preferences, commit review mode, prompt ledger switch, router kill switches — never other `CK_` names). Reports hit and false-trigger rates and the `framework` state: effective mode, skill auto-trigger policy and route mode with the layer that decided each, and each passed switch with its normalized value (never a path or other `CK_` value), and exits 2 when any run is unmeasured (errored or timed out). Guide: `.claude/docs/configuration/native-session-smoke.md#activation-evals` |
| `session-usage-report.cjs` | `node .claude/scripts/session-usage-report.cjs --transcript <path> [--compare <path>] [--run <runId>] [--json]` | Offline token usage of one Claude session (main + sub-agents, each response once; non-cached total apart from cache reads), an A/B comparison, and a run's deviation log (step id and kind only, never evidence text) |
| `open-report.cjs` | `node .claude/scripts/open-report.cjs <path>` | Opens a generated report under the project `tmp/` or `temp/` in the default viewer with a literal argv — only report file types (`.html`, `.htm`, `.md`, `.txt`, `.pdf`, `.png`, `.jpg`, `.jpeg`, `.svg`, `.json`, checked case-insensitively on the resolved file); opens nothing under `CI` or `CK_NO_AUTO_OPEN=1`, or on Linux without a display, and always prints the path |
| `framework-ci.cjs` | `node .claude/scripts/framework-ci.cjs [--scope=changed\|full] [--base=<rev>] [--head=<rev>] [--plan] [--json]` | Runs the framework's own test lanes (Codex sync verify, `test-all-hooks.cjs`, hook suites) for the whole tree or only for what a change affects; owns the lane commands that `.github/workflows/ci.yml` runs. Changed scope (default) compares the merge-base with `origin/main` against the working tree, or `--base`..`--head` (one commit: `--base=<sha>~1`); harness files, manifests, the CI workflow, an unreferenced hook or a selection over half the suites escalate to full. Changed scope is advisory; only `--scope=full` is merge evidence. `--plan --github-output=<file>` is the CI gate step; `--lane=<id> [--suites=<all\|a,b>]` runs one planned lane. Exit 0 pass, 1 a lane failed, 2 usage or git error |
| `harness-readiness.cjs` | `node .claude/scripts/harness-readiness.cjs [--json] [--root <dir>]` · `--record=declined\|proposed [--reason "<text>"]` | The task-start readiness check (GuidedWorkflow BR-GWF-21): reports whether the formatter, linter, type check and test checks are proven, configured or missing, from the project config, the two committed proof records (the harness inventory's Summary and `.verify-baseline.json`, where a recorded hash of the current `lint`, `typecheck` or `affected` command proves it) and the manifests only (workspace packages one level deep, at most 50); never walks the tree, runs no tool, uses no network, writes nothing. JSON carries `verdict` (`ready`, `gaps`, `declined`, `proposed`), `offer`, `action` (`setup` or `propose` for a team-owned repository), each gap's `why` and `fix`, and informational `runtime` and `verify` rows. `--record` writes only the local answer file `tmp/claude-temp/.harness-readiness-decision` (7 days, covering the gaps open when recorded). The optional first step of `workflow-feature`, `workflow-bugfix` and `workflow-implement-spec` runs `/harness-setup --mode=readiness` only when `offer` is true. Exit 0 ran, 2 usage error |
| `line_endings.py` | imported by the block injectors | `read_text`/`write_text` keep a file's own line-ending style (any CRLF → CRLF, else LF; new files LF), so an injector never flips a file's newlines on Windows |

Run `node .claude/scripts/framework-ci.cjs --lane=static --scope=changed --base=<pr-base>` for lint and formatting on changed working files. Add `--head=<sha>` to require a complete, clean checkout at that commit before waiting for an execution slot. Keep the checkout stable while the run is queued and during the checks. The runner checks the checkout again when admitted and after checking. Use `--lane=static --scope=full` for all source. Shared runner or configuration changes, linked or nonregular paths, and an argument set over the platform-safe bound widen the check. A selection with no live applicable JavaScript reports `SKIP`, including when both tools ignore all selected files. Hosted changed checks use the pinned base and head from a compatible planner. Older planner outputs use the full static command. The full CI suite supplies merge evidence for this repository.

Tests: `node --test .claude/scripts/tests/build-protocol-projection.test.cjs` · `sync-skill-profile.test.cjs` · `skill-activation-eval.test.mjs` · `context-evaluation-adapter.test.mjs` · `open-report.test.cjs` · `injectors-respect-guides.test.cjs` · `framework-ci.test.cjs` · `harness-readiness.test.cjs` (same folder); `node .claude/hooks/tests/run-all-tests.cjs --filter=session-usage`
