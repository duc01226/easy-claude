# Web-App Native Mobile Experience — PWA, Offline, State Caches and Background Sync

> Companion catalog for `SYNC:web-app-mobile-experience-gate` (`PM-1`–`PM-10`). The protocol owns the binding clauses; this document supplies the architecture blueprint, decision matrix, brownfield audit template and verification recipes. Examples name patterns and common options, not mandatory libraries — adopt the project's stack, supported browsers and accepted decisions first.

## Contents

- [Purpose and applicability](#purpose-and-applicability)
- [Recommended architecture baseline](#recommended-architecture-baseline)
- [1. Installable PWA shell](#1-installable-pwa-shell)
- [2. Service worker and cache policy](#2-service-worker-and-cache-policy)
- [3. UI state and data state stores](#3-ui-state-and-data-state-stores)
- [4. Background refresh and synchronization](#4-background-refresh-and-synchronization)
- [5. Mobile-native interaction and performance](#5-mobile-native-interaction-and-performance)
- [6. Security and cache isolation](#6-security-and-cache-isolation)
- [7. Release, versioning and observability](#7-release-versioning-and-observability)
- [8. Verification and proof](#8-verification-and-proof)
- [Greenfield decision and hand-off](#greenfield-decision-and-hand-off)
- [Brownfield audit and adoption](#brownfield-audit-and-adoption)
- [Anti-patterns](#anti-patterns)

## Purpose and applicability

Apply when the target is a browser-delivered application with user-facing UI — especially a mobile or repeat-use product where installability, offline resilience, fast resume and background freshness create native-app value. Static marketing/content pages with no app state may adopt the installable shell subset and record why offline app caches are unnecessary. Backend-only, CLI-only, native-only and library projects are `N/A` with evidence.

**Strong recommendation:** treat the full baseline below as the default architecture for a web app, decided in `/architecture --mode=design`, built by `/scaffold`, verified by `/architecture --mode=full`. On brownfield audits, report the gap as a prioritized advisory roadmap with owners — never as a silent rewrite.

## Recommended architecture baseline

The pieces work as one system:

```text
Web app (UI shell)
  ├─ App shell / routes / layout shells
  ├─ UI state store (preferences, filters, drafts, navigation state)
  ├─ Server/data cache (query cache, TTL, invalidation, optimistic mutations)
  ├─ Refresh & sync coordinator (focus/visibility/online, SW messages, locks)
  └─ Outbox / offline mutation queue (idempotency keys, retry, conflict state)
            │ register / postMessage / Background Sync / Push
            ▼
Service worker
  ├─ App-shell precache + per-route offline fallback
  ├─ Runtime cache strategies by resource class (versioned caches)
  ├─ Fetch allowlist; never caches auth/private/tenant-crossing responses
  ├─ Update lifecycle (waiting worker, prompt/activation, stale-client reload)
  └─ Optional Push / Background Sync / Periodic Background Sync / Background Fetch
            │
            ▼
Browser storage (Cache Storage, IndexedDB, localStorage only for small non-sensitive state)
```

## 1. Installable PWA shell

- **Manifest:** `name`, `short_name`, `icons` (192/512 and maskable), `start_url`, `scope`, `display: standalone` (or justified `fullscreen`/`minimal-ui`), `theme_color`, `background_color`, orientation only when the product needs it, `shortcuts`, `share_target`/`file_handlers`/protocol handlers only for real jobs.
- **Platform parity:** iOS meta icons/splash/status-bar equivalents; safe-area handling (`env(safe-area-inset-*)`), standalone viewport behavior, external-link handling, no browser-chrome assumptions.
- **Install affordance:** surface install where it helps (post-onboarding or settings), never blocking the main task; handle `beforeinstallprompt` where supported and an accessible fallback elsewhere.
- **Verification:** manifest validation, installable check, standalone launch on mobile viewport, offline reload, app icon/splash/theme check.

## 2. Service worker and cache policy

Use a maintained generator or framework integration (for example Workbox, Vite PWA, Next/PWA tooling, or the framework's native SW support) when it fits; custom service workers MUST still cover the lifecycle and cache table.

| Resource class | Default strategy | Rules |
| --- | --- | --- |
| App shell / navigation HTML | Network-first or stale-while-revalidate with offline fallback | Versioned; fall back to cached shell or dedicated offline route; never serve a broken shell silently |
| Hashed static assets (JS/CSS/fonts) | Cache-first, immutable | Precache critical assets; delete old versioned caches on activate |
| Images/media | Cache-first with size/entry bound or stale-while-revalidate | Cap entries/bytes; do not cache opaque/error responses as success |
| API reads (non-sensitive) | Stale-while-revalidate or network-first with TTL | Explicit TTL, dedupe, offline indicator, ETag/version support; cache key includes identity/tenant/role when data is scoped |
| API reads (sensitive/private) | Network-only or explicit private cache | Never share across users/tenants; wipe on logout/role change |
| Mutations / non-GET | Network-only + outbox replay | Never cache the request as a GET-style response; idempotency key and server dedupe |
| Auth/payment/PII endpoints | Bypass SW cache | Explicit fetch allowlist; SW scope restricted to app |

Lifecycle requirements: install precaches the shell; activate cleans old caches and claims clients only under the chosen policy; waiting updates show an update prompt or controlled activation with a coordinated reload; a failed update never bricks the app; `skipWaiting` is not used blindly while requests are in flight. Fetch handling uses an origin/route allowlist and respects server cache headers and auth state.

## 3. UI state and data state stores

- **Server/data state:** use a query/data-cache layer or documented equivalent — normalized keys, stale time/TTL, per-query invalidation, dedupe, retry/backoff with jitter, cancellation on navigation/unmount, optimistic updates with rollback, and conflict handling. Do not copy server data into a long-lived global store and hand-sync mutations.
- **Client/UI state:** keep local UI state near its owner; put only cross-route preferences (theme, locale, filters, view mode, drafts) in a persisted UI store. Version persisted schemas and migrate or reset safely; bound stored size and evict old entries; keep secrets/sensitive data out of unencrypted storage unless policy explicitly allows.
- **Cache freshness in UI:** show stale/offline/partial indicators, last-updated metadata and retry affordances. Every read from cache still respects authorization; logout, session expiry, role change or tenant switch wipes in-memory and persisted caches/stores.
- **Mutations:** optimistic UI only with a rollback/error state; offline writes enter an outbox with a stable client ID/idempotency key and a visible pending/failed/conflict state.

## 4. Background refresh and synchronization

- **Freshness budgets:** define per-data-class TTL/staleness and refresh triggers: initial load, navigation, route focus, window `focus`/`visibilitychange`, `online`/reconnect, service-worker message, push event, and optional `Periodic Background Sync`/`Background Fetch` only where supported and justified.
- **Coordinator:** one owner coordinates refresh and dedupes in-flight requests; coordinate across tabs/workers with `BroadcastChannel` and `Web Locks` (or documented equivalent) so one tab refreshes/replays; cancel on unmount; back off on failures; respect `Save-Data`/slow connections/visibility; no polling loop that fights browser throttling.
- **Service worker combination:** the SW serves cached reads (stale-while-revalidate), receives push/background-sync events, and notifies clients (`postMessage`) to invalidate/refetch affected queries; the app invalidates caches after mutations and on reconnect/update; SW and app never create duplicate state updates.
- **Offline mutations:** queue via Background Sync where available, otherwise replay on `online`, focus or app start. Server enforces idempotency (client key/operation id) and returns conflict state; client resolves with explicit policy (server wins/merge/retry), retry limits and user-visible failure. Do not replay destructive actions blindly.
- **Push/periodic features:** capability-detect; request permission in context with a clear value; degrade gracefully without support or permission; never make core tasks depend on push/periodic sync.

## 5. Mobile-native interaction and performance

Read [Responsive control and navigation contracts](./atomic-ui-system.md#responsive-control-and-navigation-contracts) when choosing spacing, type, targets and layout transitions across mobile, tablet and laptop modes.

- Mobile-first responsive layout: shell navigation appropriate to viewport (bottom nav/tab bar vs sidebar), safe-area insets, dynamic viewport units, no hover-only affordances, touch target/size per platform/WCAG baseline, thumb-reachable primary actions, predictable back/deep-link behavior, keyboard/input zoom and focus handling, pull-to-refresh only with accessible alternative.
- Motion: reduced-motion support; transitions that do not block input; skeleton/placeholder states that reserve space to avoid layout shift; optimistic task feedback; clear offline/loading/error/empty/success states.
- Performance budgets (p75 field metrics where available): Core Web Vitals (LCP, INP, CLS) plus route JS weight, image/font policy, third-party script count. Enforce via CI fitness function where tooling exists; measure on mobile device/network profile; route-level code splitting/lazy loading, optimized images/fonts, proper HTTP cache/CDN headers.
- Verify in real mobile viewport and installed/standalone mode, including notch/safe-area and orientation changes.

## 6. Security and cache isolation

- HTTPS/HSTS, CSP compatible with the service worker, least-privilege SW scope and fetch allowlist.
- No tokens, secrets, PII or tenant-crossing responses in shared caches; include user/tenant/permission dimensions in cache keys where scoped data is cached; wipe caches/stores on logout/session expiry/role/tenant change.
- Treat offline input as untrusted: validate/sanitize on replay, re-authenticate and re-authorize every replayed mutation server-side, use CSRF protection for cookie auth, idempotency/rate limiting on replay, and audit/log offline-originated writes.
- Document cache-poisoning/XSS/third-party-script risk and test unauthorized cached-read paths.

## 7. Release, versioning and observability

- Version assets and caches; atomic releases; rollback plan for bad service workers/clients; define update prompt/activation policy and forced refresh only when required.
- Emit privacy-safe telemetry for install/standalone usage, SW install/activate/update/failure, cache hit/miss/eviction, offline sessions, refresh/replay/conflict, and client errors; define SLO/alerts/owner.
- Persisted-state schema changes ship with migration/reset and compatibility window; document a runbook for stuck workers/update failures.

## 8. Verification and proof

Minimum applicable evidence:

1. Manifest/installability validation and standalone shell smoke check.
2. Service worker registration/update test; cache strategy tests (static, API, offline fallback, old-cache cleanup, bypass rules).
3. Offline E2E: load cached shell offline, offline navigation, offline read indicator, reconnect refresh.
4. Persisted store migration/eviction/logout-wipe tests; cache isolation tests for user/tenant.
5. Background refresh tests (visibility/online triggers, cross-tab coordination, dedupe); outbox replay tests (idempotency, duplicate delivery, conflict, failure/retry).
6. Mobile viewport/touch/safe-area check and performance budget check where tooling exists.
7. Production/staging update + rollback smoke where the deployment supports it.

If the configured runner cannot exercise service workers/offline on this environment, record `ENVIRONMENT-BLOCKED` with the exact missing capability and a manual/device verification step — static inspection is never proof.

## Greenfield decision and hand-off

Architecture `/architecture --mode=design` records the decision matrix and ADRs for hard-to-reverse choices:

| Decision | Evidence-backed recommendation | Owner |
| --- | --- | --- |
| PWA/installability scope | Full installable shell for web apps; lighter subset only with rationale | Architecture |
| Service worker generation/cache strategy | Maintained generator/framework support + explicit cache strategy table | Architecture + Scaffold |
| Data/UI store and persistence | Query cache layer + minimal persisted UI state; versioned storage | Architecture + Scaffold |
| Background refresh/outbox/conflict policy | Coordinator + idempotent outbox + explicit conflict resolution | Architecture + Scaffold |
| Mobile/performance budgets | Mobile-first shell + p75 Core Web Vitals/route budgets | Architecture + UI Design |
| Verification and observability | Test matrix + privacy-safe telemetry/runbook | Architecture + Harness |

`/scaffold` creates manifest/icons, SW setup + update/offline UI, cache policy table, query/data store + persisted UI store, refresh/sync coordinator + outbox, mobile shell/safe-area/performance budget hooks, observability hooks, and golden-path examples/tests. `/architecture --mode=full` verifies the foundation.

## Brownfield audit and adoption

Audit from repository evidence, not assumptions: manifest/SW/registration, cache code and headers, store/persistence, network/refresh layer, offline states, mobile/PWA tests, perf tooling, security/cache isolation. Emit the advisory **Web-App Native Experience Matrix**:

`capability | applicable? | present? | evidence (file:line/config) | priority | recommendation | owner | next step | revisit trigger`

Recommended adoption ladder (smallest independently valuable first):

1. App shell + manifest + SW registration + offline fallback + installability.
2. Cache policy table + server/data query cache + persisted UI state + logout wipe.
3. Refresh coordinator (visibility/online/focus) + offline outbox/idempotency/conflict.
4. Mobile shell/safe-area/touch + Core Web Vitals budgets + observability/update runbook.
5. Optional push/periodic background sync/background fetch only where a named job warrants them.

Advisory findings never change existing scores/verdicts; new/changed code that contradicts an adopted PWA/offline ADR or bypasses the established cache/store architecture is a normal review finding.

## Anti-patterns

- "Add PWA later": shipping a web app with no install/offline/data-cache design and then retrofitting service-worker caches, state persistence and conflict handling across every screen.
- Cache-everything service worker that caches auth/PII/tenant responses, ignores updates, or has no offline fallback.
- Server data mirrored into a global store and hand-synced; UI state mixed into the server query cache with no invalidation.
- Background polling loops, duplicate refresh across tabs, replaying mutations without idempotency/conflict handling.
- Desktop-only hover interactions, fixed pixel viewport assumptions, unbounded bundle/image payloads, no offline/loading/error states.
- Claiming "offline support" from a cached page shell without testing offline reads, mutations, update and logout-wipe paths.
