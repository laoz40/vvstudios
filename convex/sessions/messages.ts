import { v } from "convex/values";
import { err, ok, safeTry } from "neverthrow";
import { tupleErr, tupleOk } from "#/lib/result";
import { mutation, query } from "#convex/_generated/server";
import {
	readConversation,
	postMessage,
	notifyEditor,
	notifyAdmin
} from "#convex/sessions/services/messages";

export const list = query({
	args: { bookingId: v.id("bookings") },
	handler: (ctx, { bookingId }) => readConversation(ctx, bookingId).match(tupleOk, tupleErr)
});

export const send = mutation({
	args: { bookingId: v.id("bookings"), text: v.string() },
	handler: (ctx, { bookingId, text }) =>
		safeTry(async function* () {
			const message = text.trim();

			if (!message) return err({ reason: "EMPTY_MESSAGE" as const });
			const { session, admin } = yield* postMessage(ctx, bookingId, message);
			const notify = admin ? notifyEditor : notifyAdmin;

			return ok(yield* notify(ctx, session, message));
		}).match(tupleOk, tupleErr)
});
