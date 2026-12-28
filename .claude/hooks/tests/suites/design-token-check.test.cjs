/**
 * Design Token Check Test Suite
 *
 * A UI mock-up must take its colours and typefaces from the consumer project (design system, else
 * existing UI code). `ui-design/scripts/check-design-tokens.cjs` is the deterministic sensor: a value
 * found in no project source was invented. This suite protects the sensor (TC-PVD-005) and the
 * guidance that routes to it (TC-PVD-006) of the Portable Visual Direction spec.
 *
 * The sensor must never pass what it did not check: every colour form is read from the mock-up exactly
 * as from the sources, and a mock-up with no checkable colour is NOT VERIFIABLE.
 */

'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { isFrameworkRepo } = require('../lib/framework-repo-guard.cjs');
const { osEssentialsEnv } = require('../lib/os-essentials-env.cjs');

const REPO_ROOT = path.resolve(__dirname, '..', '..', '..', '..');
const SKILLS = path.join(REPO_ROOT, '.claude', 'skills');
const SCRIPT = path.join(SKILLS, 'ui-design', 'scripts', 'check-design-tokens.cjs');
const FRAMEWORK_SKIP = isFrameworkRepo(REPO_ROOT) ? false : "asserts the framework repo's own skill text (framework-repo signal)";

/** Run the checker inside a throwaway project made of `files`; `links` maps a link path to a folder. */
function run(files, args, links = {}) {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'design-token-check-'));
    try {
        for (const [name, content] of Object.entries(files)) {
            const target = path.join(root, name);
            fs.mkdirSync(path.dirname(target), { recursive: true });
            fs.writeFileSync(target, content);
        }
        // A junction needs no privilege on Windows; POSIX ignores the type and makes a symlink.
        for (const [name, folder] of Object.entries(links)) fs.symlinkSync(path.join(root, folder), path.join(root, name), 'junction');
        const env = osEssentialsEnv({
            HOME: root,
            USERPROFILE: root,
            TMPDIR: root,
            TEMP: root,
            TMP: root
        });
        const result = spawnSync(process.execPath, [SCRIPT, ...args], {
            cwd: root,
            env,
            encoding: 'utf8',
            timeout: 30000
        });
        return {
            // Whether this volume finds a file by another letter case.
            caseInsensitive: fs.existsSync(path.join(root, Object.keys(files)[0] || '.').toUpperCase()),
            status: result.status,
            stdout: result.stdout,
            out: `${result.stdout}${result.stderr}`
        };
    } finally {
        fs.rmSync(root, { recursive: true, force: true });
    }
}

const THEME = `:root { --ink: #0d0d0d; --paper: #fbfbfa; --brand: #3b2f8f; --line: #ccc; --primary: 221 83% 53%; --font-sans: 'Open Sans', sans-serif; }`;
const page = css => `<!doctype html><style>${css}</style><body></body>`;
/** Check one mock-up stylesheet against one theme. */
const against = (theme, css) => run({ 'theme.css': theme, 'mockup.html': page(css) }, ['--source=theme.css', 'mockup.html']);

/** Every way a theme writes a colour: the project's value, and an invented one in the same form. */
const COLOR_FORMS = [
    ['hex', '--a: #3b2f8f', 'a { color: #3b2f8f }', 'a { color: #9b30ff }'],
    ['short hex', '--a: #c3f', 'a { color: #c3f }', 'a { color: #3fc }'],
    ['rgb()', '--a: rgb(59, 47, 143)', 'a { color: rgb(59 47 143) }', 'a { color: rgb(155, 48, 255) }'],
    ['hsl()', '--a: hsl(221, 83%, 53%)', 'a { color: hsl(221 83% 53%) }', 'a { color: hsl(300 90% 50%) }'],
    ['bare hsl channels', '--a: 222 47% 11%', ':root { --a: 222 47% 11% } a { color: hsl(var(--a)) }', ':root { --a: 300 90% 50% } a { color: hsl(var(--a)) }'],
    ['bare rgb channels', '--a: 59 130 246', ':root { --a: 59 130 246 } a { color: rgb(var(--a)) }', ':root { --a: 255 0 128 } a { color: rgb(var(--a)) }'],
    ['oklch', '--a: oklch(62% 0.19 259)', 'a { color: oklch(62% 0.19 259 / 0.5) }', 'a { color: oklch(70% 0.2 30) }']
];

