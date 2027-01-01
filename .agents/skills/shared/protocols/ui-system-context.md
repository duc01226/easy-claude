> **UI System Context** — Apply only to a user-interface surface; `.ts`, `.html`, `.scss`, or `.css` alone does not establish one.
>
> 1. Resolve applicable paths/conventions from `docs/project-config.json`, configured project-reference docs, accepted decisions, and code. Read only relevant frontend, styling, component, design, accessibility, or platform references.
> 2. Respect absent UI and explicit N/A. Require BEM, SCSS, tokens, component tiers, base classes, stores, API wrappers, or teardown helpers only when documented or demonstrated.
> 3. Follow configured/observed styling and component conventions. Use configured `componentSystem.layerClassification`; otherwise describe actual owners without imposing Common/Domain-Shared/Page tiers.
> 4. Before planning, implementing or changing frontend UI, find and read the current project's design system, tokens, shared components and UI controls plus related usage examples. Reuse/compose what fits the contract and platform; document the searched paths and any gap before adding a new control. Do not create shared bases/wrappers to satisfy a checklist.
> 5. Before choosing controls in a UI plan, design system, prototype, implementation or review, read `.claude/skills/shared/protocols/ui-ux-design-principles.md` and, for actions, `.claude/skills/shared/protocols/ui-action-density-gate.md`. Apply the action choices to the shared components and their narrowest supported layout.
>
> **Atomic Design — required for new UI projects.** Apply [Brad Frost’s five roles](https://atomicdesign.bradfrost.com/chapter-2/) to the interface, from a real journey down to the parts and back to a working screen. Classify by the UI foundation being created or maintained. Installing the framework in an existing app is brownfield. No interface in scope → N/A with reason.
>
> | Role | Responsibility | Example |
> | --- | --- | --- |
> | Atoms | Smallest meaningful controls or elements, styled with available tokens | Label, input, button |
> | Molecules | Elements performing one focused task together | Search form |
> | Organisms | Distinct sections composed from controls and groups | Header with search and navigation |
> | Templates | Layout and content slots independent of specific records | Results layout with header, filters and list slots |
> | Pages | Instances with representative content, state and behavior | Results for a query, including no matches |
>
> **Greenfield — BLOCKED without a composition map.** Before approving the initial UI architecture or plan, show all five roles on a representative journey in the existing component inventory or design plan. Name each responsibility, its owner, what it composes and where it is used. Distinguish proposed owners from verified sources. Carry the map into the scaffold and first UI slice. Verify the actual composition with representative content and a contrasting state before accepting that slice. A folder list alone cannot pass.
>
> **Brownfield — strongly recommend refactoring gaps.** Trace the changed path through real owners and callers. Equivalent local names and structures count. Treat missing separation, duplicated controls or page-specific behavior leaking into reusable parts as design debt even when customary. Cite the affected consumer and consequence, name the target owner and propose the smallest behavior-preserving migration with regression checks. Adopt it within authorized scope and leave broader work as an explicit recommendation. For a documented constraint, explain the trade-off and recommend a compatible migration or a decision to revisit. Legacy debt alone does not block unrelated work. Missing evidence is unverified, never proof of a defect.
>
> **Compose by responsibility.** Reuse the project’s vocabulary and boundaries. Roles can share a file or skip intermediate wrappers. Never require five folders, empty layers or a new library. Keep data loading and journey decisions out of generic controls. Test reusable behavior at its owner and the composed outcome in context. For a small change, show only the affected path. Record the map or gap alongside existing M6–M10 evidence without duplicating reports.
>
> **Responsive contract.** For each UI control, component and page kind, plan, build and review mobile, tablet and laptop modes. Use available space and input capabilities, including narrow containers and split windows. Record a platform exclusion only with project evidence. Identical behavior across modes is a valid mapping.
>
> - **Invariants.** Use one project-native public interface per purpose. Document value/default and state owner, inputs, variants, slots, events and payloads, validation, disabled/pending/error behavior, accessible name, semantics and keyboard interaction where applicable. Preserve task outcomes, permissions, reachable actions and user state (draft, selection, route, logical focus) across mode changes. Never submit or reset on resize.
> - **Adaptation.** Map each route to its shared layout and navigation owners. Shells own regions and scroll boundaries, controls adapt inside them. Derive navigation variants from one destination model. Record what wraps, moves or collapses and how it remains reachable. Reduce outer spacing before shrinking text or hit areas. Read `.claude/docs/atomic-ui-system.md` for worked mappings and mobile sizing guidance.
> - **Proof.** In the existing catalog or plan link owner → invariant → mode differences → test. Check controls in isolation and composed pages in each supported mode, on both sides of changed thresholds and through a live transition and back. Assert preserved state and exactly one effect per activation. Carry evidence or explicit gaps into review. Apply the greenfield and brownfield rules above.
>
> 6. For a web-app UI, also apply `SYNC:atomic-ui-system-gate` (tokens → atomic layers → registered layout shells/templates → thin pages; strongly recommended full system and reuse enforcement) and `SYNC:web-app-mobile-experience-gate` (PWA/manifest/service worker, state/data caches, background refresh/sync, mobile-native experience; strongly recommended for web apps). Both are evidence-gated and never impose absent frameworks or synthetic architecture.
>
> Config customization: `contextGroups[].rules`, `workflowPatterns`, `styling`, `componentSystem`, and configured reference docs.
