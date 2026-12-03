import { v } from "convex/values";
import { ok, safeTry } from "neverthrow";
import { tupleErr, tupleOk } from "#/lib/result";
import { internalMutation, internalQuery } from "#convex/_generated/server";
import { updateSessionStatusFromEdits } from "#convex/editor/services/editDelivery";
import { loadEligibleFeedbackSessionByToken } from "#convex/revisions/services/feedbackSession";
import {
	attachStripeSessionToPendingRevisionRound,
	checkRevisionCheckoutOwnership,
	createPendingPaidRevisionRound,
	deleteAbandonedPaidRevisionRound,
	deleteFailedPendingRevisionRound,
	deleteUnlinkedPendingRevisionRound,
	expirePendingRevisionRoundByStripeSession,
	loadPaidRevisionActivationDecision,
	loadPendingCheckoutStripeSessionIds,
	recordPaidRevisionActivation
} from "#convex/revisions/services/paidCheckout";

export const revisionFeedbackRowsValidator = v.array(
	v.object({ timestamp: v.string(), note: v.string(), clipNumber: v.optional(v.string()) })
);

export const getPendingRevisionCheckouts = internalQuery({
	args: { token: v.string(), editId: v.id("edits"), feedbackRows: revisionFeedbackRowsValidator },
	handler: (ctx, args) =>
		safeTry(async function* () {
			const now = Date.now();
			const session = yield* loadEligibleFeedbackSessionByToken(ctx, args.token);

			return ok(yield* loadPendingCheckoutStripeSessionIds(ctx, session, args, now));
		}).match(tupleOk, tupleErr)
});

export const verifyRevisionCheckoutOwnership = internalQuery({
	args: { token: v.string(), revisionRoundId: v.id("revisionRounds"), stripeSessionId: v.string() },
	handler: (ctx, args) =>
		safeTry(async function* () {
			const session = yield* loadEligibleFeedbackSessionByToken(ctx, args.token);

			return ok(yield* checkRevisionCheckoutOwnership(ctx, session, args));
		}).match(tupleOk, tupleErr)
});

export const preparePaidRevisionCheckout = internalMutation({
	args: {
		token: v.string(),
		editId: v.id("edits"),
		feedbackRows: revisionFeedbackRowsValidator,
		expiredStripeSessionIds: v.array(v.string())
	},
	handler: (ctx, args) =>
		safeTry(async function* () {
			const now = Date.now();
			const session = yield* loadEligibleFeedbackSessionByToken(ctx, args.token);

			return ok(yield* createPendingPaidRevisionRound(ctx, session, args, now));
		}).match(tupleOk, tupleErr)
});

export const linkRevisionStripeCheckoutSession = internalMutation({
	args: { revisionRoundId: v.id("revisionRounds"), stripeCheckoutSessionId: v.string() },
	handler: (ctx, args) =>
		attachStripeSessionToPendingRevisionRound(ctx, args).match(tupleOk, tupleErr)
});

export const deleteAbandonedRevisionCheckout = internalMutation({
	args: { token: v.string(), revisionRoundId: v.id("revisionRounds"), stripeSessionId: v.string() },
	handler: (ctx, args) =>
		safeTry(async function* () {
			const session = yield* loadEligibleFeedbackSessionByToken(ctx, args.token);
			const result = yield* deleteAbandonedPaidRevisionRound(ctx, session, args);

			if (result.deleted) {
				yield* updateSessionStatusFromEdits(ctx, session);
			}

			return ok({ outcome: result.outcome });
		}).match(tupleOk, tupleErr)
});

export const cleanupFailedRevisionCheckout = internalMutation({
	args: { revisionRoundId: v.id("revisionRounds") },
	handler: (ctx, args) =>
		safeTry(async function* () {
			const { session } = yield* deleteFailedPendingRevisionRound(ctx, args.revisionRoundId);

			if (session !== null && session.editStatusScope === "edit") {
				yield* updateSessionStatusFromEdits(ctx, session);
			}

			return ok(null);
		}).match(tupleOk, tupleErr)
});

export const cleanupUnlinkedRevisionCheckout = internalMutation({
	args: { revisionRoundId: v.id("revisionRounds") },
	handler: (ctx, args) =>
		safeTry(async function* () {
			const { session } = yield* deleteUnlinkedPendingRevisionRound(ctx, args.revisionRoundId);

			if (session !== null && session.editStatusScope === "edit") {
				yield* updateSessionStatusFromEdits(ctx, session);
			}

			return ok(null);
		}).match(tupleOk, tupleErr)
});

export const expirePendingRevisionByStripeSessionId = internalMutation({
	args: { stripeSessionId: v.string() },
	handler: (ctx, args) =>
		safeTry(async function* () {
			const { alreadyExpired, session } = yield* expirePendingRevisionRoundByStripeSession(
				ctx,
				args.stripeSessionId
			);

			if (!alreadyExpired && session !== null && session.editStatusScope === "edit") {
				yield* updateSessionStatusFromEdits(ctx, session);
			}

			return ok({ alreadyExpired });
		}).match(tupleOk, tupleErr)
});

export const completePaidRevisionRound = internalMutation({
	args: { revisionRoundId: v.string(), stripeSessionId: v.string() },
	handler: (ctx, args) =>
		safeTry(async function* () {
			const now = Date.now();
			const decision = yield* loadPaidRevisionActivationDecision(ctx, args);

			if (decision.kind === "already_activated") {
				return ok({ outcome: "already_activated" as const });
			}

			const { session, roundNumber } = yield* recordPaidRevisionActivation(
				ctx,
				decision.round,
				args.stripeSessionId,
				now
			);

			yield* updateSessionStatusFromEdits(ctx, session, now);

			return ok({ outcome: "activated" as const, roundNumber });
		}).match(tupleOk, tupleErr)
});