const tests = [
    {
        name: 'TC-PVD-005 an invented colour or typeface fails and is named',
        fn: () => {
            const result = against(THEME, `body { color: #6a5560; font: 14px/1.5 'Poppins', Arial }`);
            assert.equal(result.status, 4, result.out);
            assert.match(result.out, /untraced: #6a5560/);
            assert.match(result.out, /untraced: Poppins/);
        }
    },
    {
        name: 'TC-PVD-005 an inline style and SVG paint are checked too',
        fn: () => {
            const html = `<div style = "background: rgb(200, 90, 40)"></div><svg><path fill="#2f6b1f"/></svg>`;
            const result = run({ 'theme.css': THEME, 'mockup.html': html }, ['--source=theme.css', 'mockup.html']);
            assert.equal(result.status, 4, result.out);
            assert.match(result.out, /untraced: #c85a28/);
            assert.match(result.out, /untraced: #2f6b1f/);
        }
    },
    {
        name: 'TC-PVD-005 real tokens pass in every form a theme uses',
        fn: () => {
            const css = [
                '/* replaced #123456 */',
                '#add:hover { color: #0d0d0d }',
                'a { color: #CCCCCC; border-color: rgba(13, 13, 13, .06); background: #fbfbfa }',
                'button { background: #2463eb; color: #fff; outline-color: #000; font-family: "Open Sans", sans-serif }',
                'pre { font-family: monospace }',
                '@font-face { src: url(data:font/woff2;base64,AAAA) }'
            ].join('\n');
            const result = against(THEME, css);
            assert.equal(result.status, 0, result.out);
            assert.match(result.out, /0 untraced/);
        }
    },
    {
        name: 'TC-PVD-005 every colour form is read from the mock-up as it is from the sources',
        fn: () => {
            for (const [form, token, real, invented] of COLOR_FORMS) {
                const theme = `:root { ${token}; }`;
                const kept = against(theme, real);
                assert.equal(kept.status, 0, `${form}: ${kept.out}`);
                const made = against(theme, invented);
                assert.equal(made.status, 4, `${form}: ${made.out}`);
            }
        }
    },
    {
        name: 'TC-PVD-005 element references are not colours, comments hide nothing and a face matches whole words',
        fn: () => {
            const reference = against(THEME, 'rect { fill: url(#add); stroke: #0d0d0d }');
            assert.equal(reference.status, 0, reference.out);
            const commented = against(THEME, 'a { /* color: #123456 */ color: #0d0d0d }');
            assert.equal(commented.status, 0, commented.out);
            const hidden = `<input accept="image/*">${page('a { color: #6a5560 } /* end */')}`;
            const swallowed = run({ 'theme.css': THEME, 'mockup.html': hidden }, ['--source=theme.css', 'mockup.html']);
            assert.equal(swallowed.status, 4, swallowed.out);
            const partial = against(`${THEME} .interaction .winter {}`, 'a { color: #0d0d0d; font-family: Inter }');
            assert.equal(partial.status, 4, partial.out);
            assert.match(partial.out, /untraced: Inter/);
        }
    },
    {
        name: 'TC-PVD-005 a font setting is no typeface while a fallback, shorthand or display face is still checked',
        fn: () => {
            const settings = ':root { --font-display: swap; --font-tracking: -0.02em; --font-leading: tight; --font-smooth: auto } a { color: #0d0d0d }';
            const quiet = against(THEME, settings);
            assert.equal(quiet.status, 0, quiet.out);
            for (const rule of ["font-family: var(--face, 'Poppins')", 'font: 600 1rem/var(--lh) Poppins', "--font-display: 'Poppins'"]) {
                const result = against(THEME, `a { color: #0d0d0d; ${rule} }`);
                assert.equal(result.status, 4, `${rule}: ${result.out}`);
                assert.match(result.out, /untraced: Poppins/);
            }
        }
    },
    {
        name: 'TC-PVD-005 a mock-up, a dependency folder and an assistant folder never vouch',
        fn: () => {
            const invented = 'a { color: #9b30ff }';
            const files = {
                'theme.css': THEME,
                'node_modules/lib/theme.css': invented,
                '.claude/skills/shared/default-style.md': invented,
                'mockup.html': page(invented)
            };
            const result = run(files, ['--source=.', 'mockup.html']);
            assert.equal(result.status, 4, result.out);
            assert.match(result.out, /source file\(s\)\n {2}source: theme\.css\nColours/);
        }
    },
    {
        name: 'TC-PVD-005 a linked folder is not followed and a named file is always read',
        fn: () => {
            const files = {
                'src/theme.css': THEME,
                'outside/more.css': 'a { color: #9b30ff }',
                'mockup.html': page('a { color: #9b30ff }')
            };
            const linked = run(files, ['--source=src', 'mockup.html'], {
                'src/linked': 'outside'
            });
            assert.equal(linked.status, 4, linked.out);
            const named = run(files, ['--source=src', '--source=outside/more.css', 'mockup.html']);
            assert.equal(named.status, 0, named.out);
        }
    },
    {
        name: 'TC-PVD-005 the configured token files are sources, and a bad entry never widens the search',
        fn: () => {
            const config = {
                project: { name: 'fixture' },
                designSystem: {
                    docsPath: 'docs/design',
                    appMappings: [],
                    tokenFiles: ['app/theme.css']
                }
            };
            const result = run(
                {
                    'docs/project-config.json': JSON.stringify(config),
                    'app/theme.css': THEME,
                    'mockup.html': page('a { color: #3b2f8f }')
                },
                ['mockup.html']
            );
            assert.equal(result.status, 0, result.out);
            const mistyped = {
                ...config,
                designSystem: { ...config.designSystem, tokenFiles: 'theme.css' }
            };
            const narrow = run(
                {
                    'docs/project-config.json': JSON.stringify(mistyped),
                    'theme.css': THEME,
                    'other/decoy.css': 'a { color: #abcdef }',
                    'mockup.html': page('a { color: #abcdef }')
                },
                ['mockup.html']
            );
            assert.equal(narrow.status, 4, narrow.out);
            assert.match(narrow.out, /configured design source not found: [^\n]*docs[\\/]design/);
            const broken = run(
                {
                    'docs/project-config.json': '{ not json',
                    'theme.css': THEME,
                    'mockup.html': page('a { color: #3b2f8f }')
                },
                ['--source=theme.css', 'mockup.html']
            );
            assert.equal(broken.status, 0, broken.out);
            assert.match(broken.out, /no designSystem paths could be read/);
        }
    },
    {
        name: 'TC-PVD-005 no source or no colour to check is NOT VERIFIABLE and bad input is a usage error',
        fn: () => {
            const none = run({ 'mockup.html': page('a { color: #3b2f8f }') }, ['mockup.html']);
            assert.equal(none.status, 3, none.out);
            assert.match(none.out, /NOT VERIFIABLE/);
            for (const css of ['body { margin: 0 }', "body { font-family: 'Open Sans' }"]) {
                const unchecked = against(THEME, css);
                assert.equal(unchecked.status, 3, `${css}: ${unchecked.out}`);
                assert.match(unchecked.out, /NOT VERIFIABLE/);
            }
            const face = against(THEME, "body { font-family: 'Poppins' }");
            assert.equal(face.status, 4, face.out);
            assert.equal(run({ 'mockup.html': page('') }, ['--source=missing.css', 'mockup.html']).status, 2);
            assert.equal(run({ 'theme.css': THEME }, ['--source=theme.css', 'absent.html']).status, 2);
            assert.equal(run({}, []).status, 2);
        }
    },
    {
        name: 'TC-PVD-005 the JSON report names its sources and each value',
        fn: () => {
            const result = run({ 'theme.css': THEME, 'mockup.html': page('a { color: #3b2f8f }') }, ['--json', '--source=theme.css', 'mockup.html']);
            assert.equal(result.status, 0, result.out);
            const report = JSON.parse(result.stdout);
            assert.deepEqual(report.sources, ['theme.css']);
            assert.equal(report.colors[0].value, '#3b2f8f');
            assert.equal(report.colors[0].traced, true);
        }
    },
    {
        name: 'TC-PVD-005 an invented value fails however it is written',
        fn: () => {
            const forms = [
                ['background: navy', /untraced: navy/],
                ['border: 1px solid gold', /untraced: gold/],
                ['--accent: tomato', /untraced: tomato/],
                ["font: 600 var(--fs)/1.2 'Poppins'", /untraced: Poppins/],
                ["font: 600 clamp(1rem, 2vw, 2rem)/1.2 'Poppins'", /untraced: Poppins/],
                ["font: italic small-caps large 'Poppins', Arial", /untraced: Poppins/],
                ['--x-rgb: 255, 0, 128', /untraced: #ff0080/],
                ['color: rgb(60% 10% 100%)', /untraced: #991aff/],
                ['color: hsl(300 90 50)', /untraced: #f20df2/],
                ['color: color(display-p3 1 0.5 0)', /untraced: color\(display-p3 1 0\.5 0\)/],
                ['color: hwb(90 10% 10%)', /untraced: hwb\(90 10% 10%\)/],
                ['color: rgb(255 0 128 / var(--o))', /untraced: #ff0080/],
                ['color: rgba(155, 48, 255, var(--o))', /untraced: #9b30ff/],
                ['color: hsl(300 90% calc(50% + 1%))', /untraced: hsl\(300 90% calc/]
            ];
            for (const [declaration, named] of forms) {
                const result = against(THEME, `a { color: #0d0d0d; ${declaration} }`);
                assert.equal(result.status, 4, `${declaration}: ${result.out}`);
                assert.match(result.out, named);
            }
            const declared = against(`${THEME} :root { --accent: navy; }`, 'a { background: linear-gradient(navy, #0d0d0d) }');
            assert.equal(declared.status, 0, declared.out);
            // A colour word in a design doc's prose vouches for nothing; only a written value does.
            const prose = run({ 'theme.css': THEME, 'design.md': 'Never use tomato for actions.', 'mockup.html': page('a { color: tomato }') }, [
                '--source=theme.css',
                '--source=design.md',
                'mockup.html'
            ]);
            assert.equal(prose.status, 4, prose.out);
            assert.match(prose.out, /untraced: tomato/);
            const spelled = against(':root { --a: oklch(62% 0.19 259) }', 'a { color: oklch(62% .19 259) }');
            assert.equal(spelled.status, 0, spelled.out);
        }
    },
    {
        name: 'TC-PVD-005 a mock-up that uses its tokens with fallbacks and font settings passes',
        fn: () => {
            const css = [
                ":root { --font-sans: 'Open Sans', sans-serif; --ink: #0d0d0d }",
                'a { color: var(--ink); background: #fbfbfa; font-family: var(--font-sans), Arial, sans-serif }',
                "b { font-family: var(--font-sans, 'Segoe UI'); font: 600 14px/1.5 var(--font-sans), Helvetica }",
                "c { --font-feature-settings: 'cv11'; --font-variant-numeric: tabular-nums }"
            ].join('\n');
            const html = `${page(css)}<p style="font-family: &quot;Open Sans&quot;, sans-serif; color: red-ish">x</p>`;
            const result = run({ 'theme.css': THEME, 'mockup.html': html }, ['--source=theme.css', 'mockup.html']);
            assert.equal(result.status, 0, result.out);
            const linked = against(THEME, "a { color: #0d0d0d; font-family: var(--font-sans), 'Segoe UI' }");
            assert.equal(linked.status, 0, linked.out);
            const undefinedToken = against(THEME, "a { color: #0d0d0d; font-family: var(--nope), 'Poppins' }");
            assert.equal(undefinedToken.status, 4, undefinedToken.out);
        }
    },
    {
        name: 'TC-PVD-005 one channel step of rounding passes and a near miss fails',
        fn: () => {
            const step = against(THEME, 'a { color: #3c3090 }');
            assert.equal(step.status, 0, step.out);
            const miss = against(THEME, 'a { color: #3d3191 }');
            assert.equal(miss.status, 4, miss.out);
            assert.match(miss.out, /untraced: #3d3191/);
        }
    },
    {
        name: 'TC-PVD-005 the canonical doc and the docs folder vouch and every prototype is checked',
        fn: () => {
            const config = {
                project: { name: 'fixture' },
                designSystem: { docsPath: 'docs/design', canonicalDoc: 'docs/brand.md', appMappings: [] }
            };
            const files = {
                'docs/project-config.json': JSON.stringify(config),
                'docs/brand.md': 'accent: #2f6b1f',
                'docs/design/tokens.md': 'ink: #6a5560',
                'one.html': page('a { color: #2f6b1f; border-color: #6a5560 }'),
                'two.html': page('a { color: #9b30ff }')
            };
            const configured = run(files, ['one.html']);
            assert.equal(configured.status, 0, configured.out);
            const both = run(files, ['one.html', 'two.html']);
            assert.equal(both.status, 4, both.out);
            assert.match(both.out, /untraced: #9b30ff/);
        }
    },
    {
        name: 'TC-PVD-005 a path typed in another case and a hyphenated word do not vouch',
        fn: () => {
            const files = { 'ui/theme.css': THEME, 'ui/mockup.html': page('a { color: #9b30ff }') };
            const recased = run(files, ['--source=ui', 'UI/mockup.html']);
            // A case-sensitive volume has no such file at all.
            assert.equal(recased.status, recased.caseInsensitive ? 4 : 2, recased.out);
            // Both sides of the word: `inter-component` and `.card-inter` are not the face Inter.
            for (const prose of ['/* keep inter-component spacing */', '.card-inter {}']) {
                const hyphen = against(`${THEME} ${prose}`, "a { color: #0d0d0d; font-family: 'Inter' }");
                assert.equal(hyphen.status, 4, `${prose}: ${hyphen.out}`);
                assert.match(hyphen.out, /untraced: Inter/);
            }
        }
    },
    {
        name: 'TC-PVD-005 a face is judged under any token name and a system stack counts as a choice',
        fn: () => {
            const theme = ":root { --ink: #0d0d0d; --sans: 'Open Sans', sans-serif }";
            const invented = [
                ":root { --body-face: 'Poppins' } a { font-family: var(--body-face) }",
                ":root { --sans: 'Poppins' } a { font-family: var(--sans) }",
                ":root { --b: var(--c); --c: 'Poppins' } a { font: 600 14px var(--b) }",
                ":root { --copy: 600 14px/1.5 'Poppins' } a { font: var(--copy) }",
                ":root { --d: 'Poppins' } a { font-family: var(--nope, var(--d)) }"
            ];
            for (const css of invented) {
                const result = against(theme, `a { color: #0d0d0d } ${css}`);
                assert.equal(result.status, 4, `${css}: ${result.out}`);
                assert.match(result.out, /untraced: Poppins/);
            }
            const tokens = ":root { --fs: clamp(1rem, 2vw, 2rem); --fw: bold; --lh: 1.5; --size: large; --face: 'Open Sans' }";
            const kept = against(theme, `${tokens} a { color: #0d0d0d; font: var(--fw) var(--fs)/var(--lh) var(--face) } b { font: var(--size) var(--face) }`);
            assert.equal(kept.status, 0, kept.out);
            const stack = 'a { color: #0d0d0d; font-family: system-ui, -apple-system, "Segoe UI", sans-serif }';
            const unnamed = against(theme, stack);
            assert.equal(unnamed.status, 4, unnamed.out);
            assert.match(unnamed.out, /untraced: system-ui/);
            const named = against(`${theme} body { font-family: system-ui }`, stack);
            assert.equal(named.status, 0, named.out);
            const loader = run(
                {
                    'theme.css': theme,
                    'font.ts': "import { Plus_Jakarta_Sans } from 'next/font/google';",
                    'mockup.html': page("a { color: #0d0d0d; font-family: 'Plus Jakarta Sans' }")
                },
                ['--source=theme.css', '--source=font.ts', 'mockup.html']
            );
            assert.equal(loader.status, 0, loader.out);
        }
    },
    {
        name: 'TC-PVD-005 a native theme is read with its alpha byte dropped',
        fn: () => {
            const check = (name, content, css) => run({ [name]: content, 'mockup.html': page(css) }, [`--source=${name}`, 'mockup.html']);
            const dart = check('theme.dart', 'const ink = Color(0xFF3B2F8F);', 'a { color: #3b2f8f }');
            assert.equal(dart.status, 0, dart.out);
            const colors = '<color name="brand">#FF3B2F8F</color><color name="soft">#F3CF</color>';
            const android = check('colors.xml', colors, 'a { color: #3b2f8f; background: #3cf }');
            assert.equal(android.status, 0, android.out);
            const shifted = check('colors.xml', colors, 'a { color: #ff3b2f }');
            assert.equal(shifted.status, 4, shifted.out);
        }
    },
    {
        name: 'TC-PVD-005 markup built by script and SVG text attributes are checked',
        fn: () => {
            const scripted = '<script>el.innerHTML = "<div style=\\"color: #9b30ff\\">";</script>';
            const inScript = run({ 'theme.css': THEME, 'mockup.html': scripted }, ['--source=theme.css', 'mockup.html']);
            assert.equal(inScript.status, 4, inScript.out);
            assert.match(inScript.out, /untraced: #9b30ff/);
            const svg = `<svg><text font-family="'Poppins', sans-serif" fill="#0d0d0d">x</text></svg>`;
            const inSvg = run({ 'theme.css': THEME, 'mockup.html': svg }, ['--source=theme.css', 'mockup.html']);
            assert.equal(inSvg.status, 4, inSvg.out);
            assert.match(inSvg.out, /untraced: Poppins/);
        }
    },
    {
        name: 'TC-PVD-006 the authority clause states the source order, what counts as read and who owns a value',
        skip: FRAMEWORK_SKIP,
        fn: () => {
            const read = (...parts) => fs.readFileSync(path.join(SKILLS, ...parts), 'utf8');
            const gate = read('shared', 'protocols', 'ux-journey-gate.md');
            assert.match(gate, /Source order/);
            assert.match(gate, /existing UI code[^\n]*even with no design doc/);
            assert.match(gate, /only when neither exists/);
            assert.match(gate, /Read means the values reached this context/);
            assert.match(gate, /role → value \(file:line\)/);
            assert.match(gate, /live token file or stylesheet owns each value/);
            assert.match(gate, /outranks all three/);
            assert.match(read('shared', 'default-visual-style.md'), /neither a design system nor existing UI/);
        }
    },
    {
        name: 'TC-PVD-006 planned work, exploration and the mock-up route keep the project style',
        skip: FRAMEWORK_SKIP,
        fn: () => {
            const read = (...parts) => fs.readFileSync(path.join(SKILLS, ...parts), 'utf8');
            const planned = read('workflow-planned-work', 'references', 'planned-work-core.md');
            assert.match(planned, /Project style first\./);
            assert.match(planned, /\(design system, else existing UI\)\. Framework default styles apply only to a product with neither/);
            const directions = read('work-item', 'references', 'mockup-explore-directions.md');
            assert.match(directions, /Not a pin by itself \(`VO-1`\): the project-authority rows below still decide each axis/);
            assert.match(directions, /new page in an existing product still has existing UI: colour and type are `ADOPTED`/);
            assert.match(read('design-spec', 'SKILL.md'), /no design system, existing UI or brief pins colour and type/);
            assert.match(
                read('ui-design', 'references', 'direction.md'),
                /neither a design system nor existing UI[^\n]*an unread design system does not leave it open/
            );
            assert.match(read('ui-design', 'references', 'explore', 'workflow.md'), /design system or existing UI pins ALL three axes/);
            assert.match(read('ui-design', 'SKILL.md'), /design system or existing UI pinning colour and type/);
            assert.match(read('work-item', 'references', 'mode-mockup.md'), /with a design system or existing UI, the owner is asked once/);
            assert.match(read('work-item', 'references', 'mockup-explore-directions.md'), /existing UI, design doc or not\) pins colour and type/);
            const mockup = read('work-item', 'references', 'mode-mockup.md');
            assert.match(mockup, /check-design-tokens\.cjs \[--source=/);
            assert.match(mockup, /holds on an axis recorded FREE, is never replaced/);
            assert.match(mockup, /AUTO-SELECTED` draft vouches for nothing/);
            assert.match(mockup, /Paths alone do not open Step 3d or Step 4/);
            assert.match(read('work-item', 'references', 'review-type-design.md'), /So does a record of paths with no `role → value \(file:line\)`/);
            assert.match(read('ui-design', 'SKILL.md'), /check-design-tokens\.cjs \[--source=/);
            assert.match(read('ui-design', 'references', 'mode-review.md'), /check-design-tokens\.cjs \[--source=/);
            assert.match(read('workflow-spec-to-mockup', 'SKILL.md'), /design system or existing UI pins colour and type/);
            const distinct = read('shared', 'protocols', 'design-distinctiveness-gate.md');
            assert.match(distinct, /product's existing UI/);
            assert.match(distinct, /live theme owns a value/);
        }
    }
];

module.exports = { name: 'design-token-check', tests };
