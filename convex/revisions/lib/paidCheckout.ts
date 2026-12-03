import { err, ok, okAsync, ResultAsync, type Result } from "neverthrow";
import {
	getEditRevisionState,
	isEditRevisionEligible,
	type RevisionFeedbackRowInput
} from "#/domain/revisions/rules";
import { exhaustiveCheck } from "#/lib/result";
import { internal } from "#convex/_generated/api";
import type { Doc, Id } from "#convex/_generated/dataModel";
import type { MutationCtx, QueryCtx } from "#convex/_generated/server";
import { okOrThrow } from "#convex/shared/lib/result";

// Grace period before cleaning up an awaiting_payment row that never received a Stripe session ID.
const UNLINKED_CHECKOUT_CLEANUP_DELAY_MS = 60_000;

export type PaidRevisionCheckoutError =
	| { reason: "EDIT_NOT_FOUND" }
	| { reason: "EDIT_NOT_DELIVERED" }
	| { reason: "REVISION_WINDOW_CLOSED" }
	| { reason: "FREE_REVISIONS_AVAILABLE" }
	| { reason: "NO_PAID_REVISIONS_LEFT" }
	| { reason: "INVALID_FEEDBACK_ROWS" }
	| { reason: "CHECKOUT_IN_PROGRESS" };

export type CompletePaidRevisionError =
	| { reason: "REVISION_ROUND_NOT_FOUND" }
	| { reason: "STRIPE_SESSION_MISMATCH" };

export function listPendingCheckoutStripeSessionIds(
	rounds: ReadonlyArray<Doc<"revisionRounds">>
): string[] {
	const stripeSessionIds: string[] = [];

	for (const round of rounds) {
		if (round.status === "awaiting_payment" && round.stripeCheckoutSessionId !== undefined) {
			stripeSessionIds.push(round.stripeCheckoutSessionId);
		}
	}

	return stripeSessionIds;
}

export function getNextActionableRoundNumber(rounds: ReadonlyArray<Doc<"revisionRounds">>): number {
	let highestRoundNumber = 0;

	for (const round of rounds) {
		if (round.status === "awaiting_payment") continue;

		if (round.roundNumber > highestRoundNumber) {
			highestRoundNumber = round.roundNumber;
		}
	}

	return highestRoundNumber + 1;
}

export function requireSubmittablePaidRevisionEdit(input: {
	session: Doc<"bookings">;
	edit: Doc<"edits">;
	rounds: ReadonlyArray<Doc<"revisionRounds">>;
	now: number;
}): Result<{ nextRoundNumber: number }, PaidRevisionCheckoutError> {
	if (!isEditRevisionEligible(input.session, input.edit)) {
		return err({ reason: "EDIT_NOT_FOUND" });
	}

	let freeRoundsUsed = 0;
	let paidRoundsUsed = 0;

	for (const round of input.rounds) {
		if (round.status === "awaiting_payment") continue;

		if (round.billingKind === "free") {
			freeRoundsUsed += 1;
		} else {
			paidRoundsUsed += 1;
		}
	}

	const { state } = getEditRevisionState({
		addOn: input.edit.addOn,
		deliveredAt: input.edit.deliveredAt,
		revisionWindowEndsAt: input.edit.revisionWindowEndsAt,
		freeRoundsUsed,
		paidRoundsUsed,
		now: input.now
	});

	switch (state.kind) {
		case "not_delivered":
			return err({ reason: "EDIT_NOT_DELIVERED" });
		case "open_free":
			return err({ reason: "FREE_REVISIONS_AVAILABLE" });
		case "closed":
			return err({
				reason:
					state.closedReason === "allowance_exhausted"
						? "NO_PAID_REVISIONS_LEFT"
						: "REVISION_WINDOW_CLOSED"
			});
		case "open_paid":
			return ok({ nextRoundNumber: getNextActionableRoundNumber(input.rounds) });
		default:
			return exhaustiveCheck(state);
	}
}

