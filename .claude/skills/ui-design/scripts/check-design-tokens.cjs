#!/usr/bin/env node
'use strict';

/**
 * check-design-tokens: does every colour and typeface a prototype uses exist in the project's own
 * design sources? A value found in none of them was invented, which usually means the design system
 * or the existing UI was never actually read. It traces VALUES only: a real token applied to the
 * wrong role or theme still passes, so role and theme stay a reviewer's judgment. Any text in a source
 * file vouches for a value, so the report lists the sources it read.
 *
 * Exit 0 speaks only for what was read: `<style>` blocks, quoted `style=` attributes and SVG paint. A
 * value set from script or by a utility class is not seen. A colour built from var() is read where the
 * variable holds a whole colour or an RGB or HSL triple; channels split across variables and bare OKLCH
 * triples are not read. Pure black and white always pass. A named colour (`navy`) passes only where
 * a source writes that name as a value; inside a composite token (`--edge: 1px solid gold`) it is not
 * read. Native theme files (.dart .kt .swift .xml .xaml) are read for their hex forms only.
 *
 * Usage:
 *   node .claude/skills/ui-design/scripts/check-design-tokens.cjs [--source=<file|dir>]... [--json] <prototype.html>...
 *
 * Sources are `designSystem.tokenFiles`, `canonicalDoc` and `docsPath` from the project config of
 * the current directory, plus every --source. Name the existing UI's stylesheet or theme files with
 * --source when the config names none, and the brief or approved-direction file when it pins values
 * the project does not have yet.
 *
 * Exit: 0 every value traced · 4 at least one untraced value · 3 NOT VERIFIABLE (no readable source,
 * or no colour to check) · 2 usage error or unreadable file.
 */

const fs = require('node:fs');
const path = require('node:path');

const EXIT = Object.freeze({ OK: 0, USAGE: 2, NOT_VERIFIABLE: 3, UNTRACED: 4 });
const SOURCE_EXTENSIONS = new Set(
    '.css .scss .sass .less .styl .json .yaml .yml .md .html .xml .js .jsx .cjs .mjs .ts .tsx .vue .svelte .xaml .dart .swift .kt'.split(' ')
);
// The assistant folders hold the framework's own default styles, which must not vouch for a project.
const SKIPPED_DIRS = new Set('node_modules .git dist build out coverage tmp temp .claude .agents .codex .opencode'.split(' '));
const MAX_SOURCE_FILES = 5000;
const MAX_LISTED_SOURCES = 20;
const MAX_SOURCE_BYTES = 8 * 1024 * 1024;
const GENERIC_FAMILIES = new Set('inherit initial unset revert sans-serif serif monospace cursive fantasy math emoji ui-monospace'.split(' '));
// Values a `--font-*` setting can hold that are never a family name.
const FONT_KEYWORDS = new Set(
    'normal bold bolder lighter italic oblique antialiased subpixel-antialiased auto none swap block fallback optional small-caps all-small-caps tight snug relaxed loose wide wider tighter condensed expanded xx-small x-small small medium large x-large xx-large xxx-large smaller larger'.split(
        ' '
    )
);
const USAGE = 'usage: check-design-tokens.cjs [--source=<file|dir>]... [--json] <prototype.html>...';

// Black and white belong to every palette, so they are not listed.
const NAMED_COLORS = new Set(
    (
        'aliceblue antiquewhite aqua aquamarine azure beige bisque blanchedalmond blue blueviolet brown burlywood cadetblue chartreuse chocolate coral ' +
        'cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray darkgreen darkgrey darkkhaki darkmagenta darkolivegreen ' +
        'darkorange darkorchid darkred darksalmon darkseagreen darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink ' +
        'deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green ' +
        'greenyellow grey honeydew hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral ' +
        'lightcyan lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray ' +
        'lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon mediumaquamarine mediumblue mediumorchid mediumpurple ' +
        'mediumseagreen mediumslateblue mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite ' +
        'navy oldlace olive olivedrab orange orangered orchid palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink ' +
        'plum powderblue purple rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue ' +
        'slateblue slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat whitesmoke yellow yellowgreen'
    ).split(' ')
);
const COLOR_PROPERTY =
    /^(?:color|fill|stroke|(?:stop|flood|lighting|caret|accent)-color|background(?:-color|-image)?|border(?:-[a-z-]+)?|outline(?:-color)?|box-shadow|text-shadow|(?:text-decoration|text-emphasis|column-rule)(?:-color)?)$/;
