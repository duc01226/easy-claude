#!/usr/bin/env node
'use strict';
/**
 * signal-scan — the shared, read-only change-set scanner behind `ai-signal-scan.cjs` and
 * `migration-signal-scan.cjs`.
 *
 * A review skill or workflow uses it as the objective answer to "is this class in scope?" before it
 * decides whether to run a specialist review. Both entry points apply the SAME convention class the
 * per-file convention hook delivers (the project's own class in `contextGroups` when it declares one,
 * else the framework's built-in class) through the SAME matcher (`explainGroupMatch`), so there is no
 * second signal list to drift.
 *
 * Usage (each entry point owns its class and labels):
 *   node .claude/scripts/<entry>.cjs [--staged | --unstaged | --base <ref> | --files a b c] [--json]
 *
 *   (default)   local changes: staged + unstaged vs HEAD, plus untracked files
 *   --staged    the index only
 *   --unstaged  working-tree edits, plus untracked files
 *   --base ref  what a branch or pull-request review examines: the files committed since the merge base
 *               with <ref> (`git diff <ref>...HEAD`) UNION the default local changes
 *   --files     the listed paths (absolute, or relative to the current directory)
 *
 * Each matched file lists its signals: `path` (which matcher: pathRegexes, pathGlobs, fileNameRegexes)
 * and `content` (the class's content label when a content signal matched). Content is read from disk
 * with the class's bounded, fail-open reader that never follows a link out of the project. Both output
 * forms (text and `--json`) carry signal NAMES only (the matcher, the class's content label), never
 * matched source text: that text comes from any file the scan reads.
 *
 * `status` in the JSON is the answer a caller may act on: "surface" (at least one matching file),
 * "clean" (the scan completed fully and found none: the only status that means "skip the review") or
 * "unknown" (a git error, a missing or rejected --base, a truncated file list, or a `--files` request
 * with no path or with paths outside the project that were not scanned: run the review or the fallback
 * search). Read-only and fail-open: git is run without a shell (argv arrays) and any failure is reported
 * in `errors`; the exit code is always 0. `--json` prints one JSON object for skills to parse.
 *
 * Load cost: Node built-ins plus the convention matcher; no project module and no git call at require time.
 */

const { execFileSync } = require('child_process');
const conventions = require('../../hooks/lib/file-conventions.cjs');

