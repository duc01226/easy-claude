#!/usr/bin/env node
'use strict';

if ((require.main === module || !require.main) && require('./lib/framework-runtime.cjs').skipHook(module)) return;

/**
 * Review-before-commit PreToolUse gate.
 *
 * Blocks an agent `git commit` when the CURRENT changeset has no review
 * fix-loop receipt. Satisfying receipts are minted by `commit-review --fix-loop`, `changes-review
 * --fix-loop`, `why-review --fix-loop`, and `workflow-review-changes
 * --fix-loop` when they converge (see `lib/review-receipt.cjs`). A `skip`
 * receipt also clears it: the `commit` skill mints one for a Low-risk candidate
 * or on the user's explicit request. This is a bounded speedbump, not a security boundary:
 * it exists so an unreviewed commit cannot happen by forgetfulness.
 *
 * Fail closed for commit statements whose target or candidate cannot be
 * resolved safely. CLEAN, CHANGED and ERROR are distinct; only a confirmed
 * CLEAN candidate bypasses a receipt. Unsupported invocation contexts return
 * actionable recovery guidance and never become a clean result.
 *
 * Under `reviewGate.mode: enforce` (project config, off by default) it also gates `gh pr create` and
 * `gh pr ready`: the branch's committed head needs a whole-branch receipt (review or recorded skip)
 * against the merge-base with the pull request's base. See `lib/review-receipt.cjs` for the branch
 * target and for attested review receipts.
 *
 * After the review check allows a candidate, the verify check reads `reviewGate.verify` (default
 * warn): a candidate with no passing verify receipt over its exact tree (`lib/verify-receipt.cjs`)
 * gets a warning that names the new failures and the fix, or is refused under enforce. Off skips it.
 * Warn mode stays silent while no verify command is configured; readiness setup owns that nudge.
 *
 * The same mode governs one bug-class prevention line (BR-GWF-24, `lib/prevention-record.cjs`): when a
 * `/fix` ran in this session (its marker) and no valid prevention record was written after it, warn
 * adds one warning line, enforce refuses the commit, off says nothing. A fault in that check never
 * blocks: the marker can be stale (an abandoned fix, another branch), so it stays advisory.
 *
 * Composes AFTER `doc-sync-gate.cjs`.
 *
 * @hook PreToolUse
 * @matcher Bash
 */
const { inspectCommand } = require('./lib/command-inspection.cjs');
const { classifyStatement, findRepository, canonical, AMEND_ABBREVIATIONS } = require('./lib/git-statement.cjs');
const { runPreToolHookSync, isHookEntryPoint } = require('./lib/hook-runner.cjs');
const { reportHookInternalError } = require('./lib/debug-log.cjs');
const {
    captureReviewTarget,
    matchReviewReceipt,
    matchSkipReceipt,
    stagedBranchReviewBases,
    reviewGateMode,
    readCurrentBranch,
    hasAnyReceipt,
    FORBIDDEN_GIT_ENV
} = require('./lib/review-receipt.cjs');

function statementCwd(input) {
    return input?.tool_input?.cwd || input?.cwd || process.cwd();
}

const UNSUPPORTED_COMMIT_FLAGS = new Set(['--include', '-i', '--only', '-o', '--interactive', '--patch', '-p', '--pathspec-from-file', '--pathspec-file-nul']);
const COMMIT_VALUE_FLAGS = new Set([
    '--message',
    '-m',
    '--file',
    '-F',
    '--author',
    '--date',
    '--cleanup',
    '--template',
    '-t',
    '--reuse-message',
    '-C',
    '--reedit-message',
    '-c',
    '--trailer',
    '--fixup',
    '--squash'
]);
const SAFE_COMMIT_FLAGS = new Set([
    '--all',
    '-a',
    '--allow-empty',
    '--allow-empty-message',
    '--no-verify',
    '--verify',
    '--signoff',
    '-s',
    '--quiet',
    '-q',
    '--verbose',
    '-v',
    '--status',
    '--no-status',
    '--reset-author',
    '--no-post-rewrite',
    '--gpg-sign',
    '-S',
    '--no-gpg-sign',
    '--no-edit'
]);
const NO_COMMIT_FLAGS = new Set(['--dry-run', '--help', '-h']);
// Options that make the commit message something other than the literal -m/-F text (work-claim exemption only).
const MESSAGE_SHAPING_FLAGS = new Set(['--fixup', '--squash', '--template', '-t', '--reuse-message', '-C', '--reedit-message', '-c']);
const SAFE_SHORT_FLAGS = new Set(['-s', '-q', '-v', '-n']);

/**
 * A Git context variable the command may not set as a prefix of its commit, or of the wrapper that
 * runs it: every variable `FORBIDDEN_GIT_ENV` names, plus GIT_CEILING_DIRECTORIES, which is accepted
 * only from the host (TC-FIT-016). A statement before the commit is refused whatever it sets
 * (`earlierStatementReason`), so no earlier statement is read for variables.
 */
function isContextGitVariable(name) {
    return typeof name === 'string' && (FORBIDDEN_GIT_ENV.test(name) || /^GIT_CEILING_DIRECTORIES$/i.test(name));
}

function tokenValue(token) {
    return typeof token === 'string' ? token : token?.value;
}

function tokenValues(tokens) {
    return (tokens || []).map(tokenValue);
}

