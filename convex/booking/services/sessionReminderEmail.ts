"use node";

import { logError } from "#convex/shared/lib/logger";
import { ok, okAsync, ResultAsync, safeTry } from "neverthrow";

import type { Doc, Id } from "#convex/_generated/dataModel";
import type { ActionCtx } from "#convex/_generated/server";
import { sendBookingReminderEmailForSession } from "#convex/booking/services/confirmationWorkflow";

import {
	claimReminderMutation,
	selectClaimedReminderSessions,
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

function sendSessionReminderWhenClaimed(
	ctx: ActionCtx,
	bookingId: Id<"bookings">,
	claim: ReminderClaim | null
): ResultAsync<null, never> {
	return safeTry(async function* () {
		yield* ResultAsync.combine(
			selectClaimedReminderSessions(claim).map((session) =>
				deliverClaimedSessionReminderEmail(ctx, bookingId, { session })
			)
		);

		return ok(null);
	});
}

export function sendSessionReminderEmailService(
	ctx: ActionCtx,
	bookingId: Id<"bookings">,
	now: number
): ResultAsync<null, never> {
	return safeTry(async function* () {
		const claim = yield* claimSessionReminderSend(ctx, bookingId, now);
		const result = yield* sendSessionReminderWhenClaimed(ctx, bookingId, claim);

		return ok(result);
	});
}
