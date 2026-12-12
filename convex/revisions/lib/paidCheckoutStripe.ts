"use node";

import { err, errAsync, ok, okAsync, type Result, type ResultAsync } from "neverthrow";
import type Stripe from "stripe";
import { PAID_REVISION_PRICE_AUD, type RevisionFeedbackRowInput } from "#/domain/revisions/rules";
import { internal } from "#convex/_generated/api";
import type { Id } from "#convex/_generated/dataModel";
import type { ActionCtx } from "#convex/_generated/server";
import { logError } from "#convex/shared/lib/logger";
import { fromConvexTuple, tryPromise } from "#convex/shared/lib/result";
import { audToStripeUnitAmount } from "#convex/stripe/lib/client";
import {
	closeOpenStripeCheckoutSession,
	type StripeCheckoutCloseFailed,
	type StripeCheckoutCreateFailed
} from "#convex/stripe/lib/checkoutSession";

// Stripe rejects expires_at if it is under 30 minutes when Stripe receives the request;
// 31 minutes gives a 1-minute buffer for network latency and server clock skew.
const REVISION_CHECKOUT_EXPIRY_SECONDS = 31 * 60;

export interface PendingRevisionCheckoutDraft {
	revisionRoundId: Id<"revisionRounds">;
	customerEmail: string;
	stripeCustomerId: string | undefined;
	editLabel: string;
}

export function fetchPendingRevisionCheckouts(
	ctx: ActionCtx,
	args: { token: string; editId: Id<"edits">; feedbackRows: RevisionFeedbackRowInput[] }
) {
	return fromConvexTuple(
		ctx.runQuery(internal.revisions.checkout.getPendingRevisionCheckouts, args)
	);
}

export function fetchRevisionCheckoutOwnership(
	ctx: ActionCtx,
	args: { token: string; revisionRoundId: Id<"revisionRounds">; stripeSessionId: string }
) {
	return fromConvexTuple(
		ctx.runQuery(internal.revisions.checkout.verifyRevisionCheckoutOwnership, args)
	);
}

export function createPendingPaidRevisionCheckout(
	ctx: ActionCtx,
	args: {
		token: string;
		editId: Id<"edits">;
		feedbackRows: RevisionFeedbackRowInput[];
		expiredStripeSessionIds: string[];
	}
) {
	return fromConvexTuple(
		ctx.runMutation(internal.revisions.checkout.preparePaidRevisionCheckout, args)
	);
}

export function linkRevisionStripeCheckoutSession(
	ctx: ActionCtx,
	args: { revisionRoundId: Id<"revisionRounds">; stripeCheckoutSessionId: string }
) {
	return fromConvexTuple(
		ctx.runMutation(internal.revisions.checkout.linkRevisionStripeCheckoutSession, args)
	);
}

export function cleanupFailedRevisionCheckout(
	ctx: ActionCtx,
	revisionRoundId: Id<"revisionRounds">
) {
	return fromConvexTuple(
		ctx.runMutation(internal.revisions.checkout.cleanupFailedRevisionCheckout, { revisionRoundId })
	);
}

export function deleteAbandonedRevisionCheckout(
	ctx: ActionCtx,
	args: { token: string; revisionRoundId: Id<"revisionRounds">; stripeSessionId: string }
) {
	return fromConvexTuple(
		ctx.runMutation(internal.revisions.checkout.deleteAbandonedRevisionCheckout, args)
	);
}

export function requireStaleCheckoutNotCompleted(
	session: Stripe.Checkout.Session
): Result<string, { reason: "PAYMENT_ALREADY_COMPLETED" }> {
	if (session.status === "complete") {
		return err({ reason: "PAYMENT_ALREADY_COMPLETED" });
	}

	return ok(session.id);
}

export function createEmbeddedRevisionStripeCheckoutSession(
	stripe: Stripe,
	draft: PendingRevisionCheckoutDraft
): ResultAsync<Stripe.Checkout.Session, StripeCheckoutCreateFailed> {
	const expiresAt = Math.floor(Date.now() / 1000) + REVISION_CHECKOUT_EXPIRY_SECONDS;

	const customerFields = draft.stripeCustomerId
		? { customer: draft.stripeCustomerId }
		: { customer_email: draft.customerEmail };

	return tryPromise({
		try: () =>
			stripe.checkout.sessions.create({
				mode: "payment",
				ui_mode: "embedded_page",
				payment_method_types: ["card"],
				redirect_on_completion: "never",
				expires_at: expiresAt,
				...customerFields,
				metadata: { revisionRoundId: draft.revisionRoundId },
				line_items: [
					{
						price_data: {
							currency: "aud",
							unit_amount: audToStripeUnitAmount(PAID_REVISION_PRICE_AUD),
							product_data: {
								name: `Extra revision - ${draft.editLabel}`,
								description: "Includes GST"
							}
						},
						quantity: 1
					}
				],
				payment_intent_data: { description: `Extra revision - ${draft.editLabel}` }
			}),
		catch: (cause) => {
			const failure = { reason: "STRIPE_CHECKOUT_CREATE_FAILED" } as const;

			logError(
				{
					operation: "stripe.revisionCheckout.session.create",
					revisionRoundId: draft.revisionRoundId,
					...failure
				},
				cause
			);

			return failure;
		}
	});
}

export function extractRevisionCheckoutClientSecret(
	draft: PendingRevisionCheckoutDraft,
	session: Stripe.Checkout.Session
): ResultAsync<
	{ revisionRoundId: Id<"revisionRounds">; stripeSessionId: string; clientSecret: string },
	StripeCheckoutCreateFailed
> {
	const clientSecret = session.client_secret;

	if (!clientSecret) {
		return errAsync({ reason: "STRIPE_CHECKOUT_CREATE_FAILED" });
	}

	return okAsync({
		revisionRoundId: draft.revisionRoundId,
		stripeSessionId: session.id,
		clientSecret
	});
}

export function closeStripeSessionIfPending(
	stripe: Stripe,
	args: {
		revisionRoundId: Id<"revisionRounds">;
		stripeSessionId: string;
		status: "awaiting_payment" | "requested" | "delivered";
	}
): ResultAsync<
	{ kind: "already_complete" } | { kind: "closed"; session: Stripe.Checkout.Session },
	StripeCheckoutCloseFailed
> {
	if (args.status !== "awaiting_payment") {
		return okAsync({ kind: "already_complete" as const });
	}

	return closeOpenStripeCheckoutSession(stripe, {
		stripeSessionId: args.stripeSessionId,
		revisionRoundId: args.revisionRoundId
	}).map((session) =>
		session.status === "complete"
			? { kind: "already_complete" as const }
			: { kind: "closed" as const, session }
	);
}

export function expireOptionalStripeCheckoutSession(
	stripe: Stripe,
	stripeSessionId: string | null,
	revisionRoundId: Id<"revisionRounds">
) {
	if (stripeSessionId === null) {
		return okAsync(null);
	}

	return closeOpenStripeCheckoutSession(stripe, { stripeSessionId, revisionRoundId }).orElse(() =>
		okAsync(null)
	);
}