export function selectStalePendingRevisionRounds(
	rounds: ReadonlyArray<Doc<"revisionRounds">>,
	expiredStripeSessionIds: ReadonlyArray<string>,
	now: number
): Result<Id<"revisionRounds">[], { reason: "CHECKOUT_IN_PROGRESS" }> {
	const expiredSet = new Set(expiredStripeSessionIds);
	const staleRoundIds: Id<"revisionRounds">[] = [];

	for (const round of rounds) {
		if (round.status !== "awaiting_payment") continue;

		const isExpiredLinked =
			round.stripeCheckoutSessionId !== undefined && expiredSet.has(round.stripeCheckoutSessionId);

		const isStaleUnlinked =
			round.stripeCheckoutSessionId === undefined &&
			now - round.requestedAt > UNLINKED_CHECKOUT_CLEANUP_DELAY_MS;

		if (isExpiredLinked || isStaleUnlinked) {
			staleRoundIds.push(round._id);
		} else {
			return err({ reason: "CHECKOUT_IN_PROGRESS" });
		}
	}

	return ok(staleRoundIds);
}

export function deleteRevisionRounds(
	ctx: MutationCtx,
	roundIds: ReadonlyArray<Id<"revisionRounds">>
) {
	return ResultAsync.combine(
		roundIds.map((roundId) => okOrThrow(ctx.db.delete("revisionRounds", roundId)))
	);
}

export function insertPendingPaidRevisionRound(
	ctx: MutationCtx,
	record: {
		bookingId: Id<"bookings">;
		editId: Id<"edits">;
		roundNumber: number;
		feedbackRows: RevisionFeedbackRowInput[];
		requestedAt: number;
	}
) {
	return okOrThrow(
		ctx.db.insert("revisionRounds", {
			bookingId: record.bookingId,
			editId: record.editId,
			roundNumber: record.roundNumber,
			billingKind: "paid",
			status: "awaiting_payment",
			feedbackRows: record.feedbackRows,
			requestedAt: record.requestedAt
		})
	);
}

export function requirePendingPaidRevisionRound(
	round: Doc<"revisionRounds"> | null
): Result<Doc<"revisionRounds">, { reason: "REVISION_ROUND_NOT_FOUND" }> {
	if (round === null || round.status !== "awaiting_payment") {
		return err({ reason: "REVISION_ROUND_NOT_FOUND" });
	}

	return ok(round);
}

export function patchPendingRoundStripeSessionId(
	ctx: MutationCtx,
	revisionRoundId: Id<"revisionRounds">,
	stripeCheckoutSessionId: string
) {
	return okOrThrow(ctx.db.patch("revisionRounds", revisionRoundId, { stripeCheckoutSessionId }));
}

export function loadRevisionRoundByStripeSessionId(ctx: QueryCtx, stripeCheckoutSessionId: string) {
	return okOrThrow(
		ctx.db
			.query("revisionRounds")
			.withIndex("by_stripeCheckoutSessionId", (q) =>
				q.eq("stripeCheckoutSessionId", stripeCheckoutSessionId)
			)
			.unique()
	);
}

export function loadOptionalBookingRow(ctx: QueryCtx, bookingId: Id<"bookings"> | null) {
	if (bookingId === null) {
		return okAsync<Doc<"bookings"> | null>(null);
	}

	return okOrThrow(ctx.db.get("bookings", bookingId));
}

export function deleteRevisionRoundIfPending(
	ctx: MutationCtx,
	roundId: Id<"revisionRounds">,
	status: Doc<"revisionRounds">["status"] | "not_found"
) {
	if (status !== "awaiting_payment") {
		return okAsync({ outcome: "not_pending" as const, deleted: false });
	}

	return okOrThrow(ctx.db.delete("revisionRounds", roundId)).map(() => ({
		outcome: "abandoned" as const,
		deleted: true
	}));
}

export function deletePendingRoundIfPresent(ctx: MutationCtx, round: Doc<"revisionRounds"> | null) {
	if (round === null || round.status !== "awaiting_payment") {
		return okAsync<{ deleted: boolean; bookingId: Id<"bookings"> | null }>({
			deleted: false,
			bookingId: null
		});
	}

	return okOrThrow(ctx.db.delete("revisionRounds", round._id)).map(() => ({
		deleted: true,
		bookingId: round.bookingId
	}));
}