// A real invocation is `git [global-option...] commit ...`, so ADJACENCY is the signal: `git`,
// then only option-shaped tokens (each optionally taking one value), then `commit` as the very next
// operand.
//
// The previous pattern asked only whether the words `git` and `commit` BOTH appeared anywhere in
// the text, in either order, at any distance. Every caller of this function sits in a branch that
// has ALREADY failed to parse the statement and fails closed, so that loose match denied ordinary
// read-only work whose text merely mentioned both words:
//   grep -rln "pre-commit-config"         — a filename; `-commit` is not a separate operand
//   grep -iE "git|commit|authority"       — an alternation; `|commit` is not a separate operand
//   a heredoc body citing `git log -S` and the word commit — `log` intervenes, so not adjacent
// Adjacency rejects all three and still matches what the gate exists for: `git commit`,
// `git -c user.name=x commit`, `git -C /repo commit` and `sh -c "git commit -m x"`.
const GIT_COMMIT_ADJACENT_RE = /(?:^|[\s'"(;|&])git(?:\.exe)?(?:\s+-{1,2}[A-Za-z][\w-]*(?:=\S+)?(?:\s+(?!-)\S+)?)*\s+commit\b(?!-)/i;

function isPotentialCommit(command, statements = []) {
    if (GIT_COMMIT_ADJACENT_RE.test(command)) return true;
    return statements.some(statement => {
        const text = tokenValues(statement.argv || statement.tokens)
            .filter(Boolean)
            .join(' ');
        return GIT_COMMIT_ADJACENT_RE.test(text);
    });
}

function unsupportedGlobalContext(statement) {
    for (const assignment of statement.assignments || []) {
        if (isContextGitVariable(assignment.name)) {
            return `Git context assignment ${assignment.name} is unsupported`;
        }
    }
    const argv = tokenValues(statement.argv);
    if (
        (argv[0] || '')
            .split(/[\\/]/)
            .pop()
            ?.replace(/\.exe$/i, '')
            .toLowerCase() !== 'git'
    ) {
        return 'The Git wrapper did not resolve to a direct supported statement';
    }
    let i = 1;
    while (i < argv.length) {
        const value = argv[i];
        if (value === '-C') {
            if (!argv[i + 1]) return 'Git -C is missing its directory';
            i += 2;
            continue;
        }
        if (value?.startsWith('-C') && value.length > 2) {
            i++;
            continue;
        }
        if (value?.startsWith('-')) return `Git global option ${value} is unsupported for receipt matching`;
        break;
    }
    return null;
}

function parseCommitDescriptor(classification) {
    const resolved = classification.resolved;
    const statement = classification.statement || {};
    const unsupported = unsupportedGlobalContext(statement);
    if (unsupported) return { error: unsupported };
    const argv = tokenValues(resolved?.operationArgv);
    if (argv.length < 2 || argv.some(value => typeof value !== 'string')) return { error: 'Commit argv is unresolved' };
    const args = argv.slice(2);
    let mode = 'staged';
    let sawAll = false;
    let sawAmend = false;
    let literalPaths = [];
    let afterTerminator = false;
    // The message, for the work-claim exemption only (claimCommitExempt): literal -m values and -F files.
    const message = { inline: [], files: [], shaped: false };
    const noteMessage = (flag, value) => {
        if (flag === '-m' || flag === '--message') message.inline.push(value);
        else if (flag === '-F' || flag === '--file') message.files.push(value);
        else if (MESSAGE_SHAPING_FLAGS.has(flag)) message.shaped = true;
    };
    for (let i = 0; i < args.length; i++) {
        const arg = args[i];
        if (afterTerminator) {
            literalPaths.push(arg);
            continue;
        }
        if (arg === '--') {
            afterTerminator = true;
            continue;
        }
        if (!arg.startsWith('-')) return { error: `Commit positional argument ${arg} is unsupported; use -- before exact file paths` };
        const flag = arg.includes('=') ? arg.slice(0, arg.indexOf('=')) : arg;
        if (NO_COMMIT_FLAGS.has(flag)) return { noCommit: true };
        // Amend is a commit whose candidate sits over HEAD's parent. Recorded by THIS loop, which knows
        // which tokens are option values (`-am --amend` is a plain commit with message "--amend").
        if (AMEND_ABBREVIATIONS.has(flag)) {
            if (arg !== flag) return { error: `Commit option ${flag} takes no value` };
            sawAmend = true;
            continue;
        }
        if (arg.startsWith('-') && !arg.startsWith('--') && arg.length > 2) {
            const cluster = arg.slice(1);
            for (let position = 0; position < cluster.length; position++) {
                const shortFlag = `-${cluster[position]}`;
                if (shortFlag === '-a') {
                    sawAll = true;
                    continue;
                }
                if (UNSUPPORTED_COMMIT_FLAGS.has(shortFlag)) return { error: `Commit mode ${shortFlag} is unsupported` };
                if (COMMIT_VALUE_FLAGS.has(shortFlag)) {
                    if (position === cluster.length - 1) {
                        if (i + 1 >= args.length || args[i + 1] === '--') return { error: `Commit option ${shortFlag} requires a value` };
                        i++;
                        noteMessage(shortFlag, args[i]);
                    } else noteMessage(shortFlag, cluster.slice(position + 1));
                    break;
                }
                if (shortFlag === '-S') break;
                if (SAFE_SHORT_FLAGS.has(shortFlag)) continue;
                return { error: `Unrecognized commit option ${shortFlag} is unsupported for receipt matching` };
            }
            continue;
        }
        if (UNSUPPORTED_COMMIT_FLAGS.has(flag)) return { error: `Commit mode ${flag} is unsupported` };
        if (flag === '-a' || flag === '--all') {
            sawAll = true;
            continue;
        }
        if (COMMIT_VALUE_FLAGS.has(flag)) {
            if (!arg.includes('=')) {
                if (arg.length > 2 && arg.startsWith('-') && !arg.startsWith('--')) {
                    // Compact short forms such as -mmessage and -Fmessage consume their suffix.
                    if (flag === '-C' || flag === '-c') message.shaped = true;
                    if (flag === '-m' || flag === '-F' || flag === '-C' || flag === '-c') continue;
                    return { error: `Compact commit option ${arg} is unsupported` };
                }
                if (i + 1 >= args.length || args[i + 1] === '--') return { error: `Commit option ${flag} requires a value` };
                i++;
                noteMessage(flag, args[i]);
            } else noteMessage(flag, arg.slice(arg.indexOf('=') + 1));
            continue;
        }
        if (!SAFE_COMMIT_FLAGS.has(flag)) return { error: `Unrecognized commit option ${flag} is unsupported for receipt matching` };
    }
    if (sawAll && literalPaths.length) return { error: 'Combining -a/--all with explicit paths is unsupported' };
    if (literalPaths.length) mode = 'literal-paths';
    else if (sawAll) mode = 'all';
    const descriptor = {
        repository: canonical(resolved.repository),
        cwd: canonical(resolved.cwd),
        mode,
        literalPaths,
        // `git commit --amend` and `git reset --soft HEAD~1` then `git commit` (two commands) produce the same commit,
        // so both are gated the same way: by a receipt over the candidate against HEAD's parent.
        ...(sawAmend ? { amend: true } : {})
    };
    if (!descriptor.repository || !descriptor.cwd) return { error: 'Repository or effective cwd could not be canonicalized' };
    return { descriptor, message };
}

function isLiteralCatHeredoc(inspected) {
    if (inspected.statements.length !== 1 || !inspected.diagnostics.length || inspected.diagnostics.some(item => item.code !== 'UNSUPPORTED_HEREDOC'))
        return false;
    const statement = inspected.statements[0];
    if (statement.command?.value !== 'cat' || statement.assignments.length || statement.separator?.value !== '\n') return false;
    const heredocs = statement.redirects.filter(item => ['<<', '<<-'].includes(item.operator.value));
    return (
        heredocs.length > 0 &&
        statement.redirects.every(
            item =>
                item.target?.static &&
                (['<<', '<<-'].includes(item.operator.value)
                    ? item.target.parts.some(part => part.quote !== 'unquoted' && !(part.quote === 'escape' && part.raw === '\\\n'))
                    : item.operator.static)
        )
    );
}

const UNREADABLE_COMMIT_REASON = 'Git commit command contains unsupported or ambiguous shell syntax';

/** Why a readable commit is refused when another statement of its command cannot be read. */
const LATER_UNREADABLE_REASON =
    'A statement after the commit uses shell syntax this gate cannot read, so it cannot tell what that statement runs; run git commit as its own command, then the rest of the command';

/** A statement the tokenizer could not read: it may run more than its words show. */
function isUnreadableStatement(statement) {
    return Boolean(statement.status && statement.status !== 'KNOWN');
}

/**
 * The statements a command runs, each with its classification (or the error classifying it threw),
 * each literal shell payload a wrapper carries (`timeout 10 sh -c '…'`) read in place of the
 * wrapper, so a commit inside it is a commit and a statement before that commit is a statement
 * before it. A wrapper's own prefix assignments reach everything it runs: each payload entry carries
 * them in `inherited`, as prefixes of its own. A wrapper the tokenizer could not read (`eval`, whose
 * other arguments run too, or an expansion in its own words) stays before the payload, keeping its
 * status, because it can run more than the payload read here. Each statement is classified once, at
 * the depth it was found, so the classifier's nesting limit alone decides how deep a payload is read:
 * a wrapper past it is classified unknown and kept whole, and the caller refuses it.
 */
function commandStatements(statements, cwd, depth = 0, inherited = []) {
    const entries = [];
    for (const statement of statements) {
        let classification;
        try {
            classification = classifyStatement(statement, cwd, depth);
        } catch (error) {
            entries.push({ statement, error, inherited });
            continue;
        }
        if (!classification.payload) {
            entries.push({ statement, classification, inherited });
            continue;
        }
        if (isUnreadableStatement(statement)) {
            entries.push({ statement: { ...statement, command: null, argv: [], tokens: [], redirects: [] }, classification: { kind: 'none' }, inherited });
        }
        entries.push(...commandStatements(classification.payload, cwd, depth + 1, [...inherited, ...(statement.assignments || [])]));
    }
    return entries;
}

/**
 * A statement's name in a refusal: its command word (git and gh with their subcommand), or the
 * variable an assignment-only statement sets. Never a value.
 */
function statementLabel(statement) {
    const argv = tokenValues(statement.argv).filter(value => typeof value === 'string');
    if (argv.length) {
        const tool = baseName(argv[0]);
        const sub = tool === 'git' ? gitSubcommand(argv) : tool === 'gh' ? argv[1] : null;
        return sub ? `${argv[0]} ${sub}` : argv[0];
    }
    const assignment = (statement.assignments || [])[0];
    return assignment?.name ? `${assignment.name}=…` : null;
}

/**
 * Why a commit that does not start its command is refused. The gate captures the candidate before the
 * command runs, so any statement before the commit (`git add`, a redirection, a script, an export)
 * can change what the commit records after the candidate was matched to its review. Reading each
 * statement for what it changes never closes that: one rule does. A directory change keeps its
 * `git -C` advice; an unreadable statement keeps the unreadable reason.
 */
function earlierStatementReason(entry) {
    const { statement } = entry;
    if (entry.error || isUnreadableStatement(statement)) return UNREADABLE_COMMIT_REASON;
    const label = statementLabel(statement);
    if (['cd', 'pushd', 'popd', 'chdir'].includes(baseName(label?.split(' ')[0]))) {
        return 'A working-directory change precedes the commit; use git -C with a literal directory';
    }
    return `${label ? `\`${label}\`` : 'A statement'} runs before the commit in this command, so the commit may record more than its review covered; run it first, then run git commit as its own command`;
}

/**
 * The commit statements of a command, one descriptor each. A gated commit runs as its own command:
 * it must be the command's first statement, because the gate measures its candidate before any
 * statement runs, so a command holds at most one. A wrapper's literal payload is held to the same rule.
 * A refusal caused only by that shape (`split`) asks for the commit as its own command: a statement
 * before a readable commit, or a statement the gate cannot read beside it. An unreadable commit
 * itself is not a matter of shape and keeps its own reason.
 */
function resolveCommitDescriptors(command, cwd) {
    const inspected = inspectCommand(command);
    // Quoting makes heredoc input literal only for a data consumer. Never apply this
    // exception to interpreters, pipelines, expansions or a following statement:
    // a quoted shell heredoc can still execute its body, unlike this single cat.
    if (isLiteralCatHeredoc(inspected)) return { known: true, descriptors: [] };
    if (inspected.status !== 'KNOWN' && inspected.statements.length === 0) {
        return { known: false, reason: 'command could not be inspected' };
    }
    const descriptors = [];
    const messages = [];
    const entries = commandStatements(inspected.statements, cwd);
    // The first commit the gate can read. Another statement it cannot read is then a matter of the
    // command's shape: before that commit it is an earlier statement, after it one the gate cannot follow.
    const commitAt = entries.findIndex(entry => !entry.error && entry.classification?.operation === 'commit' && !isUnreadableStatement(entry.statement));
    const shapeRefusal = index => ({
        known: false,
        reason: index < commitAt ? earlierStatementReason(entries[0]) : LATER_UNREADABLE_REASON,
        split: true
    });
    for (let index = 0; index < entries.length; index++) {
        const { statement, classification, error, inherited } = entries[index];
        if (error) {
            reportHookInternalError('review-commit-gate', 'statement classification failed', error);
            if (isPotentialCommit(command, [statement])) return { known: false, reason: 'Git commit statement classification failed' };
            continue;
        }
        if (classification.operation !== 'commit') {
            if (classification.kind === 'unknown' && isPotentialCommit(command, [statement])) {
                if (commitAt >= 0 && commitAt !== index) return shapeRefusal(index);
                return { known: false, reason: classification.reason || 'unresolved Git commit wrapper' };
            }
            continue;
        }
        // A form that records nothing (--dry-run, --help) has no candidate a statement could change.
        if (index > 0 && !parseCommitDescriptor(classification).noCommit) return { known: false, reason: earlierStatementReason(entries[0]), split: true };
        const prefix = inherited.find(assignment => isContextGitVariable(assignment.name));
        if (prefix) return { known: false, reason: `Git context assignment ${prefix.name} is unsupported` };
        if (!classification.resolved?.known || !classification.resolved.repository || !classification.resolved.cwd) {
            return { known: false, reason: classification.reason || classification.resolved?.reason || 'commit repository context is unresolved' };
        }
        const parsed = parseCommitDescriptor(classification);
        if (parsed.noCommit) continue;
        if (parsed.error) return { known: false, reason: parsed.error };
        descriptors.push(parsed.descriptor);
        messages.push(parsed.message);
    }
    if (inspected.status !== 'KNOWN' && isPotentialCommit(command, inspected.statements)) {
        const unreadableAt = entries.findIndex((entry, index) => index !== commitAt && isUnreadableStatement(entry.statement));
        if (commitAt >= 0 && unreadableAt >= 0) return shapeRefusal(unreadableAt);
        return { known: false, reason: UNREADABLE_COMMIT_REASON };
    }
    return { known: true, descriptors, messages };
}

/**
 * A work claim's commit needs no review receipt (`workTracking`, team setting `mode: remind`): it is not an amend,
 * its message starts with the claim prefix, and every path it commits matches `trackerPaths`. Anything unreadable,
 * a message from standard input or a heredoc, a mixed commit, or a team that has not switched work tracking on
 * keeps the normal gate.
 */
function claimCommitExempt(descriptor, message) {
    try {
        if (!message || message.shaped || descriptor.amend) return false;
        const workClaim = require('./lib/work-claim.cjs');
        const { team, settings } = workClaim.resolveWorkTracking({ rootDir: descriptor.repository });
        if (team.mode !== 'remind') return false;
        let text = message.inline.join('\n\n');
        if (!message.inline.length) {
            if (message.files.length !== 1 || message.files[0] === '-') return false;
            const file = require('node:path').resolve(descriptor.cwd, message.files[0]);
            const stat = require('node:fs').statSync(file);
            if (!stat.isFile() || stat.size > 8192) return false;
            text = require('node:fs').readFileSync(file, 'utf8');
        }
        if (!text.startsWith(settings.claimCommitPrefix)) return false;
        const path = require('node:path');
        const git = args =>
            require('node:child_process').execFileSync('git', args, {
                cwd: descriptor.repository,
                encoding: 'utf8',
                stdio: ['ignore', 'pipe', 'ignore'],
                windowsHide: true
            });
        // Every entry the commit would carry, with its file modes. No rename detection and no hidden submodules: a
        // rename into a tracker path is a deletion elsewhere, and a gitlink or symlink is not tracker text.
        const RAW = ['--raw', '-z', '--no-renames', '--ignore-submodules=none', '--no-ext-diff'];
        const entries = output => {
            const parts = output.split('\0');
            const list = [];
            for (let i = 0; i + 1 < parts.length; i += 2) {
                const [srcMode, dstMode] = parts[i].replace(/^:/, '').split(' ');
                list.push({ srcMode, dstMode, path: parts[i + 1] });
            }
            return list;
        };
        let changes;
        if (descriptor.mode === 'staged') changes = entries(git(['diff', '--cached', ...RAW]));
        else if (descriptor.mode === 'all') changes = [...entries(git(['diff', '--cached', ...RAW])), ...entries(git(['diff', ...RAW]))];
        else if (descriptor.mode === 'literal-paths') {
            const literal = descriptor.literalPaths.map(item => path.relative(descriptor.repository, path.resolve(descriptor.cwd, item)).replace(/\\/g, '/'));
            changes = entries(git(['diff', 'HEAD', ...RAW, '--', ...literal]));
            if (literal.some(file => !changes.some(change => change.path === file))) return false;
        } else return false;
        const isTracker = workClaim.pathMatcher(settings.trackerPaths);
        const regular = mode => mode === '000000' || mode === '100644' || mode === '100755';
        return (
            changes.length > 0 &&
            changes.every(change => isTracker(change.path) && regular(change.srcMode) && regular(change.dstMode) && change.dstMode !== '000000')
        );
    } catch (_) {
        return false;
    }
}

/**
 * The refusal for a commit whose command has the wrong shape: a statement before it, or one beside it
 * that the gate cannot read. Neither the candidate nor its receipt is at fault, so this message neither
 * says a review is missing nor offers a skip: it asks for the commit as its own command, which the gate
 * then matches to its review as usual.
 */
function ownCommandMessage(repository, reason) {
    return [
        '[BLOCKED] Commit refused — run git commit as its own command.',
        '',
        `Repository: ${repository}`,
        `Reason: ${reason}`,
        '',
        "The gate measures the commit candidate before the command runs and must read every statement of the command: a statement before the commit could change what it records after the gate matched it to a review, and a statement the gate cannot read could run anything. This is not a missing review and needs no skip: follow the reason above, then run git commit as its own command (statements the gate can read may follow it). A review receipt for the commit's candidate still applies while that candidate is unchanged."
    ].join('\n');
}

function blockMessage(repository, snapshot, descriptor, reason) {
    if (snapshot?.status === 'ERROR') {
        return [
            '[BLOCKED] Commit refused — the exact candidate could not be computed safely.',
            `Repository: ${repository}`,
            `Candidate status: ERROR (${snapshot.errorCode || 'CANDIDATE_COMPUTATION_FAILED'})`,
            `Reason: ${reason || snapshot.errorMessage || 'Candidate capture failed.'}`,
            snapshot.errorCode === 'UNSUPPORTED_GIT_ENVIRONMENT'
                ? 'Fix: use a supported host Git configuration. Resolve unsupported context overrides at their owner; keep credential values private. Review proof cannot repair an environment error.'
                : 'Fix: resolve the candidate capture error, then capture and review the exact intended candidate.',
            'No review or verification requirement was bypassed.'
        ].join('\n');
    }
    const fingerprint = snapshot?.fingerprint;
    const short = typeof fingerprint === 'string' ? `${fingerprint.slice(0, 12)}…` : 'unavailable';
    const shellQuote = value => `'${String(value).replace(/'/g, "'\\''")}'`;
    const skipRecovery = descriptor
        ? [
              "  4. Skip — only in risk-based mode for a Low-risk candidate (docs, comments, formatting, copy or a really small edit) or on the user's explicit request; mint a descriptor-bound skip that records the reason:",
              '',
              `  node .claude/hooks/lib/review-receipt.cjs snapshot --target=commit-descriptor --descriptor-json=${shellQuote(JSON.stringify(descriptor))}`,
              '  node .claude/hooks/lib/review-receipt.cjs issue --kind=skip --scope=full-changeset --snapshot-json=\'<exact snapshot JSON returned above>\' --reason="auto: low risk — <signal>"',
              '',
              'Use --reason="user approved skip" when the user asked for the skip. Never skip a Medium or High candidate, or a failed review. Lightweight mode never selects an automatic skip.',
              'Use this exact descriptor for the snapshot and commit. The `skip` shorthand captures only the worktree and may not match this commit candidate.'
          ]
        : [
              'Skip is unavailable because this Git context has no supported exact commit descriptor. Use the `commit` skill to prepare a supported candidate, then gate that exact candidate by its risk tier.'
          ];
    return [
        '[BLOCKED] Commit refused — the exact commit candidate has no matching review fix-loop receipt.',
        '',
        `Repository: ${repository}`,
        `Candidate fingerprint: ${short}`,
        ...(descriptor ? [`Commit mode: ${descriptor.mode}`, `Effective cwd: ${descriptor.cwd}`] : []),
        // An amend candidate sits over HEAD's parent, so a staged/worktree receipt can never match it.
        ...(descriptor?.amend
            ? [
                  "Amend: candidate measured against HEAD's parent. The review fix-loop must snapshot this exact descriptor:",
                  `  --target=commit-descriptor --descriptor-json=${shellQuote(JSON.stringify(descriptor))}`
              ]
            : []),
        ...(snapshot?.errorCode ? [`Candidate status: ERROR (${snapshot.errorCode})`] : []),
        ...(reason ? [`Reason: ${reason}`] : []),
        '',
        'A commit MUST be preceded by the configured review over this exact full candidate. Default commit.reviewMode is lightweight.',
        'Do not ask the user: classify the actual candidate risk',
        '(risk tier; higher on a tie) and resolve commit.reviewMode with .claude/scripts/lib/commit-review-policy.cjs. A fix-loop issues the receipt; then retry the commit:',
        '',
        '  1. /commit-review --fix-loop   # default lightweight: every commit tier',
        '  2. /why-review --fix-loop      # risk-based commit mode: medium risk',
        '  3. /changes-review --fix-loop  # risk-based commit mode: high risk; explicit review requests also apply',
        'For a pull request, follow its whole-branch workflow-review-changes --fix-loop policy.',
        '',
        'Each fix-loop runs at most 10 review rounds. MEDIUM+ findings still open at the cap: stop and report, no commit, no skip.',
        '',
        'Use the supported default staged, -a/--all, or exact literal -- <files> mode. Unsupported',
        'Git contexts and candidate errors fail closed. Restore the normal repository/default index,',
        'stage the intended content, and review that exact full candidate before retrying.',
        '',
        ...skipRecovery,
        '',
        'Then retry the commit. Committing through the `commit` skill is the supported path.'
    ].join('\n');
}

