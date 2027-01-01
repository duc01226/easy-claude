# Atomic UI System — Tokens, Components, Layout Shells and Page Reuse

> Companion catalog for `SYNC:atomic-ui-system-gate` (`AU-1`–`AU-9`). The protocol owns the binding clauses; this document supplies the layer model, the pre-defined layout shell catalog, page composition recipe, enforcement options, greenfield hand-off and brownfield audit template. Project design-system docs, accepted ADRs and repository evidence outrank this catalog; examples are patterns, not mandatory frameworks.

## Contents

- [Purpose](#purpose)
- [Atomic layer model](#atomic-layer-model)
- [Pre-defined layout shells by page kind](#pre-defined-layout-shells-by-page-kind)
- [Responsive control and navigation contracts](#responsive-control-and-navigation-contracts)
- [Page composition recipe](#page-composition-recipe)
- [Design standard and reuse enforcement](#design-standard-and-reuse-enforcement)
- [Greenfield hand-off](#greenfield-hand-off)
- [Brownfield audit and migration](#brownfield-audit-and-migration)
- [Review checklist](#review-checklist)
- [Anti-patterns](#anti-patterns)

## Purpose

**Strong recommendation:** every product UI uses ONE atomic design system with a registered layout shell for every page kind, and every page is a thin composition of that catalog and its shell. This maximizes reuse, keeps navigation/headers/actions/states consistent, and makes a new page an assembly task rather than a new visual language. Brownfield projects keep their existing design system and migrate by ratchet — never create a second component library beside it.

Applicability: any user-facing UI surface (web, mobile, desktop or other platform). Backend-only, CLI/data/library work is `N/A` with evidence.

## Atomic layer model

| Layer | What it owns | Typical examples | Contract / evidence |
| --- | --- | --- | --- |
| **Design tokens** | Single source for visual decisions; semantic naming; themes and breakpoints | `--color-*`, `--space-*`, `--font-*`, radius, elevation, motion, z-index, breakpoints, safe-area tokens | Token source file(s), naming rules, theme/dark/high-contrast derivation, no raw literals in pages |
| **Atoms / primitives** | Smallest interchangeable controls; variants/sizes/states; accessibility per control | Button, IconButton, Input, Select, Checkbox, Radio, Switch, Text, Heading, Link, Icon, Badge, Avatar, Divider, Skeleton, Spinner | One owner; props/inputs, variants, states (default/hover/focus/active/disabled/loading/error), a11y, story/catalog entry |
| **Molecules** | Small groups of atoms solving one compact task | FormField, SearchBar, FieldGroup, Card, Stat, Tooltip, Popover, Menu, Toast, Alert, Dialog/Sheet, Tabs, Pagination, Breadcrumb, EmptyState, ErrorState | Composes atoms only; no page-specific business logic; catalog contract + usage |
| **Organisms** | Feature-scale blocks composed of molecules | AppHeader, Sidebar, BottomNav, PageHeader, FilterBar, DataTable, Form, Modal, CommandMenu, NotificationCenter, FileUploader, ChartPanel | Owns complex interaction/local state; exposes slots/config; tested states/keyboard behavior |
| **Templates / layout shells** | Page frame and regions; responsive/state/loading/error/offline slots; page-type contract | Auth shell, App shell, Dashboard, Collection/List, Detail, Form/Edit, Settings, Search/Results, Profile, Error/Offline, Onboarding | Named shell per page kind; region map; responsive behavior; loading/empty/error/offline slots; route→shell mapping |
| **Pages** | Route + data/state adapter + content/config only; must use a registered shell and shared components | Dashboard page, Order detail page, Settings page, Sign-in page | Thin composition; no bespoke chrome/controls/styles; references shell ID + catalog entries |

**Brownfield rule:** map existing components to these roles using the project's own names and folder conventions if it already has tiers. Do not force a new tier taxonomy where the project has a working design system; fill gaps at the owning layer.

## Pre-defined layout shells by page kind

Define the library in the design-system docs/code and map every route to one shell. Add shells only when the product has that page kind; `N/A` the rest with evidence. Every shell defines: purpose, regions, slot/content contract, responsive behavior at each breakpoint, state slots (loading/empty/error/offline/partial/forbidden/not-found), padding/density/max-width/grid, heading/landmark order, focus/accessibility and safe-area/standalone behavior (when web/PWA).

| Page kind | Shell / template | Required regions and behavior |
| --- | --- | --- |
| Authentication | Auth shell | Centered/split brand + form card (or mobile single-column), title/subtitle, form slot, error/loading/submitting states, alternate auth link slot, safe-area & keyboard handling, no app chrome |
| Onboarding / setup | Onboarding shell | Progress/step indicator slot, title/help, content/form slot, primary/secondary action bar, skip/back behavior, resume state |
| Home / dashboard | App shell + Dashboard template | App chrome/nav (responsive sidebar/bottom nav), page header title/actions, summary/metrics region, primary content grid, optional aside, empty/first-run and loading/error/offline states |
| Collection / list / table | App shell + Collection template | Page header + primary create action, filter/search toolbar slot, view switcher (list/table/grid), pagination/infinite-scroll footer, bulk action bar, row/card actions at content edge, empty/loading/error/offline states, responsive row→card behavior |
| Detail / record | App shell + Detail template | Header with back/breadcrumb, record title/status/metadata, primary/secondary actions (one filled primary), main content/sections, optional aside/related panel, loading/not-found/forbidden/error states, tab/anchor slots |
| Create / edit form | App shell + Form template | Page header with back/cancel, form container with max width and grouped sections, field validation summary, sticky/fixed action bar (save primary, cancel/delete secondary), dirty/unsaved guard, submitting/success/error states, mobile keyboard/safe-area behavior |
| Settings / preferences | App shell + Settings template | Section navigation (tabs/side list on desktop, stacked/groups on mobile), section header/description, setting rows/cards, save/auto-save affordance, per-section loading/error/read-only states |
| Search / results | App shell + Search template | Prominent search input (debounced, clearable, accessible), filter chips/panel, result summary/sort, results list/grid with empty-query/empty-result/loading/error/offline states, URL state/deep link |
| Profile / account | App shell + Profile template | Identity header (avatar/name/role), action slot, tabs/sections for details/activity/preferences, edit entry, loading/error/not-found states |
| Notifications / inbox | App shell + Inbox template | Header + mark-all action, filter/tabs, item list with unread/read/empty/loading/error states, detail pane or route on mobile |
| Error / offline / forbidden / not found | App shell or minimal shell | Clear message, recovery action(s) (retry/home/sign-in), support/reference ID where safe, consistent branding, no dead end |
| Empty / first-run | In-app empty slot or shell | Purposeful illustration/icon (not decorative clutter), explanation, one primary next action, secondary learn-more |
| Content / marketing page | Marketing/content shell (when in scope) | Header/nav, hero, content sections, footer, responsive reflow, no app state if static |

If a page genuinely needs a new kind, define ONE new named shell/template with its regions/states/responsive behavior in the design system, map the route, and reuse it for future pages of that kind. Never build an unnamed page shell inline.

## Responsive control and navigation contracts

Read `.claude/skills/shared/protocols/ui-system-context.md` when defining or checking invariants. Add the following mapping to the project's existing catalog. Use the width available to the content. A tablet in split view may use the mobile layout, and a narrow panel may stay compact inside a laptop shell. Choose thresholds where real content stops fitting, then test immediately below, at and above each boundary.

| Shared owner | Mobile / compact | Tablet / intermediate | Laptop / wide | Invariant |
| --- | --- | --- | --- | --- |
| App navigation | Short bottom bar with labeled overflow or drawer | Rail if labels and targets fit, otherwise drawer | Sidebar or header | Same permitted destination IDs, names, links, current route and back behavior |
| Collection and detail | Stack list and routed detail | Reveal a second pane only when both fit | List and detail side by side | Selection, filters, sort, actions and return position survive |
| Form layout | One column, actions clear of keyboard | Pair short related fields when reading order holds | Bound line length, optional help aside | Labels, values, errors, focus order and submission outcome |
| Dialog | Full screen or sheet | Constrained dialog | Constrained dialog | Name, modality, dismiss policy, draft and focus return |

**Example interface.** A selection control accepts a labeled set of stable option IDs, selected ID, disabled state and validation message. It emits one change carrying the new ID on user selection. Its caller owns the selected ID. A sheet and an inline list can present that same contract. Opening, rotating, dismissing or resizing emits no change. Keep only the active presentation in the tab order and accessibility tree. Use native semantics appropriate to each presentation.

**Shared layout.** A page supplies a title, content, actions and any optional secondary region to the registered shell. One navigation component consumes destinations (ID, label, target and visibility), active ID and a navigation callback. Keep authorization at the protected operation. Reflow must neither push history nor multiply listeners. Restore focus to the equivalent trigger if a menu disappears. See [Android adaptive navigation](https://developer.android.com/develop/ui/compose/layouts/adaptive/build-adaptive-navigation) for an example of varying navigation by window size.

**Verification example.** Start a draft from a filtered list, trigger validation, switch modes twice with the keyboard open where supported, correct and save once, then go back. Assert the error stayed associated, the value survived, one save occurred and the filtered list returned. Include long translations, zoom, keyboard and touch. Record actual sizes, input, state and observed results. Emulation alone cannot establish device keyboard or safe-area behavior.

### Mobile web sizing and interaction

Read [responsive web design basics](https://web.dev/articles/responsive-web-design-basics) for viewport setup and [GOV.UK spacing](https://design-system.service.gov.uk/styles/spacing/) for the distinction between responsive and fixed spacing. Start with these illustrative semantic tokens only where the project has no established scale. They are design starting points, never pass thresholds.

| Token | Mobile | Tablet | Laptop |
| --- | --- | --- | --- |
| Page gutter | 1rem | 1.5rem | 2rem |
| Section gap | 1.25rem | 1.5rem | 2rem |
| Related control gap | 0.5rem | 0.5rem | 0.5rem |
| Body and input text | 1rem | 1rem | 1rem |
| Page title | 1.5rem | 1.75rem | 2rem |

- Keep the user's default font scale and zoom. Start body line height around 1.5, let labels wrap and let rows grow. Reclaim decorative whitespace first. Preserve grouping and breathing room around competing actions.
- On the web, check [200% text resize](https://www.w3.org/WAI/WCAG22/Understanding/resize-text.html) and [reflow](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html) at 320 CSS px width for vertically scrolling content. Keep necessary two-dimensional scrolling local to content such as a complex data table.
- Aim for generous touch areas such as 44 × 44 CSS px. [WCAG 2.2 AA target size](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) requires 24 × 24 CSS px or a specific exception such as sufficient spacing. Verify the actual hit box and document any exception. Use platform units and guidance for native apps.
- Respect browser chrome, safe areas and the on-screen keyboard. Keep focused fields, feedback and submit actions reachable. Use suitable input types and autofill, visible pressed and pending feedback, and alternatives to swipes and hover. Preserve browser Back, deep links and scrolling. These checks also apply to ordinary browser tabs without a service worker.

## Page composition recipe

```text
Route (URL + auth/role guard + data loading boundary)
  └─ Layout Shell (chrome, nav, page frame, responsive behavior, state slots)
       ├─ PageHeader (title, breadcrumb, primary/secondary actions)
       ├─ Feature Block / Organism(s) (DataTable, Form, DetailSections, FilterBar…)
       └─ State view (Loading / Empty / Error / Offline / Forbidden / NotFound)
```

Pages own: route params, data fetching/query hooks, permission checks, mapping data to feature-block props, page-specific copy/configuration and analytics events. Shells/components own: layout, spacing, typography, colors, responsive behavior, interaction/action styling, loading/empty/error/offline presentation, accessibility semantics and reusable behavior. A page MUST NOT:

- create its own header/nav/page padding or grid when a shell exists;
- re-style a catalog component locally instead of adding a variant/extension at its owner;
- copy markup/styles of another page; extract a shared organism/molecule instead;
- hardcode color/spacing/type/radius/shadow values instead of tokens;
- redesign loading/empty/error/offline states when the template already provides them.

## Design standard and reuse enforcement

Record the standard in project docs (design-system README + configured UI/styling/frontend reference docs) and enforce the machine-checkable parts:

| Concern | Documented standard | Mechanical / review enforcement |
| --- | --- | --- |
| Tokens | Token source, semantic names, themes/breakpoints/safe-area | Style lint banning raw color/spacing values; design-token check; review of component/page code |
| Components | Catalog + ownership + contracts + variants/states | Import boundaries (pages import shared components only); duplicate-component detector or inventory check; story/catalog coverage; UI review `M10` |
| Layout shells | Shell library, regions, states, route→shell map | Route audit/tests asserting every route renders a registered shell; review check for bespoke page layouts |
| Pages | Composition recipe, allowed page-owned files | Structural/lint check limiting page files to shell+shared-component composition; template/code generator for new pages; review check |
| States/responsive/a11y | Standard state components and responsive behavior per shell | Visual/E2E/snapshot checks at key breakpoints; accessibility checks; review checklist |
| Catalog/docs | Living catalog (Storybook/design-system doc/inventory) with owner | Catalog freshness check in CI where supported; docs review |

Where a mechanical check is not feasible, name the review owner and manual check; do not claim enforcement that does not exist.

## Greenfield hand-off

1. `/architecture --mode=design` decides tokens, atomic layers/catalogs, component/styling approach, the layout shell library and page-kind map, responsive/mobile rules, documentation/catalog strategy and enforcement; records ADRs for hard-to-reverse choices.
2. `/scaffold` creates tokens, primitives, core molecules/organisms, layout shells with regions/states/responsive behavior, route→shell map, page golden-path examples (one per core page kind), catalog/docs and enforcement checks.
3. `/architecture --mode=full` foundation review verifies every planned page kind has a shell, examples use the catalog, and reuse/enforcement is wired.
4. `/ui-design` and `/work-item --mode=mockup` ship the design-system page with layout shells/templates and pages built only from them.
5. `/plan` orders shared tokens/components/shells before screens; `/feature-implement` builds or confirms shared owners before pages.

## Brownfield audit and migration

Inventory from repository evidence: routes/pages, layout wrappers/shells, component folder/tiers, tokens/styles, repeated markup/classes, duplicated components, page-level overrides, catalog/docs, existing checks. Map pages to nearest shells/kinds and emit the advisory **Atomic UI System & Layout Shell Matrix**:

`layer_or_page_kind | expected | present? | evidence (file:line) | reuse/consistency gap | priority | recommendation | owner | next step | revisit trigger`

Include rows for tokens, atoms/primitives, molecules, organisms, each observed page kind/shell, page→shell mapping coverage, duplicate/one-off components, overrides/raw styles, state/responsive/a11y consistency, catalog/docs and enforcement.

Adoption ladder (smallest independently valuable first):

1. Document tokens + component inventory and define the shell library for the top page kinds; map routes to shells.
2. Extract the highest-duplication controls/states into shared molecules/organisms; replace copies on touched pages.
3. Enforce new/changed pages through shell + catalog; add route→shell and duplicate/raw-style checks.
4. Migrate legacy pages by journey/traffic group; remove duplicate shells/components as they reach zero usage.
5. Add catalog/docs freshness and component/shell contract tests.

Advisory findings never mutate scores/verdicts; new/changed pages that violate the adopted standard are review findings (`AU-6`). Do not split into a parallel design system; extend the existing owners.

## Review checklist

- `AU-1`: atomic layers/catalog documented, each entry has one owner/contract; duplicates flagged.
- `AU-2`: tokens only; no raw style literals or page-level overrides of catalog controls.
- `AU-3`: every page kind maps to a named layout shell with regions/states/responsive rules; no bespoke page shell.
- `AU-4`: pages are thin compositions; reuse before create; no copy-pasted pages/controls.
- `AU-5`: shell owns states/accessibility/responsive/mobile-safe-area behavior; consistent everywhere.
- `AU-6`: design standard documented and enforced where tooling supports; new violations flagged.
- `AU-7`: greenfield design/scaffold/foundation review handed off and verified.
- `AU-8`: brownfield inventory + ratchet migration plan with owners; existing system preserved.
- `AU-9`: advisory audit matrix emitted with priorities/next steps/owners.

## Anti-patterns

- Every page builds its own header/sidebar/grid/loading/error markup instead of using a shell.
- A "design system" that is only tokens, or only a component library with no page shells/templates.
- Page-local CSS overriding shared component styles; raw hex/pixel values copied from a mockup.
- Copy-pasting a page to create a new one; near-duplicate cards/tables/forms with small differences.
- Adding a second component library beside the existing one during a brownfield migration.
- Designing shells on paper with no route→shell mapping or enforcement, so pages drift immediately.
- Ignoring mobile/standalone safe-area, touch, loading/offline/empty/error states in the shell contract.
