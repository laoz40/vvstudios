"use node";

import { err, ok, safeTry, type ResultAsync } from "neverthrow";
import type { RevisionFeedbackRowInput } from "#/domain/revisions/rules";
import type { Id } from "#convex/_generated/dataModel";
import type { ActionCtx } from "#convex/_generated/server";
import type { FeedbackSessionLookupError } from "#convex/revisions/lib/feedbackSessionView";
import type {
	CompletePaidRevisionError,
	PaidRevisionCheckoutError
} from "#convex/revisions/lib/paidCheckout";
import {
	cleanupFailedRevisionCheckout,
	closeStripeSessionIfPending,
	createEmbeddedRevisionStripeCheckoutSession,
	createPendingPaidRevisionCheckout,
	deleteAbandonedRevisionCheckout,
	expireOptionalStripeCheckoutSession,
	extractRevisionCheckoutClientSecret,
	fetchPendingRevisionCheckouts,
	fetchRevisionCheckoutOwnership,
	linkRevisionStripeCheckoutSession,
	requireStaleCheckoutNotCompleted,
	type PendingRevisionCheckoutDraft
} from "#convex/revisions/lib/paidCheckoutStripe";
import {
	closeOpenStripeCheckoutSession,
	type StripeCheckoutCloseFailed,
	type StripeCheckoutCreateFailed
} from "#convex/stripe/lib/checkoutSession";
import { getStripeClient } from "#convex/stripe/lib/client";

export type CreateRevisionCheckoutSessionError =
	| FeedbackSessionLookupError
	| PaidRevisionCheckoutError
	| StripeCheckoutCreateFailed
	| StripeCheckoutCloseFailed
	| { reason: "PAYMENT_ALREADY_COMPLETED" };

export type CloseRevisionCheckoutSessionError =
	| FeedbackSessionLookupError
	| CompletePaidRevisionError
	| StripeCheckoutCloseFailed;

export interface CloseRevisionCheckoutSessionSuccess {
	outcome: "already_complete" | "abandoned" | "not_pending";
}

export function expireStaleRevisionCheckouts(
	ctx: ActionCtx,
	args: { token: string; editId: Id<"edits">; feedbackRows: RevisionFeedbackRowInput[] }
) {
	const stripe = getStripeClient();

	return safeTry(async function* () {
		const { stripeSessionIds } = yield* fetchPendingRevisionCheckouts(ctx, args);
		const expiredStripeSessionIds: string[] = [];

		for (const stripeSessionId of stripeSessionIds) {
			const closedSession = yield* closeOpenStripeCheckoutSession(stripe, { stripeSessionId });
			const expiredId = yield* requireStaleCheckoutNotCompleted(closedSession);
			expiredStripeSessionIds.push(expiredId);
		}

		return ok(expiredStripeSessionIds);
	});
}

export function createPendingRevisionCheckoutDraft(
	ctx: ActionCtx,
	args: {
		token: string;
		editId: Id<"edits">;
		feedbackRows: RevisionFeedbackRowInput[];
		expiredStripeSessionIds: string[];
	}
) {
	return createPendingPaidRevisionCheckout(ctx, args);
}

function rollbackFailedRevisionCheckout(
	ctx: ActionCtx,
	draft: PendingRevisionCheckoutDraft,
	stripeSessionId: string | null,
	error: StripeCheckoutCreateFailed
): ResultAsync<never, StripeCheckoutCreateFailed> {
	const stripe = getStripeClient();

	return safeTry(async function* () {
		yield* expireOptionalStripeCheckoutSession(stripe, stripeSessionId, draft.revisionRoundId);
		yield* cleanupFailedRevisionCheckout(ctx, draft.revisionRoundId);

		return err(error);
	});
}

export function openAndLinkRevisionStripeCheckout(
	ctx: ActionCtx,
	draft: PendingRevisionCheckoutDraft
): ResultAsync<
	{ revisionRoundId: Id<"revisionRounds">; clientSecret: string; stripeSessionId: string },
	StripeCheckoutCreateFailed
> {
	const stripe = getStripeClient();

	return safeTry(async function* () {
		const stripeSession = yield* createEmbeddedRevisionStripeCheckoutSession(stripe, draft).orElse(
			(error) => rollbackFailedRevisionCheckout(ctx, draft, null, error)
		);

		const checkout = yield* extractRevisionCheckoutClientSecret(draft, stripeSession).orElse(
			(error) => rollbackFailedRevisionCheckout(ctx, draft, stripeSession.id, error)
		);

		yield* linkRevisionStripeCheckoutSession(ctx, {
			revisionRoundId: draft.revisionRoundId,
			stripeCheckoutSessionId: checkout.stripeSessionId
		}).orElse(() =>
			rollbackFailedRevisionCheckout(ctx, draft, checkout.stripeSessionId, {
				reason: "STRIPE_CHECKOUT_CREATE_FAILED"
			})
		);

		return ok(checkout);
	});
}

export function verifyOwnedRevisionCheckout(
	ctx: ActionCtx,
	args: { token: string; revisionRoundId: Id<"revisionRounds">; stripeSessionId: string }
) {
	return fetchRevisionCheckoutOwnership(ctx, args);
}

export function expirePendingRevisionStripeSession(args: {
	revisionRoundId: Id<"revisionRounds">;
	stripeSessionId: string;
	status: "awaiting_payment" | "requested" | "delivered";
}) {
	const stripe = getStripeClient();

	return closeStripeSessionIfPending(stripe, args);
}

export function abandonPendingRevisionRound(
	ctx: ActionCtx,
	args: { token: string; revisionRoundId: Id<"revisionRounds">; stripeSessionId: string }
) {
	return deleteAbandonedRevisionCheckout(ctx, args);
}