// ---- Pull-request gate (reviewGate.mode: enforce) ------------------------------------------------

const PR_GATED_SUBCOMMANDS = new Set(['create', 'ready']);
// `gh pr create|ready` in COMMAND position only: after a separator, a newline or a subshell opener,
// optionally behind a wrapper. Matched on the command with quoted text and heredoc bodies blanked,
// so a quoted mention in a search, a message or a document is not a pull request (the commit gate's
// adjacency rule holds the same line). An interpreter's -c string runs, so it is matched raw.
const GH_PR_POSITION = '(?:(?:env|command|exec|nohup|time|timeout)\\s+(?:(?:-\\S+|\\w+=\\S*|\\d+\\S*)\\s+)*)?gh(?:\\.exe)?\\s+pr\\s+(?:create|ready)\\b';
const GH_PR_TEXT_RE = new RegExp(`(?:^|[;&|(\\n\`]|\\$\\()\\s*${GH_PR_POSITION}`, 'i');
// A shell's -c string (sh, bash, zsh, ksh, dash; clustered flags such as -lc included) runs its text.
const GH_PR_INTERPRETER_RE = new RegExp(
    `(?:^|[\\s;&|(])(?:\\S*[\\\\/])?(?:ba|z|k|da)?sh(?:\\.exe)?(?:\\s+-[A-Za-z]+)*\\s+-[A-Za-z]*c[A-Za-z]*\\s+['"](?:[^'"]*?[;&|(\\n])?\\s*${GH_PR_POSITION}`,
    'i'
);
const LITERAL_CD_RE = /(?:^|[;&|(\s'"])(?:cd|pushd)\s+(['"]?)([^\s'";&|)]+)\1/g;
const COMMAND_WRAPPERS = new Set(['env', 'command', 'exec', 'nohup', 'time', 'timeout']);
// Wrapper options that take a separate value: env -u NAME, env -C DIR, timeout -s SIGNAL, timeout -k DURATION.
const WRAPPER_VALUE_OPTIONS = {
    env: new Set(['-u', '--unset', '-C', '--chdir', '-S', '--split-string']),
    timeout: new Set(['-s', '--signal', '-k', '--kill-after'])
};

