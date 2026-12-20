# Test proposals

Candidates for periodic user review. Entries are proposals, not approval to write tests. The user chooses which items to implement.

Use a short descriptive heading for each distinct failure:

```markdown
### <Short descriptive heading>

- Behavior: <application behavior protected and observable outcome>.
- Regression: <realistic failure the test would catch>.
- Risk: <1–10 consequence score and brief justification; score impact, not likelihood>.
- Gap: <why existing coverage is insufficient; identify relevant tests or state that none exist>.
- Level: <simplest effective test level and why; for unit or integration tests, explain why E2E cannot adequately or practically verify the behavior>.
```

E2E is the default. Proposals do not authorize new tests or new test levels. For a proposed rewrite or removal, name the existing test, explain its defect or implementation coupling, and identify meaningful coverage to preserve.

Check for an equivalent proposal before adding an entry. Keep unapproved entries pending. Remove a proposal after the user approves it and the approved change is completed.

## Pending proposals

### Keep JSX conditional lint diagnostics precise

- Behavior. Lint flags JSX and null ternaries with boolean conditions, ternary arms with multiple conditional children, and numeric `&&` guards that can render zero or NaN. It accepts numeric conditions with a null fallback, boolean comparisons, and short text choices.
- Regression. A check could miss a numeric guard inferred through an alias or union type, or flag a numeric expression in a callback that React never renders. A check could also miss stacked branches when a child uses `&&`.
- Risk. 3 of 10. Incorrect diagnostics could produce stray text in the UI or push contributors to rewrite working code.
- Gap. Existing lint rule tests do not cover the JSX checks.
- Level. Exercise the JSX rules through Oxlint's rule tester and run the numeric guard check against a small TypeScript project. A browser flow cannot tell whether a source pattern produces a lint diagnostic.

### Keep branching DOM event handlers out of JSX

- Behavior. Oxlint flags inline React DOM event handlers with an if, switch, or conditional action. It accepts handler references, one-call handlers, ternaries that select an argument, and branching logic in nested callbacks.
- Regression. A change could expand the rule to unrelated callback props or flag an argument ternary, causing contributors to extract handlers even when JSX already makes their behavior clear.
- Risk. 2 of 10. Incorrect diagnostics add work and can prompt risky changes to captured values.
- Gap. The existing lint rule tests do not cover inline JSX event handlers.
- Level. Exercise the rule through Oxlint's rule tester. A browser flow cannot verify lint diagnostics.

### Accept longer names and punctuation at checkout

- Behavior: session and package checkout accept full names up to 100 characters and account names up to 200 characters, including curly apostrophes, digits, and ampersands. Blank and over-limit names show validation errors.
- Regression: restrictive validation prevents customers with legitimate names from booking.
- Risk: 5/10. Affected customers cannot reach payment.
- Gap: the session and package checkout flows in `e2e/book.spec.ts` do not exercise these names or limits.
- Level: E2E through the existing checkout form.

### Keep the assignment dialog scrollable

- Behavior: with long admin notes, scroll inside the assignment dialog to reach confirmation. Scrolling over the backdrop leaves the page in place, including when the dialog opens during smooth scrolling or another dialog remains open.
- Regression: overflowing notes hide confirmation or the page moves behind the dialog.
- Risk: 4/10. Admins may be unable to finish an assignment.
- Gap: the dashboard auth check does not exercise dialog overflow or wheel handling.
- Level: E2E to observe wheel handling and scroll positions in the browser.

### Search the full handbook

- Behavior: typing guide text opens the first matching section, scrolls to the first occurrence, and highlights the phrase. Choosing another result highlights the phrase in that guide. Clearing the search restores the section list and removes the highlights. Switching handbooks resets the search and uses the other handbook's guides.
- Regression: search checks only the open guide, opens a section without showing the match, or shows stale highlights after clearing the search or switching handbooks.
- Risk: 2/10. Staff have to browse the handbook manually to find the instructions.
- Gap: no existing tests exercise handbook search.
- Level: E2E in the handbook dialog, where the result list and opened section are visible.

