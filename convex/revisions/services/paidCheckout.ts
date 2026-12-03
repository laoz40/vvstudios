import { ok, ResultAsync, safeTry } from "neverthrow";
import { getRevisionWindowEndsAt, type RevisionFeedbackRowInput } from "#/domain/revisions/rules";
import type { Doc, Id } from "#convex/_generated/dataModel";
import type { MutationCtx, QueryCtx } from "#convex/_generated/server";
import { loadBookingRow } from "#convex/drive/lib/driveBookingDriveClient";
import { loadEdit, requireSessionEdit } from "#convex/editor/lib/editDelivery";
import {
	deletePendingRoundIfPresent,
	deleteRevisionRoundIfPending,
	deleteRevisionRounds,
	deleteUnlinkedPendingRoundIfPresent,
	getNextActionableRoundNumber,
	insertPendingPaidRevisionRound,
	listPendingCheckoutStripeSessionIds,
	loadOptionalBookingRow,
	loadRevisionRoundByStripeSessionId,
	normalizeRevisionRoundId,
	patchActivatedPaidRevisionRound,
	patchPendingRoundStripeSessionId,
	requirePaidRevisionSessionAndEdit,
	requirePendingPaidRevisionRound,
	requireSubmittablePaidRevisionEdit,
	scheduleUnlinkedRevisionCheckoutCleanup,
	selectStalePendingRevisionRounds,
	validatePaidRevisionActivation,
	validateRevisionCheckoutOwnership
} from "#convex/revisions/lib/paidCheckout";
import {
	formatRevisionEditLabel,
	listEditRevisionRounds,
	loadRevisionRound,
	markEditRevisionRequested,
	scheduleRevisionRequestedEmailJob,
	unarchiveSessionIfArchived,
	validateSubmittedFeedbackRows
} from "#convex/revisions/lib/submitRevision";

export function loadPendingCheckoutStripeSessionIds(
	ctx: QueryCtx,
	session: Doc<"bookings">,
	args: { editId: Id<"edits">; feedbackRows: ReadonlyArray<RevisionFeedbackRowInput> },
	now: number
) {
	return safeTry(async function* () {
		const rawEdit = yield* loadEdit(ctx, args.editId);
		const edit = yield* requireSessionEdit(session, rawEdit);
		const rounds = yield* listEditRevisionRounds(ctx, edit._id);

		yield* requireSubmittablePaidRevisionEdit({ session, edit, rounds, now });
		yield* validateSubmittedFeedbackRows(edit, args.feedbackRows);

		return ok({ stripeSessionIds: listPendingCheckoutStripeSessionIds(rounds) });
	});
}

export function checkRevisionCheckoutOwnership(
	ctx: QueryCtx,
	session: Doc<"bookings">,
	args: { revisionRoundId: Id<"revisionRounds">; stripeSessionId: string }
) {
	return safeTry(async function* () {
		const round = yield* loadRevisionRound(ctx, args.revisionRoundId);

		return ok(yield* validateRevisionCheckoutOwnership(session, round, args.stripeSessionId));
	});
}

export function createPendingPaidRevisionRound(
	ctx: MutationCtx,
	session: Doc<"bookings">,
	args: {
		editId: Id<"edits">;
		feedbackRows: ReadonlyArray<RevisionFeedbackRowInput>;
		expiredStripeSessionIds: ReadonlyArray<string>;
	},
	now: number
) {
	return safeTry(async function* () {
		const rawEdit = yield* loadEdit(ctx, args.editId);
		const edit = yield* requireSessionEdit(session, rawEdit);
		const rounds = yield* listEditRevisionRounds(ctx, edit._id);

		const { nextRoundNumber } = yield* requireSubmittablePaidRevisionEdit({
			session,
			edit,
			rounds,
			now
		});

		const validatedRows = yield* validateSubmittedFeedbackRows(edit, args.feedbackRows);

		const staleRoundIds = yield* selectStalePendingRevisionRounds(
			rounds,
			args.expiredStripeSessionIds,
			now
		);

		yield* deleteRevisionRounds(ctx, staleRoundIds);

		const revisionRoundId = yield* insertPendingPaidRevisionRound(ctx, {
			bookingId: session._id,
			editId: edit._id,
			roundNumber: nextRoundNumber,
			feedbackRows: validatedRows,
			requestedAt: now
		});

		yield* scheduleUnlinkedRevisionCheckoutCleanup(ctx, revisionRoundId);

		return ok({
			revisionRoundId,
			customerEmail: session.email,
			stripeCustomerId: session.stripeCustomerId,
			editLabel: formatRevisionEditLabel(session, edit)
		});
	});
}