/**
 * The command with literal text blanked, keeping what the shell would run: quoted spans and quoted
 * heredoc bodies become spaces, while a `$(…)` or backtick substitution inside double quotes or an
 * unquoted heredoc body stays live text. Quote state carries across lines; separators and newlines
 * are kept, so command positions still read.
 */
function blankQuotedText(command) {
    const state = { quote: null, live: [] };
    const heredocs = []; // pending bodies: { delimiter, live }
    let out = '';
    for (const line of command.split('\n')) {
        // A heredoc body starts after the line that opened it ends outside a quote (inside $(…) too).
        if (heredocs.length && state.quote === null) {
            const current = heredocs[0];
            if (line.replace(/^\t+/, '') === current.delimiter) {
                heredocs.shift();
                out += `${' '.repeat(line.length)}\n`;
                continue;
            }
            // An unquoted heredoc expands substitutions in its body, like a double-quoted string.
            out += `${current.live ? blankLine(line, { quote: '"', live: [] }, []) : ' '.repeat(line.length)}\n`;
            continue;
        }
        out += `${blankLine(line, state, heredocs)}\n`;
    }
    return out;
}

/** One line of `blankQuotedText`; `state` (quote, open substitutions) carries to the next line. */
function blankLine(line, state, heredocs) {
    let out = '';
    for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (state.quote === "'") {
            if (ch === "'") state.quote = null;
            out += ' ';
            continue;
        }
        if (state.quote === '"') {
            if (ch === '\\') {
                out += '  ';
                i++;
                continue;
            }
            if (ch === '$' && line[i + 1] === '(') {
                state.live.push({ depth: 1 });
                state.quote = null;
                out += '$(';
                i++;
                continue;
            }
            if (ch === '`') {
                state.live.push({ tick: true });
                state.quote = null;
                out += '`';
                continue;
            }
            if (ch === '"') state.quote = null;
            out += ' ';
            continue;
        }
        const frame = state.live[state.live.length - 1];
        if (frame?.tick && ch === '`') {
            state.live.pop();
            state.quote = '"';
            out += '`';
            continue;
        }
        if (frame?.depth) {
            if (ch === '(') frame.depth++;
            if (ch === ')' && --frame.depth === 0) {
                state.live.pop();
                state.quote = '"';
                out += ')';
                continue;
            }
        }
        if (ch === '\\') {
            out += '  ';
            i++;
            continue;
        }
        if (ch === "'" || ch === '"') {
            state.quote = ch;
            out += ' ';
            continue;
        }
        const heredoc = /^<<-?\s*(['"]?)([A-Za-z_]\w*)\1/.exec(line.slice(i));
        if (heredoc) {
            heredocs.push({ delimiter: heredoc[2], live: heredoc[1] === '' });
            out += ' '.repeat(heredoc[0].length);
            i += heredoc[0].length - 1;
            continue;
        }
        out += ch;
    }
    return out;
}
const PR_VALUE_FLAGS = new Set([
    '--title',
    '-t',
    '--body',
    '-b',
    '--body-file',
    '-F',
    '--assignee',
    '-a',
    '--label',
    '-l',
    '--milestone',
    '-m',
    '--project',
    '-p',
    '--reviewer',
    '-r',
    '--template',
    '-T',
    '--recover'
]);

function optionValue(args, index, name) {
    const arg = args[index];
    if (arg.startsWith(`${name}=`)) return { value: arg.slice(name.length + 1), next: index };
    if (arg === name) return { value: args[index + 1], next: index + 1 };
    // A short option with its value attached: -Bdevelop.
    if (name.length === 2 && arg.startsWith(name) && arg.length > 2) return { value: arg.slice(2), next: index };
    return null;
}

/** What one `gh pr create|ready` statement asks for, or why it cannot be checked. */
function parsePrStatement(argv) {
    const sub = argv[2];
    const args = argv.slice(3);
    const parsed = { sub, base: null, head: null, positional: [] };
    for (let i = 0; i < args.length; i++) {
        const arg = args[i];
        if (typeof arg !== 'string') return { error: 'A dynamic gh pr argument cannot be checked; write it literally' };
        if (arg === '-R' || arg.startsWith('-R') || arg === '--repo' || arg.startsWith('--repo=')) {
            return { error: "gh pr with --repo targets a repository this checkout cannot prove; run it from that repository's checkout" };
        }
        if (sub === 'ready' && arg === '--undo') return { allow: true }; // back to draft: nothing is published
        // A draft asks for no merge; `gh pr ready` is gated when it does.
        if (sub === 'create' && (arg === '--draft' || arg === '-d')) return { allow: true };
        let consumed = false;
        for (const [name, key] of [
            ['--base', 'base'],
            ['-B', 'base'],
            ['--head', 'head'],
            ['-H', 'head']
        ]) {
            const found = optionValue(args, i, name);
            if (!found) continue;
            if (typeof found.value !== 'string' || !found.value) return { error: `gh pr ${name} needs a literal value` };
            parsed[key] = found.value;
            i = found.next;
            consumed = true;
            break;
        }
        if (consumed) continue;
        const flag = arg.includes('=') ? arg.slice(0, arg.indexOf('=')) : arg;
        if (PR_VALUE_FLAGS.has(flag)) {
            if (!arg.includes('=')) i++;
            continue;
        }
        if (arg.startsWith('-')) continue; // boolean flags: --draft, --fill, --web, --dry-run …
        parsed.positional.push(arg);
    }
    return parsed;
}

/** The Git subcommand after global options; -C, -c and --exec-path style options take a value. */
function gitSubcommand(argv) {
    for (let i = 1; i < argv.length; i++) {
        const value = argv[i];
        if (typeof value !== 'string') return null;
        if (value === '-C' || value === '-c' || value === '--git-dir' || value === '--work-tree' || value === '--namespace') {
            i++;
            continue;
        }
        if (value.startsWith('-')) continue;
        return value;
    }
    return null;
}

const baseName = value =>
    String(value || '')
        .split(/[\\/]/)
        .pop()
        .replace(/\.exe$/i, '')
        .toLowerCase();

/** Drop env/command/exec/nohup/time wrappers; collect the variables an env wrapper sets. */
function unwrapCommand(argv, assignments) {
    const names = assignments.map(item => item?.name).filter(Boolean);
    let rest = argv;
    while (rest.length && COMMAND_WRAPPERS.has(baseName(rest[0]))) {
        const wrapper = baseName(rest[0]);
        rest = rest.slice(1);
        while (rest.length && typeof rest[0] === 'string' && (rest[0].startsWith('-') || (wrapper === 'env' && /^\w+=/.test(rest[0])))) {
            if (wrapper === 'env' && /^\w+=/.test(rest[0])) names.push(rest[0].slice(0, rest[0].indexOf('=')));
            rest = rest.slice(WRAPPER_VALUE_OPTIONS[wrapper]?.has(rest[0]) ? 2 : 1);
        }
        if (wrapper === 'timeout' && rest.length) rest = rest.slice(1); // the duration operand
    }
    return { argv: rest, names };
}

const GH_REPO_PREFIX_REASON = 'GH_REPO points gh at a repository this checkout cannot prove; run gh pr without it';

/**
 * Why a gated `gh pr` after another statement is refused: the statement can move the branch, set or
 * export GH_REPO, or run anything else before gh reads them, after this gate has checked the head.
 */
function earlierPrStatementReason(statement) {
    if (isUnreadableStatement(statement)) {
        return 'a statement earlier in this command uses shell syntax this gate cannot read; run gh pr as its own command';
    }
    const label = statementLabel(statement);
    return `${label ? `\`${label}\`` : 'A statement'} runs before gh pr in this command and can change the branch or the repository it targets; run it first, then run gh pr as its own command (only cd or pushd to a literal directory may precede it)`;
}

/**
 * Every gated `gh pr` statement with the directory it runs in. A literal `cd`/`pushd` before it is
 * followed; an unresolvable one leaves `dir` null. `earlier` is the refusal reason for the first
 * other statement before it in the same command, which refuses it where the repository enforces.
 */
function prStatements(command, cwd) {
    const inspected = inspectCommand(command);
    const found = [];
    let dir = cwd;
    let earlier = null;
    for (const statement of inspected.statements) {
        const { argv, names } = unwrapCommand(tokenValues(statement.argv), statement.assignments || []);
        const name = baseName(argv[0]);
        if (name === 'cd' || name === 'pushd') {
            // Follow only a literal directory that exists; an expansion, ~ or a missing path is unknown.
            const token = (statement.argv || [])[1];
            const target = typeof token === 'object' && token?.static === false ? null : argv[1];
            const next = typeof target === 'string' && target && !target.startsWith('~') && dir ? require('node:path').resolve(dir, target) : null;
            dir = next && require('node:fs').existsSync(next) ? next : null;
            continue;
        }
        if (name === 'popd') {
            dir = null;
            continue;
        }
        if (name === 'gh' && argv[1] === 'pr' && PR_GATED_SUBCOMMANDS.has(argv[2])) {
            found.push({ argv, dir, earlier, ghRepo: names.includes('GH_REPO') ? GH_REPO_PREFIX_REASON : null });
        }
        earlier = earlier || earlierPrStatementReason(statement);
    }
    const unclear = inspected.status !== 'KNOWN' && found.length === 0 && (GH_PR_TEXT_RE.test(blankQuotedText(command)) || GH_PR_INTERPRETER_RE.test(command));
    // Literal cd targets anywhere in an unreadable command, subshells and -c strings included.
    const cdTargets = unclear ? [...command.matchAll(LITERAL_CD_RE)].map(match => match[2]) : [];
    return { found, unclear, cdTargets };
}

function prBlockMessage(repository, base, reason) {
    if (reason?.includes('UNSUPPORTED_GIT_ENVIRONMENT')) {
        return [
            '[BLOCKED] Pull request refused — the Git environment cannot be validated.',
            `Repository: ${repository}`,
            `Reason: ${reason}`,
            'Fix the unsupported host Git context before reviewing the branch. Keep credential values private; do not bypass review.'
        ].join('\n');
    }
    const shellQuote = value => `'${String(value).replace(/'/g, "'\\''")}'`;
    return [
        '[BLOCKED] Pull request refused — reviewGate.mode is enforce and the branch has no whole-branch review receipt.',
        '',
        `Repository: ${repository}`,
        ...(base ? [`Base: ${base}`] : []),
        ...(reason ? [`Reason: ${reason}`] : []),
        '',
        'Open pull requests through the `pull-request` skill. It runs /workflow-review-changes --fix-loop at every risk tier.',
        'Review the staged branch candidate, then commit exactly what was reviewed:',
        '',
        `  /workflow-review-changes --fix-loop --target=branch --base=${base ? shellQuote(base) : '<base-branch>'} --staged`,
        '',
        'Only an explicit user request to skip review permits a skip over the committed head:',
        `  node .claude/hooks/lib/review-receipt.cjs snapshot --target=branch --base=${base ? shellQuote(base) : '<base-branch>'} --committed`,
        '  node .claude/hooks/lib/review-receipt.cjs issue --kind=skip --scope=full-changeset --snapshot-json=\'<snapshot JSON>\' --reason="user-requested: <reason>"',
        '',
        'A review receipt counts only when a review skill run was attested before its snapshot; it cannot be minted by hand.'
    ].join('\n');
}