### Keep exact calendar times when offering package sessions

- Behavior: the package scheduling picker hides a slot when a calendar event's buffer extends a few seconds past the slot's start. It offers the slot when the buffer ends exactly at the start.
- Regression: dropping seconds from a busy period lets the picker offer a slot that Convex rejects, even when calendar availability hasn't changed.
- Risk: 4/10. The customer has to choose a new time after a failed scheduling attempt.
- Gap: `e2e/package-payment.spec.ts` schedules a package session but does not set up an event that ends partway through a minute.
- Level: extend the package scheduling journey with a controlled calendar event and check which slots the picker offers.

### Invalidate stale booking and reschedule selections

- Behavior: after a customer selects a slot, advancing the clock past its lead-time cutoff or refreshing availability to mark it busy clears the selected time. Rescheduling cannot proceed with that stale slot, including from an already-open confirmation dialog. Browsing another calendar month does not clear a valid selection, and pending availability does not erase it.
- Regression: the available-times list updates while an old selection still enables submission, or a loading state is mistaken for a fully booked date.
- Risk: 5/10. Customers can attempt unavailable times and encounter failed booking changes, though the backend still validates the requested slot.
- Gap: `e2e/session-reschedule.spec.ts` covers a successful immediate reschedule, and `e2e/book.spec.ts` covers booking smoke behavior. Neither exercises clock advancement or availability refresh after selecting a slot.
- Level: extend the existing E2E journeys with controlled browser clock advancement and observable selection, submit-button, and confirmation behavior. No separate unit tests are needed.

### Detect Convex dependency lint bypasses

- Behavior: `checkConvexLayers` reports reversed layer dependencies and misplaced endpoint registration through aliases, barrels, namespace exports, dynamic imports, and registrar aliases, while allowing type-only imports and generated API references.
- Regression: a renamed import or re-export hides an architectural violation from the dependency check.
- Risk: 4/10. Undetected violations weaken maintainability and enforcement of backend boundaries, but do not themselves demonstrate customer data loss or incorrect charges.
- Gap: existing Oxlint handler-import and service-re-export cases cover direct imports and simple exports only. No existing cases exercise the standalone dependency check or resolved provenance through these bypasses.
- Level: unit tests of the dependency check with representative source inputs. Browser E2E cannot verify source-level lint diagnostics or distinguish allowed imports from forbidden dependencies.

### Preserve delivery permissions and admin-review notifications

- Behavior: an editor without client-send permission can request admin review and trigger its notification but cannot email the client. An enabled editor can deliver directly without an admin notification. Repeating the review status does not send another notification.
- Regression: permission routing blocks a legitimate review request, notifies the admin after direct delivery, or sends duplicate review notifications.
- Risk: 6/10. Editors can be blocked from handing off work, and incorrect or repeated notifications can disrupt studio review and delivery.
- Gap: the approved correction in `convex/tests/deliverablesEmail.test.ts` permits review without client-send permission while preserving direct-send and completed-status denial. Admin notification scheduling and repeat-review deduplication remain uncovered. Do not restore redundant Drive-link variants or helper-only tests.
- Level: extend existing Convex endpoint integration coverage through the delivery action and status mutation, with external email transport stubbed. UI-only E2E cannot reliably establish the absence of duplicate external notifications without observing email delivery outside the app.

### Deliver purchased edits independently