export function scheduleUnlinkedRevisionCheckoutCleanup(
	ctx: MutationCtx,
	revisionRoundId: Id<"revisionRounds">
): ResultAsync<Id<"_scheduled_functions">, never> {
	return okOrThrow(
		ctx.scheduler.runAfter(
			UNLINKED_CHECKOUT_CLEANUP_DELAY_MS,
			internal.revisions.checkout.cleanupUnlinkedRevisionCheckout,
			{ revisionRoundId }
		)
	);
}

export function deleteUnlinkedPendingRoundIfPresent(
	ctx: MutationCtx,
	round: Doc<"revisionRounds"> | null
) {
	if (
		round === null ||
		round.status !== "awaiting_payment" ||
		round.stripeCheckoutSessionId !== undefined
	) {
		return okAsync<{ deleted: boolean; bookingId: Id<"bookings"> | null }>({
			deleted: false,
			bookingId: null
		});
	}

	return okOrThrow(ctx.db.delete("revisionRounds", round._id)).map(() => ({
		deleted: true,
		bookingId: round.bookingId
	}));
}

export function normalizeRevisionRoundId(
	ctx: QueryCtx,
	rawRevisionRoundId: string
): Result<Id<"revisionRounds">, { reason: "REVISION_ROUND_NOT_FOUND" }> {
	const id = ctx.db.normalizeId("revisionRounds", rawRevisionRoundId);

	return id === null ? err({ reason: "REVISION_ROUND_NOT_FOUND" }) : ok(id);
}

export function validateRevisionCheckoutOwnership(
	session: Doc<"bookings">,
	round: Doc<"revisionRounds"> | null,
	stripeSessionId: string
): Result<{ status: Doc<"revisionRounds">["status"] | "not_found" }, CompletePaidRevisionError> {
	if (round === null) {
		return ok({ status: "not_found" });
	}

	if (round.bookingId !== session._id || round.billingKind !== "paid") {
		return err({ reason: "REVISION_ROUND_NOT_FOUND" });
	}

	if (round.stripeCheckoutSessionId !== stripeSessionId) {
		return err({ reason: "STRIPE_SESSION_MISMATCH" });
	}

	return ok({ status: round.status });
}

export function validatePaidRevisionActivation(
	round: Doc<"revisionRounds"> | null,
	stripeSessionId: string
): Result<
	{ kind: "already_activated" } | { kind: "activate"; round: Doc<"revisionRounds"> },
	CompletePaidRevisionError
> {
	if (round === null || round.billingKind !== "paid") {
		return err({ reason: "REVISION_ROUND_NOT_FOUND" });
	}

	if (
		round.stripeCheckoutSessionId !== undefined &&
		round.stripeCheckoutSessionId !== stripeSessionId
	) {
		return err({ reason: "STRIPE_SESSION_MISMATCH" });
	}

	if (round.status !== "awaiting_payment") {
		return ok({ kind: "already_activated" });
	}

	return ok({ kind: "activate", round });
}

export function patchActivatedPaidRevisionRound(
	ctx: MutationCtx,
	revisionRoundId: Id<"revisionRounds">,
	patch: {
		roundNumber: number;
		requestedAt: number;
		dueAt: number;
		stripeCheckoutSessionId: string;
	}
) {
	return okOrThrow(
		ctx.db.patch("revisionRounds", revisionRoundId, {
			status: "requested",
			roundNumber: patch.roundNumber,
			requestedAt: patch.requestedAt,
			dueAt: patch.dueAt,
			stripeCheckoutSessionId: patch.stripeCheckoutSessionId
		})
	);
}

export function requirePaidRevisionSessionAndEdit(
	session: Doc<"bookings"> | null,
	edit: Doc<"edits"> | null
): Result<
	{ session: Doc<"bookings">; edit: Doc<"edits"> },
	{ reason: "REVISION_ROUND_NOT_FOUND" }
> {
	if (session === null || edit === null) {
		return err({ reason: "REVISION_ROUND_NOT_FOUND" });
	}

	return ok({ session, edit });
}
