# Release Notes Skill

<!-- Hand-synced from .claude/config/release-notes-template.yaml — keep in step when YAML changes -->
<!-- No generator script exists; edit this file directly when commit_mapping or sections drift -->

Generate or update release notes for project features.

## Trigger Keywords

- "release notes", "release documentation"
- "add release note", "update release notes"
- "document changes", "PR summary"

## Input Sources

1. **PR Branch Comparison**: Compare changes between branches
2. **Feature Documentation**: Use feature docs as source
3. **User Instructions**: Manual feature investigation

## Output Location (Auto-Save)

The release note is saved automatically to `docs/release-notes/YYMMDD-{slug}.md`. Each release gets its own dated file; no aggregated log is written.

## Usage

`{spec-root}` below is the business spec root — default `docs/specs`; a `specRoots.business.path` entry in `docs/project-config.json` overrides the path.

```bash
/release-doc feature-name --source={spec-root}/{Bucket}/README.{Feature}.md
/release-doc order-export --compare=develop:main
/release-doc authentication --investigate
```

## Release Note Sections

- **Summary**: One paragraph end-user summary
- **New Features**: Entirely new capabilities
- **Improvements**: Enhancements to existing features
- **Bug Fixes**: Corrections of incorrect behavior
- **Breaking Changes**: Changes requiring user action
- **Technical Details**: Implementation info for developers
- **Related Documentation**: Links to feature docs, API refs

## HTML Presentation Contract

The default-on HTML release doc follows the canonical procedure in `references/html-release-report.md`:

- **Real screens first** — for a UI change, reuse verified `/e2e-demo` evidence or capture the running product as ordered story steps: where you start → what you do → what changed. A labelled mock-up is only a fallback with a recorded reason.
- **Two readers** — a non-technical product user and a junior developer new to the project. Write from a 30-second summary to deep detail, define every term, and add an example per highlight.
- **Layered reading** — sticky `Contents` with 30-second / 5-minute / full paths, a priority visualization when At a glance has highlights, why-it-matters / how-it-works / how-to-use per highlight, and a Terms & acronyms glossary.
- **Six blocking gates** — accuracy, fidelity, audience, visual clarity, real-screen evidence, comprehension.

## Commit Type Mapping

| Commit Type     | Category     |
| --------------- | ------------ |
| `feat`          | features     |
| `fix`           | fixes        |
| `refactor`      | improvements |
| `perf`          | improvements |
| `feature`       | features     |
| `infrastructure` | features     |
| `candidate_app` | fixes        |
| `growth`        | features     |
| `talents`       | features     |
| `surveys`       | features     |
| `insights`      | features     |
| `accounts`      | features     |

`docs`, `chore`, `style`, `test`, `ci`, `build`, `devtools` map to `null` (excluded from release notes).

## Guidelines

| Principle    | Practice                                    |
| ------------ | ------------------------------------------- |
| User-Focused | Write for end-users, not developers         |
| Concise      | One sentence per item                       |
| Categorized  | Group by type (features/fixes/improvements) |
| Linked       | Reference related documentation             |
| Dated        | Always include date in filename             |

## Integration

This skill integrates with:

- `.claude/skills/release-doc/lib/parse-commits.cjs` - Commit parser
- `.claude/skills/release-doc/lib/render-template.cjs` - Note renderer
- `.claude/config/release-notes-template.yaml` - Template source

---

_Template version: 1.0.0_
