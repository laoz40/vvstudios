# Local Convex worktrees

Parallel git worktrees should each use an isolated local Convex deployment (stored under `.convex/local/default/`, gitignored) so concurrent agents do not overwrite each other's Convex functions, schema, or database state on the shared cloud dev deployment.

## Bootstrap a worktree

From the worktree root (after `bun install --frozen-lockfile`):

```bash
bun run worktree:setup
```

For T3 Code's `runOnWorktreeCreate` hook:

```bash
bun install --frozen-lockfile && bun run worktree:setup
```

What `worktree:setup` does:

1. Copies `.env.local` from `--source-env <path>`, `$T3CODE_PROJECT_ROOT/.env.local`, or the main git worktree's `.env.local`, stripping `CONVEX_DEPLOYMENT`, `VITE_CONVEX_URL`, `VITE_CONVEX_SITE_URL`, and `PORT` while preserving shared test API keys (Clerk, Stripe, Google, Resend, `VITE_FREE_TOUR_URL`, etc.).
2. Creates and selects a project-local Convex deployment (`bunx convex deployment create <team>:<project>:local --select`), or re-selects it (`bunx convex deployment select local`) if `.convex/local/default/config.json` already exists.
3. Syncs the server-side environment variables defined in [convex/envSchema.ts](../convex/envSchema.ts) from `.env.local` into the local deployment via stdin (`bunx convex env set --deployment local --force`), without writing secret temp files or printing secret values.
4. Pushes schema and functions once (`bunx convex dev --once`).

Optional flags:

- `--source-env <path>`: explicit path to the source `.env.local`.
- `--team <slug>` / `--project <slug>`: override team/project slugs if the source `CONVEX_DEPLOYMENT` line does not include `# team: ..., project: ...`.
- `--skip-convex`: only copy and strip `.env.local` without initializing or syncing Convex.

## Manual cloud dev workflow (Stripe webhooks and payment E2E)

Local Convex deployments listen on `127.0.0.1`, so Stripe cannot deliver signed checkout webhooks to them. When manually testing Stripe webhooks or full payment E2E flows, switch the worktree to the cloud dev deployment:

```bash
bunx convex deployment select dev
```

When finished, switch the worktree back to its isolated local deployment:

```bash
bunx convex deployment select local
```

Notes:

- `bunx convex dev --local` and `--cloud` are deprecated in `convex@1.51+`; always use `bunx convex deployment select local|dev`.
- `bun run verify --convex` scopes its running `convex dev` check to the current workspace (when using a `local:` deployment) or matching cloud `CONVEX_DEPLOYMENT`, so a `convex dev` process in another worktree does not block local verification.
