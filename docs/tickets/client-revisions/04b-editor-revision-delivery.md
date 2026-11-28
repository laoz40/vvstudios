# 04B: Editor revision delivery, studio handoff and auto-completion

**What to build:** Let assigned editors deliver or hand off one or more open revision rounds from the expanded edit table, send revision-ready or studio-review emails, renew client review windows, and auto-complete sessions once all work and review windows close.

**Blocked by:** 04A (Editor dashboard revision visibility, feedback viewer and due dates).

**Status:** ready-for-agent

See the [client revisions spec](spec.md) for the full workflow.

- [ ] Rename the final-step action button next to the edit status badge from `Next` to **Deliver** (both at `Uploading` for initial delivery and at `Revision requested` for revision delivery).
- [ ] Clicking **Deliver** on an edit in **Revision requested** opens the existing confirmation dialog (`EditorSendForReviewDialog` pattern). When 1 open round exists, identify it clearly; when 2+ open rounds exist, show checkboxes for each open round (all checked by default, at least 1 required) so the editor can deliver a single round or bundle multiple open rounds in one export and send, with optional notes for approved editors.
- [ ] **Approved editors (direct client send):** Server checks assignment, permission, edit, and every selected round's eligibility. Reuse the existing deliverables email template with revision-ready copy, the Drive link, optional notes, and the private feedback link (when revisions remain). On success, mark only the confirmed round(s) `delivered`, leave any unchecked or mid-send rounds open with their own deadlines, and start one fresh 2-business-day `revisionWindowEndsAt` if the edit remains eligible. On failure, leave round(s) and previous delivery time unchanged for retry.
- [ ] **Editors without direct client-send permission (studio review):** Clicking **Deliver** → **Send for review** hands off the selected open round(s) for studio review, emails the studio, and preserves the last client delivery time and window. If other open rounds remain unhanded-off on that edit, keep the edit in **Revision requested** with **Deliver** enabled for the remaining round(s); once all open rounds are handed off, show **Studio review**.
- [ ] Once no open revision work remains on an edit, return the edit status to **Sent** (showing the subtle hover indicator while the client's 2-business-day revision window is open).
- [ ] Derive session `editStatus` from edits + open rounds + client review windows: stay in `editing` while any work or studio handoff remains, move to `review` when all edits are delivered and at least one client revision window is open, and move to `completed` (and archive when fully done) once all windows close.
- [ ] Schedule a Convex recheck (`ctx.scheduler.runAt`) when client review windows close. Re-validate current delivery times, open rounds, and eligibility before moving the session from `review` to `completed`.
- [ ] Verify the workflow with two open rounds on one edit: deliver one and confirm the other stays open, and also verify bundling two open rounds in a single delivery.