/**
 * The refusal for a gated `gh pr` behind another statement. The branch and its receipt are not at fault,
 * so this message neither says a review is missing nor offers a skip: it asks for gh pr as its own command.
 */
function prOwnCommandMessage(repository, reason) {
    return [
        '[BLOCKED] Pull request refused — run gh pr as its own command.',
        '',
        `Repository: ${repository}`,
        `Reason: ${reason}`,
        '',
        'The gate checks the branch head and its whole-branch review receipt before the command runs, so a statement before gh pr could move the branch or retarget gh after that check. This is not a missing review and needs no skip: run the earlier statement first, then gh pr create or gh pr ready as its own command (a literal cd or pushd may precede it).'
    ].join('\n');
}

function prBaseName(repository, explicit) {
    if (explicit) return explicit;
    try {
        const routing = require('../scripts/lib/workflow-routing-config.cjs');
        const config = JSON.parse(routing.decodeConfigText(require('node:fs').readFileSync(routing.resolveProjectConfigPath(repository))));
        const target = config?.pullRequest?.targetBranch;
        if (typeof target === 'string' && target.trim()) return target.trim();
    } catch (_) {
        /* no project config: the documented default below */
    }
    return 'main';
}

function evaluatePullRequest(command, cwd, dependencies) {
    const { found, unclear, cdTargets } = prStatements(command, cwd);
    if (!found.length && !unclear) return undefined;
    const locate = dependencies.findRepository || findRepository;
    const modeOf = dependencies.reviewGateMode || reviewGateMode;
    const block = (repository, base, reason) => ({ code: 2, stderr: `${prBlockMessage(repository, base, reason)}\n`, decision: 'block' });
    const ownCommand = (repository, reason) => ({ code: 2, stderr: `${prOwnCommandMessage(repository, reason)}\n`, decision: 'block' });
    // The session's own repository, when it enforces (looked up once, only when needed).
    let sessionEnforcing;
    const enforcingSession = () => {
        if (sessionEnforcing === undefined) {
            const repository = locate(cwd);
            sessionEnforcing = repository && modeOf(repository) === 'enforce' ? repository : null;
        }
        return sessionEnforcing;
    };
    if (unclear) {
        // Every repository the command could reach: the session's, and any literal cd target in it.
        const nodePath = require('node:path');
        const nodeFs = require('node:fs');
        for (const target of cdTargets) {
            const candidate = nodePath.resolve(cwd, target);
            const repository = nodeFs.existsSync(candidate) ? locate(candidate) : null;
            if (repository && modeOf(repository) === 'enforce') {
                return block(
                    repository,
                    null,
                    "the gh pr command uses shell syntax this gate cannot read; run it as one literal statement from the repository's directory"
                );
            }
        }
        // No repository, no project config: no team policy applies, and gh itself needs a repository.
        const repository = enforcingSession();
        if (!repository) return undefined;
        return block(repository, null, 'the gh pr command uses shell syntax this gate cannot read; write it as one literal statement');
    }
    for (const { argv, dir, earlier, ghRepo } of found) {
        const parsed = parsePrStatement(argv);
        if (parsed.allow) continue; // a draft, or back to draft: no merge is asked for
        if (dir === null) {
            // A directory change this gate cannot follow: refuse only where the session's repository enforces.
            const fallback = enforcingSession();
            if (!fallback) continue;
            return block(
                fallback,
                null,
                "a directory change this gate cannot follow precedes gh pr; run it from the repository's directory as its own command"
            );
        }
        const repository = locate(dir);
        if (!repository) {
            // gh outside a repository acts only through --repo or GH_REPO, which an earlier statement may
            // export; refuse that where the session enforces.
            const reason = parsed.error || ghRepo || earlier;
            const fallback = reason ? enforcingSession() : null;
            if (fallback) return !parsed.error && !ghRepo ? ownCommand(fallback, earlier) : block(fallback, null, reason);
            continue;
        }
        const mode = modeOf(repository);
        if (mode !== 'enforce') continue;
        if (ghRepo) return block(repository, null, ghRepo);
        if (earlier) return ownCommand(repository, earlier);
        let branch;
        try {
            branch = (dependencies.currentBranch || readCurrentBranch)(repository);
        } catch (error) {
            return block(repository, null, `${error.code || 'BRANCH_UNAVAILABLE'}: ${error.message}`);
        }
        if (parsed.error) return { code: 2, stderr: `${prBlockMessage(repository, null, parsed.error)}\n`, decision: 'block' };
        if (!branch)
            return { code: 2, stderr: `${prBlockMessage(repository, null, 'HEAD is detached; check out the pull request branch')}\n`, decision: 'block' };
        if (parsed.head && parsed.head !== branch && !parsed.head.endsWith(`:${branch}`)) {
            return {
                code: 2,
                stderr: `${prBlockMessage(repository, null, `--head ${parsed.head} is not the checked-out branch ${branch}`)}\n`,
                decision: 'block'
            };
        }
        const other = parsed.positional.find(value => value !== branch);
        if (parsed.sub === 'ready' && other !== undefined) {
            return {
                code: 2,
                stderr: `${prBlockMessage(repository, null, `gh pr ready ${other} names a pull request other than the checked-out branch; run it from that branch without an argument`)}\n`,
                decision: 'block'
            };
        }
        const base = prBaseName(repository, parsed.base);
        const capture = dependencies.captureReviewTarget || captureReviewTarget;
        let snapshot;
        try {
            snapshot = capture({ repository, cwd: repository, target: 'branch', descriptor: { base, committed: true } });
        } catch (error) {
            reportHookInternalError('review-commit-gate', 'branch capture failed', error);
            snapshot = { status: 'ERROR', errorMessage: 'branch candidate could not be computed' };
        }
        if (!snapshot || snapshot.status === 'ERROR') {
            return {
                code: 2,
                stderr: `${prBlockMessage(repository, base, snapshot?.errorMessage || 'branch candidate could not be computed')}\n`,
                decision: 'block'
            };
        }
        if (snapshot.status === 'CLEAN') continue; // nothing on the branch beyond the base
        const receipt = { repository, snapshot, reviewGateMode: mode };
        if (matchReviewReceipt(receipt) || matchSkipReceipt(receipt)) continue;
        return block(repository, base);
    }
    return undefined;
}

