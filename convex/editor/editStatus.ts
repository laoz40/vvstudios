import { v } from "convex/values";
import { ok, safeTry } from "neverthrow";
import { tupleErr, tupleOk } from "#/lib/result";
import { internalMutation, mutation } from "#convex/_generated/server";
import {
	loadEditAccess,
	authorizeAndLockDeliverablesEmail,
	saveEditingStatus,
	saveEditDeliverablesEmailResult,
	updateSessionStatusFromEdits
} from "#convex/editor/services/editDelivery";
import { getOrCreateSessionFeedbackToken } from "#convex/revisions/services/feedbackSession";
import { getSessionFromDb } from "#convex/sessions/services/lookup";
import { editWorkStatusValidator } from "#convex/schema";

const editIdentity = { bookingId: v.id("bookings"), editId: v.id("edits") };

const emailRecipient = v.union(v.literal("client"), v.literal("admin_review"));

const optionalRevisionRoundIds = v.optional(v.array(v.id("revisionRounds")));

export const updateEditStatus = mutation({
	args: { ...editIdentity, status: editWorkStatusValidator },
	handler: (ctx, args) =>
		safeTry(async function* () {
			const access = yield* loadEditAccess(ctx, args, "update:deliverables");
			yield* saveEditingStatus(ctx, access, args.status);

			return ok(yield* updateSessionStatusFromEdits(ctx, access.session));
		}).match(tupleOk, tupleErr)
});

export const lockEditForDeliverablesEmail = internalMutation({
	args: {
		...editIdentity,
		recipient: emailRecipient,
		lockId: v.string(),
		revisionRoundIds: optionalRevisionRoundIds
	},
	handler: (ctx, args) =>
		safeTry(async function* () {
			const access = yield* loadEditAccess(
				ctx,
				args,
				args.recipient === "client" ? "send:deliverables-email" : "update:deliverables"
			);

			const sender = yield* authorizeAndLockDeliverablesEmail(ctx, access, args);

			const feedbackToken =
				args.recipient === "client" && sender.hasRemainingRevisions
					? yield* getOrCreateSessionFeedbackToken(ctx, access.session, access.edit)
					: undefined;

			return ok({
				session: access.session,
				editLabel: access.edit.label,
				editAddOn: access.edit.addOn,
				feedbackToken,
				editorName: sender.editorName,
				previousDeliveryAt: sender.previousDeliveryAt,
				selectedRoundNumbers: sender.selectedRoundNumbers
			});
		}).match(tupleOk, tupleErr)
});

export const recordDeliverablesEmailResult = internalMutation({
	args: {
		...editIdentity,
		recipient: emailRecipient,
		lockId: v.string(),
		revisionRoundIds: optionalRevisionRoundIds,
		outcome: v.union(
			v.object({
				kind: v.literal("sent"),
				sentAt: v.number(),
				revisionWindowEndsAt: v.optional(v.number())
			}),
			v.object({ kind: v.literal("failed") })
		)
	},
	handler: (ctx, args) =>
		safeTry(async function* () {
			const session = yield* getSessionFromDb(ctx, args.bookingId);
			yield* saveEditDeliverablesEmailResult(ctx, session, args);

			if (args.outcome.kind === "sent") {
				yield* updateSessionStatusFromEdits(ctx, session, args.outcome.sentAt);
			}

			return ok(null);
		}).match(tupleOk, tupleErr)
});

export const recheckSessionCompletion = internalMutation({
	args: { bookingId: v.id("bookings") },
	handler: (ctx, args) =>
		safeTry(async function* () {
			const session = yield* getSessionFromDb(ctx, args.bookingId);

			if (session.editStatusScope !== "edit" || session.editStatus !== "review") {
				return ok(null);
			}

			return ok(yield* updateSessionStatusFromEdits(ctx, session));
		}).match(tupleOk, tupleErr)
});
