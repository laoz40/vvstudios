# AGENTS.md

## Project

Podcast studio booking site and internal admin/editor dashboard.
Priorities: accessibility, fast first paint on marketing pages, SEO, mobile responsiveness, minimal skimmable UI copy.
Default to shadcn (`src/components/ui`) for UI primitives.

Read [GLOSSARY.md](./GLOSSARY.md) before naming domain concepts or writing customer/dashboard copy. See [ARCHITECTURE.md](./ARCHITECTURE.md) for cross-cutting architectural decisions.

## Behaviour

- Ask before making assumptions that change behavior, UX, or architecture.
- Do not run `build` unless asked.
- Do not start the dev server if one is already running.
- Do not start a long-running `convex dev`.

## Dashboard handbooks

- Update the relevant handbook in the same change whenever visible admin or editor dashboard UI or behavior changes (check both for shared changes): [Editor Handbook](./src/sites/studio/features/handbook/components/HandbookSections.tsx), [Admin Handbook](./src/sites/studio/features/handbook/components/AdminHandbookSections.tsx).
- Match dashboard labels, controls, and behavior in instructions and interactive previews; keep teaching cues as overlays separate from mock controls.

## Verify changes

- Skip checks for edits limited to documentation, comments or wording.
- During development, run `bun run verify:quick` after editing code, tests or configuration. When changing a user flow or fixing a bug, run the affected test directly while iterating.
- Before opening or updating a PR that changes code, tests or configuration, run `bun run verify` once on the final changes. Include the relevant `--e2e <flow>` per the verification skill and add `--convex` when Convex functions changed. Sync must finish before E2E. Reuse a passing run if the final tree and environment are unchanged.
- Read [verify-vvstudios](./.agents/skills/verify-vvstudios/SKILL.md) before creating a PR with functional changes, verifying browser behavior, or investigating failed CI.

## Code maintainability

- Restructure to remove complexity instead of adding bandaids; prefer deletion when refactoring.
- Every extraction must own real responsibility; avoid pass-through wrappers and factory helpers. Keep call hierarchies within three layers.
- Build the simplest thing that works. Ask before handling speculative edge cases or adding unnecessary DB schema fields.
- Check `production` before adding backwards compatibility, migrations, or backfills.
- Name functions for their exact action and side effects, and types/variables for the data they hold (e.g. `emailData`, not `Context`).
- Put pure calculations, formatting, draft transformations, and value checks in the nearest `lib/` file.

## React, Tailwind, and TypeScript

- React Compiler handles memoization; avoid manual `useMemo` and `useCallback` unless there is a specific need.
- Keep components focused on rendering and interactions; extract data fetching, reusable stateful logic, and external sync into hooks or modules.
- Prefer `useReducer` (passing `dispatch` directly) and explicit discriminated-union state machines over implicit boolean/optional flags.
- Prefer derived state and event handlers over `useEffect`; use effects only to synchronize with external systems.
- Loading states use an animated spinner icon and a concise label (`Saving`) without trailing ellipses.
- Parse boundary data once with Zod.

## Convex

- Read [docs/convex-three-layers.md](./docs/convex-three-layers.md) before implementing, debugging, or reviewing code under `convex/`.
- Read [docs/convex-logging.md](./docs/convex-logging.md) before adding or changing error logging under `convex/`.
- For data backfills or breaking schema migrations, use `@convex-dev/migrations` (already registered in `convex/convex.config.ts`) instead of ad-hoc paginated scripts.

## Testing

- Read [tests skill](./.agents/skills/tests/SKILL.md) before proposing, writing, or editing tests.
- Do not write new tests — including adding new `test()`/`it()` cases to existing test files — without explicit user approval; record candidates in [docs/test-proposals.md](./docs/test-proposals.md) and continue implementation.
