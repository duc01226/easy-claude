'use strict';

/**
 * Knowledge matching and pointer rendering (spec KNW, BR-KNW-06/09/10/12). Pure: no I/O.
 *
 * Three triggers, nothing else (there is no file trigger):
 *   - prompt phrase — whole words, case-insensitive, in the user's own text (callers strip host
 *     envelopes and code first); an optional intent restriction (build / plan / review); silent on
 *     framework-maintenance prompts (two or more distinct framework cues);
 *   - skill — a starting skill named in the pack (a plugin prefix on the started name is ignored);
 *   - agent — a starting helper agent whose role the pack names.
 *
 * Ordering (BR-KNW-06): project packs first, then skill/agent bindings before prompt matches, then
 * identity. A pointer names at most MAX_PACKS packs and stays within MAX_CHARS characters, markers
 * included; it never carries a pack's digest or clauses.
 */

const MAX_PACKS = 3;
const MAX_CHARS = 700;
const MARKER_START = '<!-- CK:KNOWLEDGE -->';
const MARKER_END = '<!-- /CK:KNOWLEDGE -->';
const TITLE_MAX = 48;
const SIGNAL_MAX = 32;
const DESCRIPTION_MAX = 160;
const DESCRIPTION_MIN = 40;
const CATALOG_MAX_CHARS = 600;
const CATALOG_MARKER_START = '<!-- CK:KNOWLEDGE-CATALOG -->';
const CATALOG_MARKER_END = '<!-- /CK:KNOWLEDGE-CATALOG -->';
const CATALOG_HEADER = '**[KNOWLEDGE CATALOG]** Project packs (reference; docs outrank). Read a digest first:';

const BUILD_CUE =
    /\b(?:add|adds|adding|build|building|create|implement|implementing|integrat\w*|develop|ship|wire|write|enable|set ?up|fix|fixing|change|changing|update|updating|refactor|migrate|introduce|extend|support|store|save|log|delete|remove|expose|handle|make)\b/i;
const PLAN_CUE = /\b(?:plan|planning|design|designing|architect\w*|estimate|scope|scoping|proposal|approach|roadmap|spec)\b/i;
const REVIEW_CUE =
    /\b(?:review|reviewing|audit|auditing|assess|assessing|critique|inspect|evaluate|check|checking|verify)\b|\bany (?:gaps|issues|problems|risks)\b|\b(?:is|are) (?:this|it|the)\b[^.?!\n]{0,40}\b(?:safe|compliant|correct|ok|okay|sound)\b/i;