- Behavior: new and legacy assignments with repeated edit and Clip Volume Pack units show one edit per unit. The arrow controls move each edit through Downloading, Editing and Uploading. Entering Downloading opens the session's Drive folders. A failed client email leaves the selected edit available for retry. A successful email marks just that edit Sent, and an editor cannot repeat the initial send. A legacy editor with client-send permission can send each edit to Studio review for admin delivery. Retrying rollout preserves the created edits and leaves completed sessions in History.
- Regression: a missing or duplicate edit, a skipped status or missing Drive dialog, a retry blocked after an email failure, delivery recorded against another edit or package session, or a legacy edit that bypasses studio review.
- Risk: 8/10. An edit may never reach the client, or a client may be told that the wrong edit is ready.
- Gap: existing editor dashboard and deliverables email coverage exercises the session-level flow.
- Level: E2E through assignment and both editor permission paths with controlled studio and client inboxes. Keep the failure and duplicate-send checks at the email boundary if the provider cannot reproduce those conditions reliably from the browser.

### Finish an editor handoff from the admin dashboard

- Behavior: an editor without client-send permission hands off one edit. The admin sees the review count, sends that edit, and can send another edit before its editor updates the status. The last delivery completes the session. A resend is available in All sessions, and a failed resend preserves the earlier delivery.
- Regression: an editor can bypass studio review, an admin is blocked by a stale status, a send marks the wrong edit as delivered, or a failed resend erases the prior delivery.
- Risk: 8/10. Delivery can be blocked or recorded against the wrong customer work.
- Gap: the independent edit proposal covers editor controls and delivery. Existing coverage does not exercise the admin's send override, session completion, or resend.
- Level: E2E with a controlled studio and client inbox and a simulated email failure for the resend.

### Number Drive folders using confirmed bookings only

- Behavior: confirmed client and package sessions receive folder numbers `1` and `2` in date order despite earlier unpaid, expired, abandoned, or failed booking attempts.
- Regression: unconfirmed attempts inflate the first real session's folder prefix.
- Risk: 3/10. Incorrect numbering confuses clients and staff organizing session files, but does not itself lose files or bookings.
- Gap: existing Drive allocation tests cover date order, email linking, and cancellation cleanup, but not earlier unconfirmed attempts. Static checks cannot detect an incorrect prefix.
- Level: extend existing Convex integration coverage through `internal.sessions.drive.allocateClientSessionNumber` and `internal.sessions.drive.allocatePackageSessionNumber`. The folder-numbering result belongs to an external Drive workflow; verifying every failed-booking variant through browser checkout and live Drive would be impractical.

### Preserve combined editing and clip selections

- Behavior: a booking and a subsequent admin session edit retain Rough Cut, Complete Edit, Clip Volume Pack, and Handcrafted Clips at different quantities, and the invoice charges each selected quantity.
- Regression: selecting or saving a second service silently discards another service or its quantity, leaving the booking and invoice incomplete.
- Risk: 7/10. Missing selections can produce incorrect charges and leave customers without purchased editing services.
- Gap: existing pricing cases cover individual editing selections, but not combined selections surviving booking validation and admin editing. Static checks cannot detect silent deselection.
- Level: E2E, preferably extending an existing booking and admin-edit journey. Select the services through the UI, read back the saved selections after each save, and verify the resulting invoice quantities and charges through the UI.

### Notify editors when an assignment restarts

- Behavior: restarting editing after a prior sent assignment restores the session to `to_edit`, saves the new due date, and sends an assignment email with that date and a distinct idempotency key.
- Regression: the prior assignment email suppresses the next round's notification, leaving the editor unaware of more work.
- Risk: 6/10. Missed assignments can delay editing and cause delivery deadlines to be missed.
- Gap: current Drive tests cover initial assignment and stale email results, but not a new delivery round after a sent notification. Static checks cannot detect email-provider deduplication.
- Level: extend existing Convex integration coverage through `api.sessions.admin.restartSessionEditing` and the scheduled editor access job, with external email transport stubbed. Browser E2E cannot adequately verify provider deduplication or the outgoing idempotency key through app UI alone.

### Browse all active and retired contractors

