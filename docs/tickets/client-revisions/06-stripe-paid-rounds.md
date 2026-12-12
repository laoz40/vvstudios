# 06: Stripe Checkout for paid rounds

**What to build:** Let a client who has used their included rounds pay for an extra round in embedded Stripe Checkout without leaving the revision page, and see their request reach the editor after Stripe confirms payment.

**Blocked by:** 04 (Editor dashboard and revision delivery).

**Status:** in-progress

See the [client revisions spec](spec.md) for the full workflow.

- [ ] The private feedback page shows **$50** for an edit eligible for another paid round and **Closed** for new requests once the deadline or allowance is exhausted. The server sets the $50 AUD price including GST and enforces up to five paid rounds per edit after the free rounds.
- [ ] Starting embedded Checkout (`ui_mode: "embedded_page"`, `payment_method_types: ["card"]`, `redirect_on_completion: "never"`) validates the session token, the selected edit, the active window, remaining allowance and feedback. Checkout is tied to that edit and its submitted feedback, and keeps the client on `/revisions/$token` the entire time. On completion, `onComplete` closes the modal in place with no page reload and the reactive UI updates (showing a brief confirming state/toast if the webhook is still in flight).
- [ ] Dismissing the payment modal calls `closeRevisionCheckoutSession` to immediately expire the Stripe Checkout session and clean up the `awaiting_payment` round (leaving allowance untouched). Stripe's `expires_at` is set to 30 minutes as a silent background safety net if the client hard-closes the tab. At most one open `awaiting_payment` Checkout is allowed per edit: if a client submits again while a stale `awaiting_payment` round exists for that edit, the server expires the old Stripe Checkout session and cleans up the stale round before creating the new one so the client is never locked out and cannot double-pay or oversell the 5th paid round.
- [ ] An expired or closed unpaid Checkout releases the slot and cleans up the `awaiting_payment` round. A client can start another Checkout if the feedback window and allowance are still open. An unpaid Checkout uses no allowance, sends no request email and creates no actionable work.
- [ ] Only Stripe confirmation through the `checkout.session.completed` webhook (routed via `session.metadata.revisionRoundId`) activates the `awaiting_payment` round into `requested`, advances the paid count, sets **Revision requested**, starts the editor's two-business-day turnaround and sends the request email (falling back to studio if unassigned). Repeated events apply the payment once. Staff status and send actions cannot unlock unpaid work.
- [ ] A valid open Checkout keeps the session in review when it would otherwise complete. Recheck on expiry (`checkout.session.expired`), modal close cleanup, or payment confirmation, using current windows and outstanding rounds. A confirmed round joins the same one-round-per-export delivery flow as a free round.
- [ ] Verify that a client can pay in Stripe test mode via embedded Checkout and that the editor receives one actionable request. Check the outcomes for closing the modal, an expired Checkout, and a repeated payment confirmation.