/**
 * A whole-branch review (the pull-request skill's) also authorizes the commit that records it: its
 * base is the merge-base and its candidate is the reviewed tree. When that tree is exactly this
 * commit's candidate, the commit adds nothing the review did not see. Any other branch state misses.
 */
function branchReceiptCovers(repository, snapshot, capture) {
    try {
        if (snapshot.descriptor?.amend) return false; // an amend rewrites history the branch review measured
        if (!hasAnyReceipt(repository)) return false; // nothing stored: skip the full branch capture
        const staged = snapshot.descriptor?.mode === 'staged';
        const configuredBase = prBaseName(repository);
        const covers = (base, allowSkip) => {
            const branch = capture({ repository, cwd: repository, target: 'branch', descriptor: { base, staged } });
            if (branch?.status !== 'CHANGED' || branch.candidateTree !== snapshot.candidateTree) return false;
            const receipt = { repository, snapshot: branch };
            return Boolean(matchReviewReceipt(receipt) || (allowSkip && matchSkipReceipt(receipt)));
        };
        if (covers(configuredBase, true)) return true;
        // An explicit PR base may differ from the configured default. Only an actual staged review
        // supplies an alternate base; the normal capture and receipt validation still prove it.
        return staged && stagedBranchReviewBases(snapshot).some(base => base !== configuredBase && covers(base, false));
    } catch (_) {
        return false;
    }
}

