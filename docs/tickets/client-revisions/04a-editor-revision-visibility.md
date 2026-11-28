# 04A: Editor dashboard revision visibility, feedback viewer and due dates

**What to build:** Surface requested client revisions, visual round progress, read-only feedback history, and revision-aware due dates in the editor dashboard, and unarchive already-archived sessions when a revision is requested.

**Blocked by:** 03 (Private feedback page and free rounds).

**Status:** ready-for-agent

See the [client revisions spec](spec.md) for the full workflow. Temporary WIP state is expected until **04B** lands (do not build workarounds for missing 04B delivery actions).

- [ ] Keep the `Service` column on the editor session table. In the `Deliverables` cell, show the yellow deliverables-due count and/or a blue revision count using the full words (`1 Revision due`, `2 Revisions due`).
- [ ] In the **Edits** tab, when a session is **All sent** and at least one edit still has an open client revision window, show `Revisions available until [date]` beneath **All sent** (with the full Sydney deadline in a hover tooltip), using the latest deadline among edits that can still receive a new request.
- [ ] In the expanded edit table, replace the placeholder `Notes` column so columns are `Edit | Status | Due | Client revisions | Feedback`.
- [ ] In **Client revisions**, render visual round dots with a hover tooltip listing each round's status and due/delivered date: hollow (blank) dots for each free revision slot (1 for Rough Cut / Clip Volume Pack; 2 for Complete Edit / Handcrafted Clips), filled **blue** when requested, filled **green** when delivered, plus extra dots if paid rounds are requested. Show `-` for legacy edits (no revision allowance).
- [ ] In **Feedback**, render a read-only `View` button whenever an edit has at least one submitted round (`-` when none). Reuse `SubmittedRevisionsDialog` (or a shared version of it) to show rounds grouped with round number, status, timestamps, notes, and clip numbers where applicable — with open (`requested`) rounds expanded by default and `delivered` rounds collapsed.
- [ ] Keep delivered edits in **Sent** status (do not add a separate `Client review` status badge). When a delivered edit has an open 2-business-day revision window and no open requests, show a small subtle indicator next to **Sent** whose hover tooltip explains that the client can submit revisions until the deadline (and keep its expanded `Due` cell as `-`).
- [ ] A revision round is due by 11:59 pm Sydney time on the second business day after it reaches the editor. An edit with multiple open rounds shows the earliest due date. The session's sortable **Next Edit Due** column reflects the nearest unfinished work across both original edits and open revisions.
- [ ] If a client submits a revision on an already-archived session, unarchive it so it returns to the active dashboard queue.
