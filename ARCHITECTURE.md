# Architecture

Concise record of architectural decisions and rationale that are not obvious from reading the code alone. For domain terminology, see [GLOSSARY.md](./GLOSSARY.md). For Convex layer boundaries, session records, package capacity, checkout confirmation, and Drive sharing, see [docs/convex-three-layers.md](./docs/convex-three-layers.md).

## Site structure and future `/studio` route

The app keeps shared infrastructure at the top of `src/` and studio-specific code under `src/sites/studio/`. Routes, icons, SEO paths, Clerk redirects, and Vite prerendering read from `studioSite` in [src/config/sites.ts](./src/config/sites.ts), alongside a `parentSite` placeholder. Live routes remain at `/` today, and this indirection exists so VV Studios can move under `/studio/` later without rewriting links or auth redirects when a parent brand site takes `/`.

## Payments and billing

- **Webhook-only confirmation:** Upfront sessions, packages, and extra client revision rounds are finalized only when Stripe sends a verified webhook to [convex/http.ts](./convex/http.ts). Frontend return pages only display status so checkout still completes if a customer closes the tab.
- **Post-checkout charges use Stripe Invoices:** Additions to an already-paid session or package (such as extensions, add-ons, or Remote Podcast package adjustments) create Stripe Invoices rather than mutating paid checkout sessions.
- **Legacy pay-later records stay read-only:** Historical pay-later bookings retain read-only legacy invoice downloads (`customInvoices`) instead of migrating old billing data into Stripe.

## External calendar sync

Admin edits to confirmed sessions and client self-service reschedules update Google Calendar (with `sendUpdates: "all"`) *before* saving to Convex. A Calendar failure blocks the Convex write so the studio cannot double-book. If Convex fails after Calendar succeeds, the failure is logged rather than maintaining rollback or sync-audit state.

## Private customer links

Self-service reschedule (`/reschedule/`), package scheduling (`/package-schedule/`), and client revision (`/revisions/`) links use high-entropy random tokens. Convex stores only the one-way hash (`tokenHash`) and compares incoming tokens against the hash; raw tokens are never logged.

## Admin inbox, archive, and search

- **Archive is decoupled from editors:** Archiving removes completed or resolved sessions and packages from the admin Inbox while keeping them in All views. It does not hide active editing assignments from contractors in the editor dashboard.
- **Denormalized search blob:** `bookings` and `packages` maintain a `searchBlob` field and Convex search index (`search_admin_blob`, filtered by `archived`) with normalized phone formatting so admin search stays fast and server-side without scanning tables on the client.

## Related docs

- [docs/convex-three-layers.md](./docs/convex-three-layers.md): Convex feature layout, handler/service/lib boundaries, `bookings` table naming, package slot capacity, and Drive sharing behavior.
- [docs/convex-logging.md](./docs/convex-logging.md): Operational error logging rules.
- [docs/ci-convex-previews.md](./docs/ci-convex-previews.md): Per-PR Convex E2E previews and safety checks.
- [docs/local-convex-worktrees.md](./docs/local-convex-worktrees.md): Per-worktree local Convex bootstrap and switching to cloud dev for Stripe webhook testing.