- Behavior: admins can browse every contractor matching the selected status, without omissions, duplicates, or contractors from the other status, even when the mixed roster exceeds 200 profiles.
- Regression: retired profiles consume an unfiltered limit and hide active editors, or pagination skips matching contractors.
- Risk: 5/10. Missing editors can prevent admins from finding available staff and assigning work.
- Gap: the existing retirement test checks access changes and workload, but not capped roster reads or pagination. Static checks cannot detect missing records.
- Level: E2E through the contractor roster and its status filters. A mixed roster exceeding 200 profiles must be created through the UI, so the setup cost should be considered during approval rather than bypassed with backend seeding.

### Deliver revision-eligible edits and submit free revisions through the private link

- Behavior: eligible editor and admin edit deliveries mint or reuse one session-scoped private revision token, include the revision link, timestamp format, allowance, $50 AUD incl. GST price, and 5-extra-revision cap in the delivery email, and start a two-business-day Sydney revision window. The `/revisions/$token` page shows each purchased edit as its own card (`Editing in progress` including studio review, `Request changes by [date]`, `Free`, or `Closed`), prior submitted revisions collapsed by default, and the Drive assets folder link while rejecting invalid tokens and legacy deliveries. Submitting a valid free revision consumes one free revision, transitions the edit to `Revision requested` (protected from initial-delivery dashboard overwrites), sets `booking.editStatus` to `editing`, and emails the assigned active editor (or falls back to the studio address if none is assigned) while recording `notificationEmailStatus`.
- Regression: leaking another session's edits, minting a new token on a second edit delivery and breaking earlier email links, exposing revision links or windows on legacy or pre-rollout deliveries, accepting invalid timestamps/missing clip numbers/exhausted or expired submissions, clobbering `revision_requested` via initial-delivery controls, or failing to notify the editor (or studio fallback).
- Risk: 8/10. A broken or mis-scoped private link can expose another client's session, lock a client out of included revisions, or lose submitted client changes.
- Gap: `convex/tests/deliverablesEmail.test.ts` covers session-level delivery permissions and email failures only; no existing tests cover private revision tokens, revision windows, public token lookup, free revision submission, or editor notification emails.
- Level: E2E through staff edit delivery, the `/revisions/$token` submission flow, and dashboard status visibility, supplemented by Convex endpoint integration checks for legacy/expired/exhausted rejection, token reuse across deliveries, editor-to-studio fallback email routing, and Sydney weekend/DST window boundaries where browser clock control is impractical.

### Deliver open revision rounds, hand off for studio review, and auto-complete after review windows close

- Behavior: an assigned approved editor can deliver one open revision round while leaving another open round active with its own due date, or bundle multiple open rounds in a single revision delivery, sending revision-ready copy with optional notes and a renewed two-business-day client window (omitting the feedback link once all free and paid revisions are exhausted). An editor without client-send permission can hand off selected open round(s) for studio review without altering the last client delivery time or window, keeping the edit in `Revision requested` while other open rounds remain unhanded-off and moving to `Studio review` once all open rounds are handed off. Once all edits are sent and no open rounds remain, the session enters `review` while any client revision window is open and automatically transitions to `completed` (and archives when eligible) via the scheduled recheck once all windows close.
- Regression: marking unchecked or mid-send rounds as delivered, failing to renew or wrongly renewing client windows, letting an unapproved editor bypass studio review or prematurely lock remaining open rounds, or leaving sessions stuck in `review` or completing them prematurely while a client window is still open.
- Risk: 8/10. Prematurely closing an open round or session can lose client-requested edits or lock out valid revision windows; bypassing studio review can send unreviewed work directly to clients.
- Gap: no existing E2E or Convex integration tests cover per-round revision delivery, partial vs bundled round selection, revision studio-review handoff, or scheduled session auto-completion after review windows expire.
- Level: E2E through the editor dashboard and client revision link for the two-open-rounds workflows, supplemented by Convex endpoint integration checks for mid-send round preservation, failed-email retry safety, exhausted-allowance feedback link omission, and scheduled completion recheck timing where advancing real time in the browser is impractical.

