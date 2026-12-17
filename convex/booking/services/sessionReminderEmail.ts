"use node";

import { logError } from "#convex/shared/lib/logger";
import { ok, okAsync, type ResultAsync, safeTry } from "neverthrow";

import type { Doc, Id } from "#convex/_generated/dataModel";
import type { ActionCtx } from "#convex/_generated/server";
import { sendBookingReminderEmailForSession } from "#convex/booking/services/confirmationWorkflow";

import {
	claimReminderMutation,
	markReminderSentAfterEmail,
	markReminderFailedAfterEmailError
} from "#convex/booking/lib/sessionReminderEmailSteps";

interface ReminderClaim {
	session: Doc<"bookings">;
}

function claimSessionReminderSend(
	ctx: ActionCtx,
	bookingId: Id<"bookings">,
	now: number
): ResultAsync<ReminderClaim | null, never> {
	return claimReminderMutation(ctx, bookingId, now).orElse((error) => {
		logError({ operation: "reminders.claimSession", bookingId, reason: error.reason });

		return okAsync(null);
	});
}

export function deliverClaimedSessionReminderEmail(
	ctx: ActionCtx,
	bookingId: Id<"bookings">,
	claim: ReminderClaim
): ResultAsync<null, never> {
	return safeTry(async function* () {
		yield* sendBookingReminderEmailForSession(ctx, claim.session);
		const result = yield* markReminderSentAfterEmail(ctx, bookingId);

		return ok(result);
	}).orElse((reminderError: { reason: string }) =>
		markReminderFailedAfterEmailError(ctx, bookingId, reminderError)
	);
}

export function sendSessionReminderEmailService(
	ctx: ActionCtx,
	bookingId: Id<"bookings">,
	now: number
): ResultAsync<null, never> {
	return safeTry(async function* () {
		const claim = yield* claimSessionReminderSend(ctx, bookingId, now);

		if (claim === null) return ok(null);

		return ok(yield* deliverClaimedSessionReminderEmail(ctx, bookingId, claim));
	});
}