// `--font-*` settings that hold something other than a family.
const NOT_A_FACE = /^--font-(?:size|weight|feature|variation|variant|color|style|stretch|smoothing)/;
// In a `font` shorthand the family follows the size, which may be a length, a keyword or a masked call (`@f0@`).
const AFTER_SIZE =
    /^[^,]*(?<![\w.@-])(?:\d*\.?\d+(?:px|rem|em|pt|pc|%|vw|vh|vmin|vmax|ch|ex|cm|mm|in)|(?:x{1,3}-)?(?:small|large)|medium|smaller|larger|@f\d+@)(?:\s*\/\s*(?:[\w.%]+|@f\d+@))?\s+(?!\/)(.+)$/i;

const HEX = /#([0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{4}|[0-9a-f]{3})(?![0-9a-z_-])/gi;
// Brackets two deep, so `rgb(255 0 128 / var(--o))` and `hsl(300 90% calc(…))` are still read.
const COLOR_FUNCTION = /(?<![\w-])(rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(\s*((?:[^()]|\((?:[^()]|\([^()]*\))*\))*?)\s*\)/gi;
// Theme files often store bare channels (`--primary: 222 47% 11%`) that a helper wraps in hsl()/rgb().
const BARE_HSL = /(?<![\w-])--[\w-]+["']?\s*:\s*["']?(\d+(?:\.\d+)?)(?:deg)?(?:\s*,\s*|\s+)(\d+(?:\.\d+)?)%(?:\s*,\s*|\s+)(\d+(?:\.\d+)?)%/g;
const BARE_RGB = /(?<![\w-])--[\w-]+["']?\s*:\s*["']?(\d{1,3})(?:\s*,\s*|\s+)(\d{1,3})(?:\s*,\s*|\s+)(\d{1,3})(?=\s*["';}])/g;

class UsageError extends Error {}

function parseArgs(argv) {
    const options = { json: false, sources: [], files: [] };
    for (const arg of argv) {
        if (arg === '--help') return { help: true };
        if (arg === '--json') options.json = true;
        else if (arg.startsWith('--source=') && arg.length > '--source='.length) options.sources.push(arg.slice('--source='.length));
        else if (arg.startsWith('--')) throw new UsageError(`unknown option: ${arg}`);
        else options.files.push(arg);
    }
    if (!options.files.length) throw new UsageError(USAGE);
    return options;
}