/** `reviewGate.verify` for the prevention line; an unreadable setting reads as the default warn (advisory). */
function preventionMode(repository) {
    try {
        const policy = require('../scripts/lib/commit-review-policy.cjs');
        return typeof policy.resolveVerifyGate === 'function' ? policy.resolveVerifyGate({ rootDir: repository }).mode : 'warn';
    } catch {
        return 'warn';
    }
}

/** `reviewGate.verify` when the verify check itself failed: unreadable settings read as enforce; no policy module reads as off. */
function verifyModeAfterFault(repository) {
    let policy;
    try {
        policy = require('../scripts/lib/commit-review-policy.cjs');
    } catch {
        return 'off';
    }
    try {
        return typeof policy.resolveVerifyGate === 'function' ? policy.resolveVerifyGate({ rootDir: repository }).mode : 'off';
    } catch {
        return 'enforce';
    }
}

function verifyFaultMessage(repository, error) {
    return [
        '[BLOCKED] Commit refused: reviewGate.verify is enforce and the verify check could not run.',
        '',
        `Repository: ${repository}`,
        `Fault: ${String(error?.message || error).slice(0, 300)}`,
        '',
        'Why it matters: enforce means a commit needs proof that the configured checks passed; a check that cannot run proves nothing.',
        'Fix: restore the framework files (.claude/hooks/lib/verify-receipt.cjs and its libraries, for example with /framework-update), run node .claude/hooks/lib/verify-receipt.cjs check to confirm it works, then retry the commit.'
    ].join('\n');
}