### Review and deliver handed-off revision rounds from the admin Sessions dashboard

- Behavior: in admin Sessions, a session row prioritizes a darker blue `{N} to review` badge whenever any edit or open revision round is handed off for studio review (including when a probation editor hands off 1 of 2 open rounds and the edit stays `revision_requested`), falls back to a light blue `{N} Revision due` / `{N} Revisions due` badge when open client revisions exist without a studio handoff, and otherwise shows green `All sent` (with open client revision window deadline) or yellow `{sent} of {total} sent`. Expanding the row shows revision dots (hollow, light blue, darker blue, green) with tooltips, revision-aware due dates, read-only `View revisions`, a clock indicator on `Sent` while the window is open, and `Send revision` opening `DeliverablesEmailDialog` with handed-off rounds tagged `Studio review` and pre-checked by default. Sending only the handed-off round marks it delivered, keeps the second open round active with its own due date, and renews the client window.
- Regression: missing a partial studio handoff because `edit.status` is still `revision_requested`, pre-checking or delivering an unhanded-off second round alongside a studio-review round, mutating round state when opening `View revisions`, or misclassifying badge priority between studio review, open revisions, and sent edits.
- Risk: 8/10. Admins can miss studio-review handoffs or accidentally deliver an unreviewed second revision round to the client, losing work or exposing unfinished edits.
- Gap: existing proposals cover editor revision delivery and initial admin handoff; no existing tests cover admin Sessions revision badge priority, expanded admin revision columns, or admin multi-round revision delivery with partial studio handoff.
- Level: E2E through a probation editor handing off 1 of 2 open revision rounds followed by admin review and selective delivery in `/admin/dashboard`, verifying the remaining round stays open and follows the same completion rules.

### Pay for extra revision rounds via embedded Stripe Checkout and webhook activation

- Behavior: once an edit's free revisions are used, `/revisions/$token` shows `$50` while the revision window and 5-paid-round cap remain open (and `Closed` once either is exhausted). Submitting timestamped feedback validates the token, edit, window, allowance, and rows, enforces at most one open `awaiting_payment` Checkout per edit (expiring any stale Checkout before creating a new one), and opens Stripe Embedded Checkout in a modal on `/revisions/$token` with `redirect_on_completion: "never"` and a 30-minute `expires_at`. Dismissing the modal immediately expires the Stripe Checkout session and deletes the `awaiting_payment` round without consuming allowance; `checkout.session.expired` performs the same cleanup and rechecks session auto-completion. Completing payment closes the modal in place via `onComplete` and only the `checkout.session.completed` webhook (routed by `session.metadata.revisionRoundId`) activates the round into `requested`, increments paid usage, sets the edit to `revision_requested`, starts the 2-business-day turnaround, and emails the assigned editor (or studio fallback). Repeated webhook deliveries apply once, and an open `awaiting_payment` round keeps the session in `review` until paid or expired.
- Regression: double-charging or overselling the 5th paid round from stale tabs, locking out a client after hard-closing a tab, activating unpaid rounds before webhook confirmation or via staff actions, applying duplicate webhooks twice, or leaving a session stuck in `review` after a paid checkout expires or is closed.
- Risk: 9/10. A client could pay without receiving an actionable revision request, be charged twice for the same round, or have staff work on unpaid requests.
- Gap: booking payment E2E covers studio session and package checkouts only; no existing E2E or Convex integration tests cover paid revision Checkout creation, modal-close/expiry cleanup, webhook idempotency, or `awaiting_payment` session-completion guards.
- Level: E2E in Stripe test mode through `/revisions/$token` and the editor dashboard for the happy-path payment and modal-close flows, supplemented by Convex integration checks for duplicate `checkout.session.completed` deliveries, `checkout.session.expired` auto-completion rechecks, and stale-checkout replacement where racing real Stripe webhooks in the browser is impractical.

### Show the replacement Calendar event dialog after a no-charge edit