export function attachStripeSessionToPendingRevisionRound(
	ctx: MutationCtx,
	args: { revisionRoundId: Id<"revisionRounds">; stripeCheckoutSessionId: string }
) {
	return safeTry(async function* () {
		const rawRound = yield* loadRevisionRound(ctx, args.revisionRoundId);
		yield* requirePendingPaidRevisionRound(rawRound);

		yield* patchPendingRoundStripeSessionId(
			ctx,
			args.revisionRoundId,
			args.stripeCheckoutSessionId
		);

		return ok(null);
	});
}

export function deleteAbandonedPaidRevisionRound(
	ctx: MutationCtx,
	session: Doc<"bookings">,
	args: { revisionRoundId: Id<"revisionRounds">; stripeSessionId: string }
) {
	return safeTry(async function* () {
		const round = yield* loadRevisionRound(ctx, args.revisionRoundId);

		const { status } = yield* validateRevisionCheckoutOwnership(
			session,
			round,
			args.stripeSessionId
		);

		return ok(yield* deleteRevisionRoundIfPending(ctx, args.revisionRoundId, status));
	});
}

export function deleteFailedPendingRevisionRound(
	ctx: MutationCtx,
	revisionRoundId: Id<"revisionRounds">
) {
	return safeTry(async function* () {
		const round = yield* loadRevisionRound(ctx, revisionRoundId);
		const { bookingId } = yield* deletePendingRoundIfPresent(ctx, round);
		const session = yield* loadOptionalBookingRow(ctx, bookingId);

		return ok({ session });
	});
}

export function deleteUnlinkedPendingRevisionRound(
	ctx: MutationCtx,
	revisionRoundId: Id<"revisionRounds">
) {
	return safeTry(async function* () {
		const round = yield* loadRevisionRound(ctx, revisionRoundId);
		const { bookingId } = yield* deleteUnlinkedPendingRoundIfPresent(ctx, round);
		const session = yield* loadOptionalBookingRow(ctx, bookingId);

		return ok({ session });
	});
}

export function expirePendingRevisionRoundByStripeSession(
	ctx: MutationCtx,
	stripeSessionId: string
) {
	return safeTry(async function* () {
		const round = yield* loadRevisionRoundByStripeSessionId(ctx, stripeSessionId);
		const { deleted, bookingId } = yield* deletePendingRoundIfPresent(ctx, round);
		const session = yield* loadOptionalBookingRow(ctx, bookingId);

		return ok({ alreadyExpired: !deleted, session });
	});
}

export function loadPaidRevisionActivationDecision(
	ctx: MutationCtx,
	args: { revisionRoundId: string; stripeSessionId: string }
) {
	return safeTry(async function* () {
		const roundId = yield* normalizeRevisionRoundId(ctx, args.revisionRoundId);
		const rawRound = yield* loadRevisionRound(ctx, roundId);

		return ok(yield* validatePaidRevisionActivation(rawRound, args.stripeSessionId));
	});
}

export function recordPaidRevisionActivation(
	ctx: MutationCtx,
	round: Doc<"revisionRounds">,
	stripeSessionId: string,
	now: number
) {
	return safeTry(async function* () {
		const [rawSession, rawEdit, editRounds] = yield* ResultAsync.combine([
			loadBookingRow(ctx, round.bookingId),
			loadEdit(ctx, round.editId),
			listEditRevisionRounds(ctx, round.editId)
		]);

		const { session, edit } = yield* requirePaidRevisionSessionAndEdit(rawSession, rawEdit);
		const roundNumber = getNextActionableRoundNumber(editRounds);
		const dueAt = getRevisionWindowEndsAt(now);

		yield* patchActivatedPaidRevisionRound(ctx, round._id, {
			roundNumber,
			requestedAt: now,
			dueAt,
			stripeCheckoutSessionId: stripeSessionId
		});

		yield* markEditRevisionRequested(ctx, edit._id);
		yield* unarchiveSessionIfArchived(ctx, session);
		yield* scheduleRevisionRequestedEmailJob(ctx, round._id);

		return ok({ session, roundNumber });
	});
}