function evaluate(input, dependencies = {}) {
    if (input?.tool_name !== 'Bash') return undefined;
    const command = input?.tool_input?.command;
    if (typeof command !== 'string' || command.length === 0) return undefined;
    // Route native publication to the trusted coordinator before legacy draft and skip paths.
    if (/\b(?:gh|az)(?:\.exe)?\b[^\n]*?\bpr\s+(?:create|ready|update)\b/i.test(command)) {
        const guard = require('./lib/pr-validation/client.cjs').intercept(dependencies.validationSettings);
        if (guard?.code === 2) return guard;
        if (guard) process.stderr.write(guard.stderr);
    }
    if (/\bgh\b/.test(command) && /\bpr\b/.test(command)) {
        const pullRequest = evaluatePullRequest(command, statementCwd(input), dependencies);
        if (pullRequest) return pullRequest;
    }
    // Cheap prefilter: no `commit` token means no commit statement to gate.
    if (!/commit/.test(command)) return undefined;

    const cwd = statementCwd(input);
    const resolved = resolveCommitDescriptors(command, cwd);
    if (!resolved.known) {
        const repository = findRepository(cwd) || cwd;
        const message = resolved.split ? ownCommandMessage(repository, resolved.reason) : blockMessage(repository, null, null, resolved.reason);
        return { code: 2, stderr: `${message}\n`, decision: 'block' };
    }
    if (resolved.descriptors.length === 0) return undefined;

    const capture = dependencies.captureReviewTarget || captureReviewTarget;
    // Loaded only for a commit the review gate allows: most Bash calls never reach it.
    const verifyCheck = dependencies.verifyGateFinding || (options => require('./lib/verify-receipt.cjs').verifyGateFinding(options));
    const preventionCheck =
        dependencies.preventionGateFinding ||
        (options => require('./lib/prevention-record.cjs').preventionGateFinding({ ...options, mode: preventionMode(options.repository) }));
    const preventionChecked = new Set();
    const warnings = [];
    for (const [index, descriptor] of resolved.descriptors.entries()) {
        const repository = descriptor.repository;
        let snapshot;
        try {
            snapshot = capture({ repository, cwd: descriptor.cwd, target: 'commit-descriptor', descriptor });
        } catch (error) {
            reportHookInternalError('review-commit-gate', 'candidate capture failed', error);
            snapshot = { status: 'ERROR', errorCode: 'CANDIDATE_COMPUTATION_FAILED' };
        }
        if (!snapshot || snapshot.status === 'ERROR') {
            return {
                code: 2,
                stderr: `${blockMessage(repository, snapshot, descriptor, snapshot?.errorMessage || 'candidate could not be computed safely')}\n`,
                decision: 'block'
            };
        }
        if (snapshot.status === 'CLEAN') continue;
        if (claimCommitExempt(descriptor, resolved.messages?.[index])) continue;

        const receipt = { repository, snapshot };
        const reviewed = matchReviewReceipt(receipt) || matchSkipReceipt(receipt) || branchReceiptCovers(repository, snapshot, capture);
        if (!reviewed) {
            return {
                code: 2,
                stderr: `${blockMessage(repository, snapshot, descriptor)}\n`,
                decision: 'block'
            };
        }

        let finding = null;
        try {
            finding = verifyCheck({ repository, snapshot, descriptor });
        } catch (error) {
            // A fault in the check (a partial framework copy, a corrupt record) never relaxes an opted-in
            // enforce: like every other evaluation fault of this gate, it refuses. Warn mode loses only the advisory.
            reportHookInternalError('review-commit-gate', 'verify check failed', error);
            if (verifyModeAfterFault(repository) === 'enforce') {
                return { code: 2, stderr: `${verifyFaultMessage(repository, error)}\n`, decision: 'block' };
            }
        }
        if (finding?.level === 'block') return { code: 2, stderr: `${finding.message}\n`, decision: 'block' };
        if (finding) warnings.push(finding.message);

        // One prevention line per repository and commit statement: a fix with no guard record after it.
        if (!preventionChecked.has(repository)) {
            preventionChecked.add(repository);
            let prevention = null;
            try {
                prevention = preventionCheck({ repository, sessionId: input?.session_id });
            } catch (error) {
                reportHookInternalError('review-commit-gate', 'prevention check failed', error);
            }
            if (prevention?.level === 'block') return { code: 2, stderr: `${prevention.message}\n`, decision: 'block' };
            if (prevention) warnings.push(prevention.message);
        }
    }
    if (warnings.length) {
        const text = [...new Set(warnings)].join('\n\n');
        return {
            code: 0,
            stdout: `${JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', additionalContext: text } })}\n`,
            decision: 'warn'
        };
    }
    return undefined;
}

// Entry-point check covers the Codex `node -e … require(hook)` launcher too (require.main is undefined there).
if (isHookEntryPoint(module)) {
    runPreToolHookSync('review-commit-gate', evaluate, {
        // A malformed input or failed evaluation cannot be treated as permission for commit.
        inputErrorCode: 2,
        errorExitCode: 2
    });
}

module.exports = { evaluate, resolveCommitDescriptors, parseCommitDescriptor, blockMessage, parsePrStatement, evaluatePullRequest, blankQuotedText };