const MAX_FILES = 5000;
// What a content signal is called when the class carries no `contentLabel`.
const CONTENT_SIGNAL_NAME = 'content signal';
const GIT_MAX_BUFFER = 64 * 1024 * 1024;
// A ref is a revision expression, never an option: legal ref characters only (letters, digits and
// _ + # = , / . - @ ~ ^ { } :), no leading dash, no whitespace or control character, and no `..` (the range
// operator is appended by this tool). The git call also ends its options with `--`.
const SAFE_REF = /^[A-Za-z0-9_@+#=,][A-Za-z0-9._+#=,/@~^{}:-]*$/;
const isSafeRef = ref => SAFE_REF.test(ref) && !ref.includes('..');

function parseArgs(argv) {
    const args = { mode: 'all', base: null, files: [], json: false, warnings: [] };
    for (let i = 0; i < argv.length; i++) {
        const arg = argv[i];
        if (arg === '--json') args.json = true;
        else if (arg === '--staged') args.mode = 'staged';
        else if (arg === '--unstaged') args.mode = 'unstaged';
        else if (arg === '--base') {
            args.mode = 'base';
            args.base = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : '';
        } else if (arg.startsWith('--base=')) {
            args.mode = 'base';
            args.base = arg.slice('--base='.length);
        } else if (arg === '--files') {
            args.mode = 'files';
            while (argv[i + 1] && !argv[i + 1].startsWith('--')) args.files.push(argv[++i]);
        } else args.warnings.push(`ignored argument: ${arg}`);
    }
    return args;
}

function runGit(projectDir, gitArgs) {
    return execFileSync('git', gitArgs, {
        cwd: projectDir,
        encoding: 'utf8',
        windowsHide: true,
        maxBuffer: GIT_MAX_BUFFER,
        stdio: ['ignore', 'pipe', 'pipe']
    });
}

const nulList = output => output.split('\0').filter(Boolean);

/** Changed paths (repo-relative to `projectDir`, forward slashes) for a mode; failures go to `errors`. */
function collectChangedFiles(projectDir, args, errors, includeDeleted = false) {
    const diffFilter = includeDeleted ? 'ACMRTD' : 'ACMRT';
    const diff = extra => nulList(runGit(projectDir, ['diff', '--name-only', '-z', '--relative', `--diff-filter=${diffFilter}`, ...extra]));
    const untracked = () => nulList(runGit(projectDir, ['ls-files', '--others', '--exclude-standard', '-z']));
    const attempt = (label, fn) => {
        try {
            return fn();
        } catch (err) {
            const detail = String(err && err.stderr ? err.stderr : err && err.message ? err.message : err)
                .trim()
                .split(/\r?\n/)[0];
            errors.push(`git ${label} failed: ${detail}`);
            return [];
        }
    };
    // Everything a commit of the working tree would touch. A repository with no commit yet has no HEAD.
    const workingTree = () => {
        let vsHead = null;
        try {
            vsHead = diff(['HEAD', '--']);
        } catch {
            /* a repository with no commit yet has no HEAD */
        }
        return (vsHead !== null ? vsHead : attempt('diff --cached', () => diff(['--cached', '--'])).concat(attempt('diff', () => diff(['--'])))).concat(
            attempt('ls-files --others', untracked)
        );
    };
    let files = [];
    if (args.mode === 'staged') {
        files = attempt('diff --cached', () => diff(['--cached', '--']));
    } else if (args.mode === 'unstaged') {
        files = attempt('diff', () => diff(['--'])).concat(attempt('ls-files --others', untracked));
    } else if (args.mode === 'base') {
        if (!args.base) {
            errors.push('--base needs a ref (for example --base origin/main); nothing was scanned');
        } else if (!isSafeRef(args.base)) {
            errors.push(`--base ${JSON.stringify(args.base)} is not a plain revision (no leading dash, whitespace or "..")`);
        } else {
            // A branch or pull-request review examines the commits since the merge base AND the uncommitted work.
            files = attempt(`diff ${args.base}...HEAD`, () => diff([`${args.base}...HEAD`, '--'])).concat(workingTree());
        }
    } else {
        files = workingTree();
    }
    return Array.from(new Set(files.map(file => file.replace(/\\/g, '/'))));
}

/** The class to apply: the project's own class of that name (working copy), else the built-in framework class. */
function resolveClass(config, className, builtin) {
    const groups = config && Array.isArray(config.contextGroups) ? config.contextGroups : [];
    const own = groups.find(group => group && typeof group.name === 'string' && group.name.trim() === className);
    // The no-config fallback hands back the framework constant itself, which is still the built-in class.
    return own && own !== builtin ? { group: own, source: 'config' } : { group: builtin, source: 'builtin' };
}

/**
 * Scan `files` (repo-relative) against `group`. `readContent(rel)` defaults to the bounded reader
 * rooted at `projectDir`. Returns the report object the CLI prints; `surfaceKey` names the array of
 * matching files (`aiSurface`, `migrationSurface`) and `className` is echoed for downstream callers.
 */
function scan({
    projectDir,
    files,
    group,
    classSource,
    className,
    tool,
    surfaceKey,
    mode = 'files',
    base = null,
    readContent,
    errors = [],
    warnings = [],
    unscanned = 0,
    maxFiles = MAX_FILES
}) {
    const contentLabel = conventions.contentLabelOf(group);
    const ctx = { readContent: typeof readContent === 'function' ? readContent : conventions.createContentReader(projectDir) };
    const truncated = files.length > maxFiles;
    const scanned = truncated ? files.slice(0, maxFiles) : files;
    const surface = [];
    let incompleteMatches = 0;
    for (const file of scanned) {
        const explained = conventions.explainGroupMatch(group, file, ctx, true);
        if (explained.incomplete) incompleteMatches += 1;
        // Names, not text: the matched source text stays out of the report (it may come from any file the scan reads).
        if (explained.member)
            surface.push({
                file,
                signals: { path: explained.pathSignals, content: explained.contentSignals.length ? [contentLabel || CONTENT_SIGNAL_NAME] : [] }
            });
    }
    // Only a complete scan that found nothing is "clean"; a git error, a rejected base, a cut-off list or a
    // requested path that was never scanned proves nothing.
    if (incompleteMatches > 0) warnings.push(`${incompleteMatches} file(s) could not be classified within the configured regex budget`);
    const status = surface.length > 0 ? 'surface' : errors.length > 0 || truncated || unscanned > 0 || incompleteMatches > 0 ? 'unknown' : 'clean';
    return {
        tool,
        mode,
        base,
        class: className,
        classSource,
        contentLabel,
        status,
        scanned: scanned.length,
        truncated,
        incompleteMatches,
        inScope: surface.length > 0,
        [surfaceKey]: surface,
        errors,
        warnings
    };
}

/**
 * A file name as shown in text: control characters (terminal escapes, newlines) become `?`.
 * Code-point iteration keeps the check off a control-character regex and preserves astral characters.
 */
const displayName = name =>
    Array.from(String(name), char => {
        const code = char.codePointAt(0);
        return code < 0x20 || code === 0x7f ? '?' : char;
    }).join('');

/**
 * Render a report as text. `options.label` is the human surface name ("AI-feature", "Migration") and
 * `options.surfaceKey` the report array; the defaults keep the original AI wording byte-identical.
 */
function formatText(report, options = {}) {
    const label = typeof options.label === 'string' && options.label ? options.label : 'AI-feature';
    const surfaceKey = typeof options.surfaceKey === 'string' && options.surfaceKey ? options.surfaceKey : 'aiSurface';
    const surface = Array.isArray(report[surfaceKey]) ? report[surfaceKey] : [];
    const lines = [];
    if (surface.length === 0) {
        // Only a completed scan may say "No <label> surface"; anything else says the answer is unknown.
        lines.push(
            report.status === 'clean'
                ? `No ${label} surface detected in ${report.scanned} file(s) (class ${report.class}, ${report.classSource}).`
                : `${label} surface UNKNOWN: none found in ${report.scanned} scanned file(s), but the scan was incomplete (class ${report.class}, ${report.classSource}).`
        );
    } else {
        lines.push(
            `${label.charAt(0).toUpperCase() + label.slice(1)} surface: ${surface.length} of ${report.scanned} file(s) (class ${report.class}, ${report.classSource}).`
        );
        for (const entry of surface) {
            const parts = [];
            if (entry.signals.path.length) parts.push(`path: ${entry.signals.path.join(', ')}`);
            // Names, not text: matched source text stays out of the output (it may come from any file the scan reads).
            if (entry.signals.content.length) parts.push(`content: ${entry.signals.content.join(', ')}`);
            lines.push(`- ${displayName(entry.file)}  [${parts.join('; ')}]`);
        }
    }
    if (report.truncated) lines.push(`Note: only the first ${MAX_FILES} files were scanned.`);
    for (const message of report.errors) lines.push(`error: ${message}`);
    for (const message of report.warnings) lines.push(`warning: ${message}`);
    return `${lines.join('\n')}\n`;
}

/**
 * Run one scanner entry point end to end and write its report. `entry` owns the class and labels:
 * `{ tool, className, builtin, surfaceKey, label, resolveClass? }`. The exit code is always 0; any
 * problem is reported in `errors`/`warnings` so a review never crashes on its own triage.
 */
function runScanner(argv, entry) {
    const args = parseArgs(argv);
    const errors = [];
    const warnings = args.warnings.slice();
    const projectDir = require('./project-root.cjs').resolveProjectRoot({
        cwd: process.cwd(),
        scriptPath: entry.scriptPath || process.argv[1],
        env: process.env
    }).rootDir;
    let config = {};
    try {
        const { getProjectConfigStatus } = require('../../hooks/lib/project-config-loader.cjs');
        config = conventions.effectiveConfig(getProjectConfigStatus());
    } catch (err) {
        warnings.push(`project config unavailable, using the built-in class: ${err && err.message ? err.message : err}`);
    }
    // Entry-specific diagnostics (e.g. a malformed migration declaration) never block the scan,
    // but a rejected declaration is an error so the result is `unknown`, never `clean`.
    if (typeof entry.inspectConfig === 'function') {
        try {
            warnings.push(...(entry.inspectConfig(config) || []));
        } catch {
            /* a diagnostic is not a reason to fail a read-only triage */
        }
    }
    if (typeof entry.inspectConfigErrors === 'function') {
        try {
            errors.push(...(entry.inspectConfigErrors(config) || []));
        } catch {
            /* a diagnostic is not a reason to fail a read-only triage */
        }
    }
    let files;
    let unscanned = 0;
    if (args.mode === 'files') {
        files = args.files.map(file => conventions.toRepoRelative(file, projectDir, process.cwd())).filter(Boolean);
        // A request that was not fully scanned (no path at all, or paths outside the project) never yields "clean".
        unscanned = args.files.length === 0 ? 1 : args.files.length - files.length;
        if (args.files.length === 0) warnings.push('--files needs at least one path; nothing was scanned');
        else if (unscanned > 0) warnings.push('some --files paths are outside the project and were not scanned');
    } else {
        files = collectChangedFiles(projectDir, args, errors, entry.includeDeleted === true);
    }
    const { group, source } = entry.resolveClass(config);
    const report = scan({
        projectDir,
        files,
        group,
        classSource: source,
        className: entry.className,
        tool: entry.tool,
        surfaceKey: entry.surfaceKey,
        mode: args.mode,
        base: args.base,
        errors,
        warnings,
        unscanned
    });
    const text = args.json ? `${JSON.stringify(report, null, 2)}\n` : formatText(report, { label: entry.label, surfaceKey: entry.surfaceKey });
    process.stdout.write(text);
}

module.exports = {
    MAX_FILES,
    CONTENT_SIGNAL_NAME,
    GIT_MAX_BUFFER,
    SAFE_REF,
    isSafeRef,
    parseArgs,
    collectChangedFiles,
    resolveClass,
    scan,
    formatText,
    runScanner
};
