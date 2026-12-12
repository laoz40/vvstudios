"use node";

import { ok, safeTry } from "neverthrow";
import { v } from "convex/values";
import { tupleErr, tupleOk, type Result } from "#/lib/result";
import { action } from "#convex/_generated/server";
import {
	lockEditForEmail,
	recordDeliverablesEmailResult,
	sendClientDeliverablesEmail,
	type SendDeliverablesError
} from "#convex/editor/services/deliverablesEmail";
import { emailAdminsForEditReview } from "#convex/editor/services/deliverablesReviewReadyEmail";
import { loadSessionForSessionWideDelivery } from "#convex/editor/services/loadSessionForDeliverables";

export const sendSessionDeliverablesEmail = action({
	args: { bookingId: v.id("bookings"), editorNotes: v.optional(v.string()) },
	handler: (ctx, args): Promise<Result<null, SendDeliverablesError>> =>
		safeTry(async function* () {
			const session = yield* loadSessionForSessionWideDelivery(ctx, args.bookingId);

			// The old session-wide flow treats a completed session as already delivered.
			if (session.editStatus === "completed") {
				return ok(null);
			}

			return ok(yield* sendClientDeliverablesEmail(ctx, session, args.editorNotes));
		}).match(tupleOk, tupleErr)
});

const sendEditArgs = {
	bookingId: v.id("bookings"),
	editId: v.id("edits"),
	notes: v.optional(v.string()),
	revisionRoundIds: v.optional(v.array(v.id("revisionRounds")))
};

export const sendEditToClient = action({
	args: sendEditArgs,
	handler: (
		ctx,
		{ bookingId, editId, notes, revisionRoundIds }
	): Promise<Result<null, SendDeliverablesError>> =>
		safeTry(async function* () {
			const { session, editAddOn, editLabel, feedbackToken, lock, idempotencyKey } =
				yield* lockEditForEmail(ctx, { bookingId, editId, revisionRoundIds }, "client");

			const sendResult = await sendClientDeliverablesEmail(ctx, session, notes, {
				addOn: editAddOn,
				feedbackToken,
				label: editLabel,
				idempotencyKey,
				isRevision: revisionRoundIds !== undefined
			});

			yield* recordDeliverablesEmailResult(ctx, lock, sendResult, feedbackToken);

			return sendResult;
		}).match(tupleOk, tupleErr)
});

export const sendEditForStudioReview = action({
	args: sendEditArgs,
	handler: (
		ctx,
		{ bookingId, editId, notes, revisionRoundIds }
	): Promise<Result<null, SendDeliverablesError>> =>
		safeTry(async function* () {
			const { session, editLabel, editorName, selectedRoundNumbers, lock, idempotencyKey } =
				yield* lockEditForEmail(ctx, { bookingId, editId, revisionRoundIds }, "admin_review");

			const sendResult = await emailAdminsForEditReview(ctx, session._id, {
				clientName: session.name,
				editLabel,
				editorName,
				editorNotes: notes,
				idempotencyKey,
				revisionRoundNumbers: selectedRoundNumbers.length > 0 ? selectedRoundNumbers : undefined,
				sessionDate: session.date
			});

			yield* recordDeliverablesEmailResult(ctx, lock, sendResult);

			return sendResult;
		}).match(tupleOk, tupleErr)
});
