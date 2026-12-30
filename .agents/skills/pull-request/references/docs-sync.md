# Pull request — docs sync and the docs-staleness check

Read this before Step 3.4 and again before Step 7 opens or readies the pull request. It owns how a pull request keeps project docs in step with its changes; `SKILL.md` names when it runs.

**Rules first:**

- Every pull-request run calls `$docs-manager --mode=update` over the pull request's changes, then requires `node .claude/scripts/docs-staleness-check.cjs` to pass. Neither depends on the risk tier, and neither asks the user.
- Only the user's explicit request bypasses the check, with their reason recorded in the PR body. Never bypass because the check is noisy, slow or inconvenient.
- The check is local evidence: it reads one diff, never fetches and starts no app.

## 1. Sync docs over the pull request's changes

1. Resolve the base: the target from Step 1 as `origin/<target>`, already fetched by Step 2.
2. Run `$docs-manager --mode=update` with `base=origin/<target>` and `changed_files` set to the branch's changes plus local ones: `git diff --name-only --no-renames --relative <merge-base>` (staged and unstaged; `--no-renames` lists a moved file under its old and new paths, as the staleness check counts it) and `git ls-files --others --exclude-standard`, where `<merge-base>` is `git merge-base origin/<target> HEAD`. Run it inline with the host's skill mechanism, in the main session.
3. Its edits are candidate changes: stage them with the rest (Step 3), so Steps 3.5–5 test and review them with the branch.
4. For each impacted doc it verified and left unedited, docs-manager records the verdict (`docs-staleness-check.cjs record --fresh=<doc>`), as its update mode says. A doc it could not verify stays unrecorded and fails the check.

## 2. Run the docs-staleness check

```text
node .claude/scripts/docs-staleness-check.cjs --base=origin/<target>
```

- It maps every changed file (branch, staged, unstaged and untracked) to the docs it can make stale through `.claude/scripts/doc-impact-map.cjs`, including the feature map for a changed `featureMap.sources` file.
- An impacted doc passes when this change updates it, or when docs-manager recorded it fresh for exactly this change. Any later edit to a changed file voids the record, so a review or CI repair that changes files runs Section 1 again before the check.
- Exit 1 lists each stale doc with the changes that require it and the fix: run `$docs-manager --mode=update` again, or update the named doc. Fix the doc; never edit the check or its routing to pass. Exit 2 (no merge base, a git error, or an invalid project config that would route nothing) is a **Blocker**, never a pass.
- Run it in Step 5 on the final candidate, and again in Step 7 right before `gh pr create` or `gh pr ready`, and after every CI-repair commit in Step 8.

## 3. Bypass, only on an explicit request

When the user explicitly asks to bypass the docs-staleness check for this pull request, run it with their reason:

```text
node .claude/scripts/docs-staleness-check.cjs --base=origin/<target> --bypass-reason="<the user's reason>"
```

It passes, keeps the reason in its local record and prints a line. Copy that line into the PR body unchanged: `Docs staleness: bypassed at user request — <reason>`. A bypass covers only the run that carried the flag; a later run without it checks again.

## 4. Record it in the PR body

Add a `Docs sync` line: the docs docs-manager updated, the docs it recorded fresh, and the check result (`docs-staleness: PASS` with the base), or the bypass line above.

## Parallel documentation review

Check all three questions on every PR. Return separate verdicts even when no file needs editing. Use the configured roots and inspect actual consumers beyond the paths found by the staleness mapper.

- **docs** — Do setup, commands, configuration, examples, operational guidance, migration notes and user help still describe the resulting behavior? Verify the actual entry points and links.
- **spec** — For every feature or contract change trace business rule → acceptance criterion → case → test assertion → implementation and back. Check changed defaults, failures and removed behavior. Reconcile canonical specs, tests and code at their owners. If no spec system exists use the governing requirements and test evidence. Missing required coverage or ambiguous intent blocks completion.
- **context** — Look for added, changed, moved or retired reusable mechanisms, tools, principles, shared components and building blocks. Search lessons, project references, architecture and design guidance, the docs index, agent context and generated projections. Could a future agent discover the owner before reimplementing it? Where needed document what to reuse, when, constraints and a working example or pointer, then link it from the appropriate discovery route. Remove obsolete advice. Use canonical owners and regenerate derived context. Respect required approval for new lessons or policy changes.

### Context assessment and repair

The PR coordinator owns the diff. The impact and context readers independently inspect the same base and candidate. Start from every changed path, including old and new names, removals, indirect consumers, tests and guidance-only changes. Trace exports, real callers, aliases and existing advice by task as well as by symbol. Inspect configured references, lessons, examples, the docs index, root instructions and projections. In projects without configuration, use actual owners and discovery paths. A partial search or ambiguous standard stays blocked with its owner and next action.

The impact reader lists the affected tasks and the supported choice for each. The context reader checks what a future contributor would actually find. A shared implementation is something to call. An exemplar is a pattern to follow. A new export or repeated use is a lead. Check the intended contract, current rules and real callers before recommending it. An approved replacement takes precedence even when the old example still works. Retain any supported legacy instructions under their specific conditions. A routine use of an existing helper or private refactor can leave guidance alone with a reason.

After all readers join, the coordinator applies authorized corrections once per affected owner. Keep overlapping writes serial. Route by the finding:

- **scan** — Invoke `$scan --target=<key>` for a missing, outdated or retired shared implementation, tool, component, pattern or example in a scan-owned reference. Use the configured owner and [reuse evidence](../../scan/references/targets.md#reuse-evidence). For cross-cutting utilities use `project-structure`. Preserve valid annotations and unrelated guidance. A curated document goes to its owner. Do not run an unrelated scan to clear a finding.
- **learn** — Use `$learn` for a durable recurring lesson after checking existing guidance and stronger prevention. Require explicit confirmation before saving. A one-off refactor, duplicate or issue already caught by a guard needs no new lesson. Record a declined optional proposal. Resolve contradictory active lessons through their owner even when a new lesson is declined.
- **ai-context-refresh** — Check affected root pointers after other guidance settles. The [generator](../../ai-context-refresh/scripts/generate-claude-md.cjs) compares the current managed root to its inputs. It does not inspect a PR diff. Run `node .claude/skills/ai-context-refresh/scripts/generate-claude-md.cjs --check` in the isolated candidate when applicable. Exit 10 means missing, 11 means stale. Exit 0 includes markerless and explicitly project-owned roots. Follow the actual pointers and verify their triggers even on exit 0. Correct the owning inputs first. Use `$ai-context-refresh --mode update` for authorized managed changes or init for an expected missing root. Respect project ownership and smart-merge consent. Preserve manual prose and verify projections through the skill's handoff. A content-only edit with the same valid route needs no root rewrite.
- **verify** — Record the sources and reason for no change. The shared hook reminder names all three skills. It grants no write permission and supplies no PR evidence.

A read-only worker or bot without authority returns the correction and owner. Keep unresolved required work blocked. On conflict preserve both versions and reassess. Restage all approved changes and repeat the assessment on the new tree. For each affected task, start a fresh lookup from the ordinary project entry point without supplying the answer. Check the choice, a working caller, limits and the old recommendation. Include a legacy or unrelated control where applicable. A timestamp, a touched file or a resolving link alone cannot establish the correct choice. Record the outcome using [the result contract](automatic-validation.md#result-contract).
