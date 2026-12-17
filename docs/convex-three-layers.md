# Convex architecture

Group code by feature under `convex/`. Feature paths determine API paths: `convex/packages/scheduling.ts` exposes `api.packages.scheduling.*`. Put cross-cutting code in `convex/shared/`.

## Session records

The `bookings` table stores [sessions](../GLOSSARY.md#sessions-and-packages) and their reservation lifecycle. Convex retains the existing table name because renaming it would require a migration and backfill.

### Package slots

A package stores the number of slots the customer buys. Linked bookings track which slots are in use. This lets a customer cancel an upcoming session and reuse its slot while staff keep the cancelled booking in the session history. A confirmed session still uses a slot if its confirmation email fails. See [package-capacity.ts](../src/domain/booking/package-capacity.ts).

### Checkout confirmation

After payment, Stripe sends a signed event to Convex. Convex verifies the event and runs the confirmation and email workflow for the session or package. The confirmation page reads the resulting status, so processing can finish if the customer closes the page while it loads. See [http.ts](../convex/http.ts) and [BookingCompletePage.tsx](../src/sites/studio/features/booking-complete/components/BookingCompletePage.tsx).

### Drive access after a contact edit

Drive sharing for session folders uses the email saved for the Drive client. This keeps a routine edit to a booking's contact email from changing who can access existing files. Staff can share the folder with the new address manually in Google Drive. See [folderSetupDecisions.ts](../convex/drive/lib/folderSetupDecisions.ts).

## Layer responsibilities

- **Handlers**: own validators, endpoint step order, and response conversion (`.match(tupleOk, tupleErr)`, or plain Convex page throwing `ConvexError` for paginated queries). Compose named service steps with `safeTry` and `yield*`; do not hide a multi-step endpoint behind one mega-workflow service.
- **Services**: compose lib operations and other services; each export owns one meaningful unit of work. Authorization services load identity and access, then delegate checks to lib. Inside `safeTry` generators, services may use flat `if`/`switch` for routing and early exits on a plain identifier or member check (`saved`, `!saved`, `plan.isReady`), `===`/`!==` against a literal or `undefined`, or a `switch` on a plain identifier or member discriminant with literal cases. Keep compound logic, comparisons, calls, and domain decisions in `lib/`, and do not nest `if`/`switch` (including `else if`).
- **Lib**: owns DB and external API operations, calculations, validation, domain decisions, and payload construction.

Keep simple argument objects, projections, and response literals inline. Preserve domain reason codes, recovery behavior, step order, and sequential or parallel execution.

Use `convex/shared/lib/result.ts`:
- `okOrThrow`: single Convex I/O promise (infrastructure failures throw).
- `fromConvexTuple`: calls to handlers returning Result tuples.
- `tryPromise`: external APIs, mapping expected failures to domain errors.

## Conventions

- Group related service operations by domain concept.
- Name modules for their work, without `Workflow` or redundant feature names.
- Use verb-first names for new service functions. Do not bulk-rename existing ones.
- Keep internal entrypoints in their feature folder, without `Internal` suffixes.
- Split services that select behavior based on the calling endpoint.
- Create external clients inside the operation that uses them, not via callback arguments.
- Infer return types unless an explicit `Result` type is needed to break circular inference.
