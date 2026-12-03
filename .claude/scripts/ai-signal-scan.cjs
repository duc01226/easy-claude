#!/usr/bin/env node
'use strict';
/**
 * ai-signal-scan — which files of a change set are AI-feature surfaces, and why?
 *
 * Review skills and `workflow-review-changes` use this as the objective answer to "is an AI feature
 * in scope?" before they decide whether to run the AI-engineering review. It applies the SAME
 * `ai-feature-gate` convention class the per-file convention hook delivers (the project's own class
 * in `contextGroups` when it declares one, else the framework's built-in class) through the SAME
 * matcher (`explainGroupMatch`), so there is no second signal list to drift.
 *
 * Usage
 *   node .claude/scripts/ai-signal-scan.cjs [--staged | --unstaged | --base <ref> | --files a b c] [--json]
 *
 *   (default)   local changes: staged + unstaged vs HEAD, plus untracked files
 *   --staged    the index only
 *   --unstaged  working-tree edits, plus untracked files
 *   --base ref  what a branch or pull-request review examines: the files committed since the merge base
 *               with <ref> (`git diff <ref>...HEAD`) UNION the default local changes
 *   --files     the listed paths (absolute, or relative to the current directory)
 *
 * The scan engine is shared with `migration-signal-scan.cjs` (`lib/signal-scan.cjs`): change-set
 * selection, status semantics, output shape and text/JSON formatting have one owner. Both forms carry
 * signal NAMES only, never matched source text. `status` is "surface", "clean" (a complete scan found
 * nothing) or "unknown" (any error, truncation or unscanned request: never a skip). Read-only and
 * fail-open: git runs without a shell (argv arrays), problems go to `errors`, exit code is always 0.
 */

const shared = require('./lib/signal-scan.cjs');
const conventions = require('../hooks/lib/file-conventions.cjs');

const CLASS_NAME = conventions.AI_FEATURE_GATE.name;
const MAX_FILES = shared.MAX_FILES;
const SURFACE_KEY = 'aiSurface';

/** The class to apply: the project's own `ai-feature-gate` (working copy), else the built-in framework class. */
function resolveClass(config) {
    return shared.resolveClass(config, CLASS_NAME, conventions.AI_FEATURE_GATE);
}

/**
 * Scan `files` (repo-relative) against the class. `readContent(rel)` defaults to the bounded reader
 * rooted at `projectDir`. Returns the report object the CLI prints.
 */
function scan({ projectDir, files, config, mode = 'files', base = null, readContent, errors = [], warnings = [], unscanned = 0 }) {
    const { group, source } = resolveClass(config);
    return shared.scan({
        projectDir,
        files,
        group,
        classSource: source,
        className: CLASS_NAME,
        tool: 'ai-signal-scan',
        surfaceKey: SURFACE_KEY,
        mode,
        base,
        readContent,
        errors,
        warnings,
        unscanned
    });
}

/** Text form; the defaults keep this entry point's wording for `ai-signal-scan`. */
function formatText(report) {
    return shared.formatText(report, { label: 'AI-feature', surfaceKey: SURFACE_KEY });
}

function main(argv) {
    shared.runScanner(argv, {
        tool: 'ai-signal-scan',
        className: CLASS_NAME,
        surfaceKey: SURFACE_KEY,
        label: 'AI-feature',
        resolveClass,
        scriptPath: __filename
    });
}

module.exports = {
    parseArgs: shared.parseArgs,
    collectChangedFiles: shared.collectChangedFiles,
    resolveClass,
    scan,
    formatText,
    CLASS_NAME,
    MAX_FILES
};

if (require.main === module) {
    try {
        main(process.argv.slice(2));
    } catch (err) {
        process.stderr.write(`ai-signal-scan: ${err && err.message ? err.message : err}\n`);
    }
    process.exitCode = 0;
}
