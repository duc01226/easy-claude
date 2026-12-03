#!/usr/bin/env node
'use strict';
/**
 * migration-signal-scan — which files of a change set are migration surfaces, and why?
 *
 * Review skills and `workflow-review-changes` use this as the objective answer to "is a migration in
 * scope?" before they decide whether to run `db-migrate --mode=review`. It applies the SAME
 * `migration-gate` convention class the per-file convention hook delivers (the project's own class in
 * `contextGroups` when it declares one, else the framework's built-in class) through the SAME matcher
 * (`explainGroupMatch`), so there is no second signal list to drift. When the project declares
 * `databases.migrations.paths` and has not merged its own class, those paths are added to the built-in
 * class so a custom layout is never a false `clean`.
 *
 * Usage
 *   node .claude/scripts/migration-signal-scan.cjs [--staged | --unstaged | --base <ref> | --files a b c] [--json]
 *
 *   (default)   local changes: staged + unstaged vs HEAD, plus untracked files
 *   --staged    the index only
 *   --unstaged  working-tree edits, plus untracked files
 *   --base ref  a branch/pull-request review: committed since the merge base UNION the local changes
 *   --files     the listed paths (absolute, or relative to the current directory)
 *
 * Output shape and status semantics are owned by `lib/signal-scan.cjs`: `status` is "surface", "clean"
 * (a complete scan found nothing: the only skip answer) or "unknown" (any error, truncation or
 * unscanned request). Both forms carry signal NAMES only, never source text or a matched value.
 * Read-only and fail-open: exit code is always 0 and a malformed `databases.migrations` declaration is
 * reported by field name (never by value), so the review can inspect the paths conservatively.
 */

const shared = require('./lib/signal-scan.cjs');
const conventions = require('../hooks/lib/file-conventions.cjs');
const { readMigrationsConfig } = require('../hooks/lib/migration-config.cjs');

const CLASS_NAME = conventions.MIGRATION_GATE.name;
const MAX_FILES = shared.MAX_FILES;
const SURFACE_KEY = 'migrationSurface';

const trimPath = value => String(value).replace(/\\/g, '/').replace(/^\.\//, '').replace(/\/+$/, '');

/**
 * The class to apply: the project's own `migration-gate` class (working copy), else the built-in
 * framework class, optionally widened by the declared `databases.migrations.paths`.
 */
function resolveClass(config) {
    const resolved = shared.resolveClass(config, CLASS_NAME, conventions.MIGRATION_GATE);
    const migrations = readMigrationsConfig(config);
    if (!migrations.enabled) return resolved;
    const paths = Array.isArray(migrations.value.paths) ? migrations.value.paths.map(trimPath).filter(Boolean) : [];
    if (!paths.length) return resolved;
    // A declared path is project truth, not a fabricated signal: a custom layout must not scan clean.
    // This widens the project class too, so a stale unmerged class cannot hide a declared path.
    const source = resolved.source === 'builtin' && paths.length ? 'config' : resolved.source;
    return { group: { ...resolved.group, pathGlobs: [...(resolved.group.pathGlobs || []), ...paths.map(p => `${p}/**`)] }, source };
}

/** Report why a declared migration config could not be used; fields only, never a value. */
function configWarnings(config) {
    const migrations = readMigrationsConfig(config);
    if (!migrations.errors.length) return [];
    return [`databases.migrations declaration rejected (${migrations.errors.join('; ')}); the scan reports unknown when no surface is found`];
}

/** A rejected declaration is an error: the scan must answer unknown, never clean. */
function configErrors(config) {
    const migrations = readMigrationsConfig(config);
    return migrations.present && migrations.errors.length ? [`databases.migrations declaration rejected (${migrations.errors.join('; ')})`] : [];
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
        tool: 'migration-signal-scan',
        surfaceKey: SURFACE_KEY,
        mode,
        base,
        readContent,
        errors,
        warnings,
        unscanned
    });
}

/** Text form; the surface label distinguishes it from the AI-feature scan. */
function formatText(report) {
    return shared.formatText(report, { label: 'migration', surfaceKey: SURFACE_KEY });
}

function main(argv) {
    shared.runScanner(argv, {
        tool: 'migration-signal-scan',
        className: CLASS_NAME,
        surfaceKey: SURFACE_KEY,
        label: 'migration',
        resolveClass,
        inspectConfig: configWarnings,
        inspectConfigErrors: configErrors,
        includeDeleted: true,
        scriptPath: __filename
    });
}

module.exports = { resolveClass, configWarnings, configErrors, scan, formatText, CLASS_NAME, MAX_FILES, SURFACE_KEY };

if (require.main === module) {
    try {
        main(process.argv.slice(2));
    } catch (err) {
        process.stderr.write(`migration-signal-scan: ${err && err.message ? err.message : err}\n`);
    }
    process.exitCode = 0;
}