const withoutEmbeddedData = text => text.replace(/data:[\w/+.-]+;base64,[A-Za-z0-9+/=]+/g, '').replace(/<!--[\s\S]*?-->/g, '');
// Applied to CSS only: elsewhere `/*` is ordinary text (`accept="image/*"`) and would swallow the file.
const withoutCssComments = css => css.replace(/\/\*[\s\S]*?\*\//g, '');

function hslToRgb(h, s, l) {
    const a = (s / 100) * Math.min(l / 100, 1 - l / 100);
    return [0, 8, 4].map(n => {
        const k = (n + h / 30) % 12;
        return Math.round(255 * (l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
    });
}

function hexToRgb(digits) {
    const full = digits.length <= 4 ? [...digits].map(c => c + c).join('') : digits;
    return [0, 2, 4].map(i => parseInt(full.slice(i, i + 2), 16));
}

const toHex = rgb => `#${rgb.map(v => v.toString(16).padStart(2, '0')).join('')}`;

/** A channel written as a number or a percentage of `full`; NaN for anything else. */
function channel(part, full) {
    if (!/^(?:\d+(?:\.\d*)?|\.\d+)%?$/.test(part)) return NaN;
    return part.endsWith('%') ? (parseFloat(part) * full) / 100 : parseFloat(part);
}

function functionColor(name, args) {
    const [first = '', second = '', third = ''] = args.split(/[\s,/]+/);
    if (name.startsWith('rgb')) {
        const rgb = [first, second, third].map(part => Math.round(channel(part, 255)));
        if (rgb.every(v => v >= 0 && v <= 255)) return { key: toHex(rgb), rgb };
    } else if (name.startsWith('hsl')) {
        const hue = /^-?[\d.]+(?:deg)?$/i.test(first) ? ((parseFloat(first) % 360) + 360) % 360 : NaN;
        const [saturation, lightness] = [second, third].map(part => channel(part.replace(/%$/, ''), 100));
        if ([hue, saturation, lightness].every(Number.isFinite) && saturation <= 100 && lightness <= 100) {
            const rgb = hslToRgb(hue, saturation, lightness);
            return { key: toHex(rgb), rgb };
        }
    }
    // Any other form is compared by its own spelling, spacing aside, so an invented one never traces.
    const spelled = args
        .replace(/[\s,]+/g, ' ')
        .replace(/(?<![\d.])\./g, '0.')
        .trim();
    return { key: `${name}(${spelled})`.toLowerCase(), rgb: null };
}

/** A colour function's channels without their alpha, or null when a var() supplies one. */
function channelsOf(args) {
    // Alpha never decides the colour, so a var() there must not hide the channels.
    const channels = args
        .replace(/\/(?![^()]*\))[\s\S]*$/, '')
        .replace(/^((?:(?:[^,()]|\([^()]*\))+,){2}(?:[^,()]|\([^()]*\))+),[\s\S]*$/, (_, three) => three)
        .trim();
    return /var\(/i.test(channels) ? null : channels;
}

/** Every written colour in `text` as { key, rgb }; alpha is ignored, so a tint of a real token stays traced. */
function colorsIn(text) {
    const found = [];
    const add = rgb => {
        if (rgb.every(v => v >= 0 && v <= 255)) found.push({ key: toHex(rgb), rgb });
    };
    for (const match of text.matchAll(HEX)) add(hexToRgb(match[1].toLowerCase()));
    for (const match of text.matchAll(COLOR_FUNCTION)) {
        // A script template (`rgb(${r}, …)`) holds no value yet.
        const channels = /[$`{]/.test(match[2]) ? null : channelsOf(match[2]);
        if (channels !== null) found.push(functionColor(match[1].toLowerCase(), channels));
    }
    for (const match of text.matchAll(BARE_HSL)) add(hslToRgb(...match.slice(1, 4).map(Number)));
    for (const match of text.matchAll(BARE_RGB)) add(match.slice(1, 4).map(Number));
    return found;
}

/** Named colours a declaration paints with; a custom property counts only when the name is its whole value. */
function namedColorsIn({ property, value }) {
    const plain = value
        .replace(/url\([^)]*\)|"[^"]*"|'[^']*'|!important/gi, '')
        .trim()
        .toLowerCase();
    if (property.startsWith('--')) return NAMED_COLORS.has(plain) ? [plain] : [];
    if (!COLOR_PROPERTY.test(property)) return [];
    return (plain.match(/(?<![\w-])[a-z]+(?![\w(-])/g) || []).filter(word => NAMED_COLORS.has(word));
}

/** The CSS a prototype paints with: style blocks, style attributes (also inside script strings) and SVG paint. */
function prototypeStyles(html) {
    const text = withoutEmbeddedData(html);
    const declarations = [];
    const blocks = [
        ...Array.from(text.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi), m => m[1]),
        // An escaped quote ends in `;`, which would cut the declaration in two.
        ...Array.from(text.matchAll(/\bstyle\s*=\s*\\?(["'])([\s\S]*?)\\?\1/gi), m => m[2].replace(/&(?:quot|apos|#0?39|#x27);/gi, "'"))
    ].map(withoutCssComments);
    for (const block of blocks) {
        // Only declarations: a selector such as `#add:hover {` ends in `{` and is not a colour.
        for (const match of block.matchAll(/([\w-]+)\s*:\s*([^;{}]*)(?=[;}]|$)/g)) declarations.push({ property: match[1].toLowerCase(), value: match[2] });
    }
    for (const match of text.matchAll(/\b(fill|stroke|stop-color|font-family)\s*=\s*\\?(["'])((?:(?!\2)[^\\])*)/gi))
        declarations.push({ property: match[1].toLowerCase(), value: match[3] });
    return declarations;
}

/** The family list of a `font` shorthand, or null when it names no size. */
function shorthandStack(value) {
    // Quoted names and calls are set aside so nothing inside them reads as a size or a comma.
    const held = [];
    const hold = (mark, part) => `@${mark}${held.push(part) - 1}@`;
    let masked = value.replace(/"[^"]*"|'[^']*'/g, part => hold('q', part));
    while (/[\w-]*\([^()]*\)/.test(masked)) masked = masked.replace(/[\w-]*\([^()]*\)/g, part => hold('f', part));
    let stack = AFTER_SIZE.exec(masked)?.[1] ?? null;
    while (stack && /@[qf]\d+@/.test(stack)) stack = stack.replace(/@[qf](\d+)@/g, (_, index) => held[index]);
    return stack;
}

const isFontProperty = property => property === 'font-family' || property === 'font' || (property.startsWith('--font') && !NOT_A_FACE.test(property));

/** Tokens a font declaration draws from, through any chain of var(), whatever their names. */
function faceTokens(declarations) {
    const tokens = new Set();
    const queue = declarations.filter(declaration => isFontProperty(declaration.property));
    while (queue.length) {
        for (const match of queue.pop().value.matchAll(/var\(\s*(--[\w-]+)/gi)) {
            const token = match[1].toLowerCase();
            if (tokens.has(token)) continue;
            tokens.add(token);
            queue.push(...declarations.filter(declaration => declaration.property === token));
        }
    }
    return tokens;
}

function firstFamily({ property, value }, defined, tokens) {
    let stack = null;
    if (property === 'font') stack = shorthandStack(value);
    else if (property === 'font-family') stack = value;
    // A token may hold a family list or a whole `font` shorthand.
    else if (isFontProperty(property) || tokens.has(property)) stack = shorthandStack(value) ?? value;
    if (!stack) return null;
    // A stack led by a defined token is judged at that definition; the rest only back it up.
    if (defined.has(/^\s*var\(\s*(--[\w-]+)/i.exec(stack)?.[1].toLowerCase())) return null;
    const name = stack
        // `var(--face, 'Poppins')` with no `--face` paints its fallback.
        .replace(/var\(\s*--[\w-]+\s*,/gi, '')
        .replace(/var\(\s*--[\w-]+\s*\)\s*,?/gi, '')
        .split(',')[0]
        .replace(/!important/i, '')
        .replace(/["')]/g, '')
        .trim();
    const lower = name.toLowerCase();
    if (!name || name.includes('(') || GENERIC_FAMILIES.has(lower) || FONT_KEYWORDS.has(lower) || /^[-+]?[\d.]/.test(name)) return null;
    return name;
}

/** One spelling per file, so a linked folder cannot make a prototype look like another file. */
function canonical(file) {
    try {
        // The native form also restores the case on disk, so `UI/x.html` is the same file as `ui/x.html`.
        return fs.realpathSync.native(file);
    } catch {
        return path.resolve(file);
    }
}

function sourceFiles(entries) {
    const files = new Set();
    let capped = false;
    const walk = (target, explicit) => {
        if (capped) return;
        let stat;
        try {
            stat = explicit ? fs.statSync(target) : fs.lstatSync(target);
            if (stat.isSymbolicLink()) {
                stat = fs.statSync(target);
                // A linked folder can point back up the tree; only a linked file is followed.
                if (stat.isDirectory()) return;
            }
        } catch {
            return;
        }
        if (stat.isDirectory()) {
            for (const name of fs.readdirSync(target).sort()) if (!SKIPPED_DIRS.has(name)) walk(path.join(target, name), false);
        } else if (stat.size <= MAX_SOURCE_BYTES && (explicit || SOURCE_EXTENSIONS.has(path.extname(target).toLowerCase()))) {
            if (files.size >= MAX_SOURCE_FILES) capped = true;
            else files.add(canonical(target));
        }
    };
    // Named files first, so the cap can never drop a file the caller pointed at.
    const isFolder = entry => fs.existsSync(entry) && fs.statSync(entry).isDirectory();
    for (const entry of [...entries].sort((a, b) => isFolder(a) - isFolder(b))) walk(entry, true);
    if (capped) console.error(`check-design-tokens: more than ${MAX_SOURCE_FILES} source files; the rest were not read. Name narrower --source paths.`);
    return [...files];
}

function configuredSources(root) {
    let result;
    try {
        result = require('../../../hooks/lib/project-config-loader.cjs').readProjectConfigAt(root);
    } catch (error) {
        console.error(`check-design-tokens: the project config could not be read (${error.message}); using --source only`);
        return [];
    }
    if (result.state === 'invalid') {
        const outcome = result.config?.designSystem ? 'its designSystem paths are still used' : 'no designSystem paths could be read from it';
        console.error(`check-design-tokens: the project config is invalid; ${outcome}`);
    }
    const design = result.config?.designSystem || {};
    // concat keeps a mistyped string one path; spreading it would search every character, `/` included.
    const entries = []
        .concat(design.tokenFiles || [], design.canonicalDoc, design.docsPath)
        .filter(entry => typeof entry === 'string' && entry.trim())
        .map(entry => path.resolve(root, entry));
    for (const entry of entries) if (!fs.existsSync(entry)) console.error(`check-design-tokens: configured design source not found: ${entry}`);
    return entries;
}

/** Native theme files put alpha first: `0xAARRGGBB` in code, `#AARRGGBB` in Android and XAML resources. */
function asCssColors(text, extension) {
    if (['.dart', '.kt', '.swift'].includes(extension)) return text.replace(/\b0x(?:[0-9a-f]{2})?([0-9a-f]{6})\b/gi, (_, rgb) => `#${rgb}`);
    if (!['.xml', '.xaml'].includes(extension)) return text;
    return text.replace(/#(?:[0-9a-f]{2}([0-9a-f]{6})|[0-9a-f]([0-9a-f]{3}))(?![0-9a-z_-])/gi, (_, long, short) => `#${long ?? short}`);
}

function check(prototypes, sources) {
    const sourceColors = [];
    const sourceKeys = new Set();
    let sourceText = '';
    for (const file of sources) {
        const text = asCssColors(withoutEmbeddedData(fs.readFileSync(file, 'utf8')), path.extname(file).toLowerCase());
        sourceText += `\n${text.toLowerCase()}`;
        for (const color of colorsIn(text)) {
            sourceKeys.add(color.key);
            if (color.rgb) sourceColors.push(color.rgb);
        }
    }
    // One channel step of slack covers hsl() rounding. Pure black and white belong to every palette.
    const traced = color => {
        if (color.named) return new RegExp(`[:=]\\s*["']?${color.key}(?![a-z0-9_-])`).test(sourceText);
        return (
            sourceKeys.has(color.key) ||
            color.key === '#000000' ||
            color.key === '#ffffff' ||
            (color.rgb !== null && sourceColors.some(rgb => rgb.every((v, i) => Math.abs(v - color.rgb[i]) <= 1)))
        );
    };

    // A whole-word match: the face `Inter` is not found inside `interaction` or `inter-component`.
    const namesFamily = family => {
        // A source may join the words as `Plus_Jakarta_Sans` (a font loader) or `Plus+Jakarta+Sans` (a URL).
        const words = family
            .toLowerCase()
            .split(/\s+/)
            .map(word => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
        return new RegExp(`(?<![a-z0-9-])${words.join('[ _+]+')}(?![a-z0-9-])`).test(sourceText);
    };

    // A prototype may link the project's stylesheet, so a token the sources define counts as defined.
    const sourceTokens = sourceText.match(/(?<![\w-])--[\w-]+(?=["']?\s*:)/g) || [];
    const colors = new Map();
    const families = new Map();
    for (const file of prototypes) {
        const declarations = prototypeStyles(fs.readFileSync(file, 'utf8'));
        const own = declarations.map(declaration => declaration.property).filter(property => property.startsWith('--'));
        const defined = new Set([...sourceTokens, ...own]);
        const tokens = faceTokens(declarations);
        for (const declaration of declarations) {
            // Read with its property, because a bare channel triplet is a colour only beside its `--name`.
            // `url(#id)` points at an element; it is not a colour.
            const written = colorsIn(`${declaration.property}: ${declaration.value.replace(/url\([^)]*\)/gi, '')};`);
            const named = namedColorsIn(declaration).map(key => ({ key, rgb: null, named: true }));
            for (const color of [...written, ...named]) {
                const entry = colors.get(color.key) || { value: color.key, uses: 0, traced: traced(color) };
                entry.uses += 1;
                colors.set(color.key, entry);
            }
            const family = firstFamily(declaration, defined, tokens);
            if (family) {
                const entry = families.get(family) || { value: family, uses: 0, traced: namesFamily(family) };
                entry.uses += 1;
                families.set(family, entry);
            }
        }
    }
    return { colors: [...colors.values()], typefaces: [...families.values()] };
}

function report(result, sources) {
    const lines = [`Design source check: ${sources.length} source file(s)`];
    for (const source of sources.slice(0, MAX_LISTED_SOURCES)) lines.push(`  source: ${source}`);
    if (sources.length > MAX_LISTED_SOURCES) lines.push(`  source: … ${sources.length - MAX_LISTED_SOURCES} more (--json lists all)`);
    for (const [label, entries] of [
        ['Colours', result.colors],
        ['Typefaces', result.typefaces]
    ]) {
        const untraced = entries.filter(entry => !entry.traced);
        lines.push(`${label}: ${entries.length} used · ${entries.length - untraced.length} traced · ${untraced.length} untraced`);
        for (const entry of untraced) lines.push(`  untraced: ${entry.value} (${entry.uses} use(s))`);
    }
    return lines.join('\n');
}

function main(argv, root = process.cwd()) {
    const options = parseArgs(argv);
    if (options.help) {
        console.log(USAGE);
        return EXIT.OK;
    }
    for (const file of options.files) if (!fs.existsSync(file) || !fs.statSync(file).isFile()) throw new UsageError(`prototype not found: ${file}`);
    const extra = options.sources.map(entry => path.resolve(root, entry));
    for (const entry of extra) if (!fs.existsSync(entry)) throw new UsageError(`--source not found: ${entry}`);
    // A prototype never vouches for itself.
    const prototypes = new Set(options.files.map(file => canonical(path.resolve(root, file))));
    const sources = sourceFiles([...configuredSources(root), ...extra]).filter(file => !prototypes.has(file));
    if (!sources.length) {
        console.log('NOT VERIFIABLE: no readable project design source. Pass --source=<stylesheet|theme|design doc> for the existing UI.');
        return EXIT.NOT_VERIFIABLE;
    }
    const result = check([...prototypes], sources);
    const base = canonical(root);
    const listed = sources.map(file => path.relative(base, file).split(path.sep).join('/'));
    console.log(options.json ? JSON.stringify({ sources: listed, ...result }, null, 2) : report(result, listed));
    if ([...result.colors, ...result.typefaces].some(entry => !entry.traced)) return EXIT.UNTRACED;
    if (result.colors.length) return EXIT.OK;
    // A mock-up paints something; no checkable colour means nothing was proved about its colours.
    console.error('NOT VERIFIABLE: no colour found in <style> blocks, style= attributes or SVG paint.');
    return EXIT.NOT_VERIFIABLE;
}

if (require.main === module) {
    try {
        process.exitCode = main(process.argv.slice(2));
    } catch (error) {
        console.error(error instanceof UsageError ? error.message : `check-design-tokens: ${error.message}`);
        process.exitCode = EXIT.USAGE;
    }
}
