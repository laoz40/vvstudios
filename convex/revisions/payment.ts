"use node";

import { v } from "convex/values";
import { ok, safeTry } from "neverthrow";
import { tupleErr, tupleOk, type Result } from "#/lib/result";
import type { Id } from "#convex/_generated/dataModel";
import { action } from "#convex/_generated/server";
import { revisionFeedbackRowsValidator } from "#convex/revisions/checkout";
import {
	abandonPendingRevisionRound,
	createPendingRevisionCheckoutDraft,
	expirePendingRevisionStripeSession,
	expireStaleRevisionCheckouts,
	openAndLinkRevisionStripeCheckout,
	verifyOwnedRevisionCheckout,
	type CloseRevisionCheckoutSessionError,
	type CloseRevisionCheckoutSessionSuccess,
	type CreateRevisionCheckoutSessionError
} from "#convex/revisions/services/paidCheckoutAction";

export const createRevisionCheckoutSession = action({
	args: { token: v.string(), editId: v.id("edits"), feedbackRows: revisionFeedbackRowsValidator },
	handler: async (
		ctx,
		args
	): Promise<
		Result<
			{ revisionRoundId: Id<"revisionRounds">; clientSecret: string; stripeSessionId: string },
			CreateRevisionCheckoutSessionError
		>
	> => {
		return await safeTry(async function* () {
			const expiredStripeSessionIds = yield* expireStaleRevisionCheckouts(ctx, {
				token: args.token,
				editId: args.editId,
				feedbackRows: args.feedbackRows
			});

			const draft = yield* createPendingRevisionCheckoutDraft(ctx, {
				token: args.token,
				editId: args.editId,
				feedbackRows: args.feedbackRows,
				expiredStripeSessionIds
			});

			const checkout = yield* openAndLinkRevisionStripeCheckout(ctx, draft);

			return ok(checkout);
		}).match(tupleOk, tupleErr);
	}
});

export const closeRevisionCheckoutSession = action({
	args: { token: v.string(), revisionRoundId: v.id("revisionRounds"), stripeSessionId: v.string() },
	handler: async (
		ctx,
		args
	): Promise<Result<CloseRevisionCheckoutSessionSuccess, CloseRevisionCheckoutSessionError>> => {
		return await safeTry(async function* () {
			const { status } = yield* verifyOwnedRevisionCheckout(ctx, args);

			if (status === "not_found") {
				return ok({ outcome: "not_pending" as const });
			}

			const closed = yield* expirePendingRevisionStripeSession({
				revisionRoundId: args.revisionRoundId,
				stripeSessionId: args.stripeSessionId,
				status
			});

			if (closed.kind === "already_complete") {
				return ok({ outcome: "already_complete" as const });
			}

			const result = yield* abandonPendingRevisionRound(ctx, args);

			return ok({ outcome: result.outcome });
		}).match(tupleOk, tupleErr);
	}
});
