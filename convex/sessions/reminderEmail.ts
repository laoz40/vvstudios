"use node";

import { v } from "convex/values";
import { tupleErr, tupleOk } from "#/lib/result";
import { internalAction } from "#convex/_generated/server";
import { sendSessionReminderEmailService } from "#convex/booking/services/sessionReminderEmail";

export const sendSessionReminderEmail = internalAction({
	args: { bookingId: v.id("bookings") },
	handler: (ctx, args) =>
		sendSessionReminderEmailService(ctx, args.bookingId, Date.now()).match(tupleOk, tupleErr)
});