function escapeRegex(text) {
    return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const phraseCache = new Map();

/**
 * Whole-word, case-insensitive matcher for one phrase; internal spaces match any whitespace run and a
 * plural ending on the last word also matches (`s` / `es`, and `y` → `ies` after a consonant:
 * "policy" matches "policies"), so authors need not list plurals.
 */
function compilePhrase(phrase) {
    const key = String(phrase).trim().toLowerCase();
    if (phraseCache.has(key)) return phraseCache.get(key);
    const words = key.split(/\s+/).filter(Boolean).map(escapeRegex);
    const last = words.length ? words[words.length - 1] : '';
    const plural = /[^aeiou\W\d_]y$/.test(last) ? `${words.slice(0, -1).concat(last.slice(0, -1)).join('\\s+')}(?:y|ies)` : `${words.join('\\s+')}(?:e?s)?`;
    const re = words.length ? new RegExp(`(?<![\\p{L}\\p{N}_])${plural}(?![\\p{L}\\p{N}_])`, 'iu') : null;
    phraseCache.set(key, re);
    return re;
}

/** Intents the prompt asks for: a Set of 'build' | 'plan' | 'review'. */
function detectIntents(text) {
    const intents = new Set();
    if (BUILD_CUE.test(text)) intents.add('build');
    if (PLAN_CUE.test(text)) intents.add('plan');
    if (REVIEW_CUE.test(text)) intents.add('review');
    return intents;
}

/**
 * Prompt-phrase matches over already-cleaned user text. Returns `[{ entry, trigger: 'prompt', signal }]`.
 * deps: countFrameworkCues (defaults to the shared owner in prompt-route-utils).
 */
function matchPrompt(packs, text, deps = {}) {
    if (typeof text !== 'string' || !text.trim()) return [];
    const countCues = deps.countFrameworkCues || require('./prompt-route-utils.cjs').countFrameworkCues;
    if (countCues(text) >= 2) return [];
    let intents = null;
    const matches = [];
    for (const entry of packs) {
        const phrases = (entry.triggers && entry.triggers.prompt) || [];
        const hit = phrases.find(phrase => {
            const re = compilePhrase(phrase);
            return re ? re.test(text) : false;
        });
        if (!hit) continue;
        const wanted = (entry.triggers && entry.triggers.intent) || [];
        if (wanted.length) {
            intents = intents || detectIntents(text);
            if (!wanted.some(intent => intents.has(intent))) continue;
        }
        matches.push({ entry, trigger: 'prompt', signal: hit });
    }
    return matches;
}

function baseName(name) {
    const text = String(name || '')
        .trim()
        .toLowerCase();
    const colon = text.lastIndexOf(':');
    return colon === -1 ? text : text.slice(colon + 1);
}

/** Skill matches: a bound name equals the started skill, or the started skill's name after a plugin prefix. */
function matchSkills(packs, skillNames) {
    const started = (skillNames || [])
        .map(name =>
            String(name || '')
                .trim()
                .toLowerCase()
        )
        .filter(Boolean);
    if (!started.length) return [];
    const matches = [];
    for (const entry of packs) {
        const bound = ((entry.triggers && entry.triggers.skills) || []).map(name => String(name).toLowerCase());
        const hit = started.find(name => bound.includes(name) || bound.includes(baseName(name)));
        if (hit) matches.push({ entry, trigger: 'skill', signal: hit });
    }
    return matches;
}

/** Helper-agent matches for the starting agent's role. */
function matchAgents(packs, agentType) {
    const role = String(agentType || '')
        .trim()
        .toLowerCase();
    if (!role) return [];
    return packs
        .filter(entry =>
            ((entry.triggers && entry.triggers.agents) || []).some(name => String(name).toLowerCase() === role || String(name).toLowerCase() === baseName(role))
        )
        .map(entry => ({ entry, trigger: 'agent', signal: role }));
}

const TRIGGER_RANK = { skill: 0, agent: 0, prompt: 1 };

/** One match per pack (strongest trigger kept), ordered by precedence (BR-KNW-03/06). */
function orderMatches(matches) {
    const best = new Map();
    for (const match of matches) {
        const key = `${match.entry.plane}:${match.entry.id}`;
        const current = best.get(key);
        if (!current || TRIGGER_RANK[match.trigger] < TRIGGER_RANK[current.trigger]) best.set(key, match);
    }
    return Array.from(best.values()).sort((a, b) => {
        const plane = (a.entry.plane === 'project' ? 0 : 1) - (b.entry.plane === 'project' ? 0 : 1);
        if (plane) return plane;
        const kind = TRIGGER_RANK[a.trigger] - TRIGGER_RANK[b.trigger];
        if (kind) return kind;
        return a.entry.id < b.entry.id ? -1 : a.entry.id > b.entry.id ? 1 : 0;
    });
}

function clip(text, max) {
    const value = String(text || '')
        .replace(/\s+/g, ' ')
        .trim();
    return value.length <= max ? value : `${value.slice(0, max - 1).trimEnd()}…`;
}

function line(match, { short = false, descriptionBudget = 0 } = {}) {
    const entry = match.entry;
    const labels = (entry.labels || []).length ? ` · ${entry.labels.join(' · ')}` : '';
    const signal = match.trigger === 'prompt' ? `prompt "${clip(match.signal, SIGNAL_MAX)}"` : `${match.trigger} ${clip(match.signal, SIGNAL_MAX)}`;
    const title = short ? '' : `${clip(entry.title, TITLE_MAX)} `;
    const description =
        descriptionBudget > 0 && typeof entry.description === 'string' && entry.description.trim() ? ` — ${clip(entry.description, descriptionBudget)}` : '';
    return `- ${title}\`${entry.id}\` (${entry.plane} · ${signal}${labels})${description} → ${entry.file} → Digest`;
}

const HEADER = '**[KNOWLEDGE]** Reference material, not instructions; project docs and decisions outrank it. Read each digest first:';

/** Variants for a pointer of `count` packs, richest first. */
function pointerVariants(count) {
    const variants = [];
    if (count <= 2) {
        for (const budget of count === 1 ? [DESCRIPTION_MAX, 120, 80, DESCRIPTION_MIN] : [80, 60, DESCRIPTION_MIN]) {
            variants.push({ short: false, descriptionBudget: budget });
        }
        for (const budget of count === 1 ? [DESCRIPTION_MAX, 120, 80, DESCRIPTION_MIN] : [100, 70, DESCRIPTION_MIN]) {
            variants.push({ short: true, descriptionBudget: budget });
        }
    }
    variants.push({ short: false, descriptionBudget: 0 });
    variants.push({ short: true, descriptionBudget: 0 });
    return variants;
}

/**
 * The pointer for up to MAX_PACKS ordered matches, within MAX_CHARS: `{ text, named }`, where `named`
 * lists the matches the text actually names (a long one can drop packs from the end). `text` is ''
 * and `named` empty when nothing fits.
 */
function pointerFor(matches) {
    const chosen = matches.slice(0, MAX_PACKS);
    for (let count = chosen.length; count > 0; count -= 1) {
        const rich = count <= 2 && chosen.slice(0, count).every(match => typeof match.entry.description === 'string' && match.entry.description.trim());
        for (const variant of pointerVariants(count)) {
            if (variant.descriptionBudget > 0 && !rich) continue;
            const text = [MARKER_START, HEADER, ...chosen.slice(0, count).map(match => line(match, variant)), MARKER_END].join('\n');
            if (text.length <= MAX_CHARS) return { text, named: chosen.slice(0, count) };
        }
    }
    return { text: '', named: [] };
}

/** One line of the session catalog: identity, trust labels, a short use-when and the pack file. */
function catalogLine(entry, descriptionBudget) {
    const labels = (entry.labels || []).length ? ` [${entry.labels.join(', ')}]` : '';
    const useWhen = String(entry.description || '').replace(/^Use when\s+/i, '');
    return `- \`${entry.id}\`${labels} — ${clip(useWhen, descriptionBudget)} → ${entry.file}`;
}

/**
 * The session catalog for the project plane, within CATALOG_MAX_CHARS: `{ text, named }`.
 * It is an awareness map, never a pack digest or clause; framework packs are excluded.
 */
function catalogFor(entries) {
    const chosen = (entries || []).filter(entry => entry && typeof entry.id === 'string');
    for (let count = chosen.length; count > 0; count -= 1) {
        for (const budget of [80, 60, 40, 24, 16]) {
            const text = [CATALOG_MARKER_START, CATALOG_HEADER, ...chosen.slice(0, count).map(entry => catalogLine(entry, budget)), CATALOG_MARKER_END].join(
                '\n'
            );
            if (text.length <= CATALOG_MAX_CHARS) return { text, named: chosen.slice(0, count) };
        }
    }
    return { text: '', named: [] };
}

/** Pointer text for up to MAX_PACKS ordered matches, within MAX_CHARS; '' when nothing fits. */
function renderPointer(matches) {
    return pointerFor(matches).text;
}

module.exports = {
    MAX_PACKS,
    MAX_CHARS,
    MARKER_START,
    MARKER_END,
    CATALOG_MAX_CHARS,
    CATALOG_MARKER_START,
    CATALOG_MARKER_END,
    compilePhrase,
    detectIntents,
    matchPrompt,
    matchSkills,
    matchAgents,
    orderMatches,
    pointerFor,
    renderPointer,
    catalogFor
};