- Behavior: An admin confirms a session edit that changes pricing inputs without raising the price. If the save replaces the Calendar event, the replacement event dialog opens.
- Regression: The confirmation flow shows only a toast and skips the dialog that gives the admin the next steps.
- Risk: 5 of 10. The admin can miss confirmation that the session has a new calendar event and repeat the edit.
- Gap: Session rescheduling coverage exercises the customer flow. It does not exercise the admin confirmation flow for a no-charge edit.
- Level: E2E. Confirm the change from the dashboard and assert that the replacement event dialog opens.

### Keep staff messages out of client scheduling and delivery

- A client can edit and clear package session notes. Each change appears once in Messages. The scheduling link shows only the latest client text and the delivery dialog starts with no internal messages.
- A staff reply could replace the client's notes or appear in an email to the client.
- The risk is 9 out of 10 because the client could receive private staff conversations.
- The editor dashboard checks cover the restricted session list and imported notes. The package scheduling flow does not include staff replies.
- Extend the package scheduling E2E flow to check the same session through the dashboard and client link.

### Keep unread session messages separate for each viewer

- An admin opens a long conversation, scrolls partway and marks a read reply as unread. After closing and reopening, that reply and unseen messages still show New. Other viewed replies lose New. The assigned editor's unread messages stay unchanged.
- Closing could clear the whole conversation or change another person's read status.
- Risk is 5 out of 10. A missed client update can lead to an incorrect edit.
- Existing dashboard checks do not cover read status or partial scrolling.
- Use an end-to-end check with two signed-in browser contexts to cover visibility, persistence and separate identities.

### Reject full package bookings and clean up orphan calendar events

- Behavior: `createPackageSession` rejects requests when a package has no remaining capacity, prevents two competing attempts from claiming the final package slot, and deletes the newly created Google Calendar event when `saveCreatedPackageSession` rejects after calendar creation.
- Regression: dropping or reordering the initial or pre-save capacity check lets customers overbook a package, or breaking error recovery leaves stray Calendar events behind after a rejected save.
- Risk: 7/10. Overbooking grants unpaid studio sessions and stray Calendar events block real studio availability until removed manually.
- Gap: `convex/tests/packageScheduling.test.ts` checks invalid, expired, and valid paid tokens only, and `convex/tests/packageCalendarErrors.test.ts` covers event creation and replacement without testing a rejected save after calendar creation.
- Level: extend Convex endpoint integration coverage through `api.packages.scheduling.createPackageSession` with Google Calendar stubbed via MSW. Browser E2E cannot deterministically reproduce a competing last-slot mutation rejection between Calendar creation and final save.

### Enforce studio slot conflicts and active holds in package scheduling

- Behavior: `getPackageBusyWindows` includes active Convex studio holds within the bookable range while ignoring expired or out-of-range holds. `createPackageSession` rejects slots overlapping confirmed bookings, `email_failed` bookings, or active holds before creating a Google Calendar event, allows expired holds, and deletes any newly created Calendar event if a conflicting booking or hold appears before the final save.
- Regression: a package session double-books a studio slot held by an in-flight booking or reschedule, offers a held slot in the picker, or leaves an orphan Google Calendar event after a mid-flight conflict.
- Risk: 8/10. Double-booked studio sessions cause scheduling conflicts for paying customers and stray Calendar events block real availability until removed manually.
- Gap: `convex/tests/packageScheduling.test.ts` checks token validity and basic session creation only; `e2e/package-payment.spec.ts` does not exercise concurrent holds or mid-flight conflicts.
- Level: extend Convex endpoint integration coverage in `convex/tests/packageScheduling.test.ts` through `api.packages.scheduling.createPackageSession` and `api.packages.schedulingCalendar.getPackageBusyWindows` with Google Calendar stubbed via MSW. Browser E2E cannot deterministically reproduce a mid-flight hold appearing between Calendar creation and final save.
