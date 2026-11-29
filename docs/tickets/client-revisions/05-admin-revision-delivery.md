# 05: Admin dashboard and revision delivery

**What to build:** Let admins track per-edit revision state, read client feedback, and deliver open revision rounds from the expanded edits table in Sessions.

**Blocked by:** 02 (Admin dashboard and initial delivery), 04B (Editor revision delivery, studio handoff and auto-completion).

**Status:** done

See the [client revisions spec](spec.md) for the full workflow.

- [x] **Admin Sessions row badge (`Deliverables` column):**
  - Priority 1: Any edit or revision round handed off for admin review (checking both `edit.status === "review"` and open rounds' `studioReviewRequestedAt`) shows a darker blue `{N} to review` badge.
  - Priority 2: Any open client revisions (with none awaiting admin review) shows a light blue `{N} Revision due` / `{N} Revisions due` badge.
  - Priority 3: Shows green `All sent` (with client revision window info while a window is open) or yellow `{sent} of {total} sent`.
- [x] **Admin expanded edits table (`AdminSessionEditsTable`):** Mirrors the editor columns (`Edit | Status | Due | Client revisions | Feedback | [Action]`), reusing the revision dots (hollow `Not requested`, light blue `Requested`, darker blue `Admin review`, green `Delivered`, with hover tooltips showing exact status and due dates), `View revisions` dialog (`SubmittedRevisionsDialog`), revision-aware `Due` date, and the subtle clock hover indicator on `Sent` while the client revision window is open. In the editor dashboard, handed-off edits and rounds are displayed as **Sent** / **Delivered** so editors do not see the distinction between admin review and direct client delivery.
- [x] **View revisions** is read-only and leaves the edit and rounds unchanged. Admins follow client requests in the dashboard; the separate notification for an admin review handoff still reaches the studio.
- [x] **Admin revision delivery:** The row action shows **Send revision** when open revision round(s) exist and **Send deliverables** otherwise, both opening `DeliverablesEmailDialog`. Admins can send any open `requested` revision round(s) (no extra admin-review handoff restriction) with optional notes. For revision sends, `DeliverablesEmailDialog` identifies the round (when 1 open) or shows round-selection checkboxes (when 2+ open), tags handed-off rounds as **Admin review**, and pre-checks handed-off rounds by default (or all open rounds if none are handed off).
- [x] The successful client email includes the Drive and private feedback links (when revisions remain). It marks only the selected round(s) delivered, preserves other open rounds, and renews that edit's window if eligible. A failed email keeps the round(s) available to retry and preserves the previous delivery time.
- [x] Verify the admin-review handoff and admin send flow with a second open round on the same edit. The sent round follows the same completion rules as a round delivered by an approved editor.
