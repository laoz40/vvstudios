import { err, ok, type Result } from "neverthrow";
import type { Doc, Id } from "#convex/_generated/dataModel";
import type { MutationCtx, QueryCtx } from "#convex/_generated/server";
import { REMINDER_BATCH_SIZE } from "#convex/shared/lib/reminderScheduleTime";
import { okOrThrow } from "#convex/shared/lib/result";
import { isConfirmedSessionStatus } from "#convex/shared/lib/status";

interface ReminderBookingArgs {
	bookingId: Id<"bookings">;
}

interface ReminderBookingTimestampArgs extends ReminderBookingArgs {
	now: number;
}

interface ReminderBookingFailureArgs extends ReminderBookingArgs {
	failureCode: string;
}

export function validateSendableUnclaimedReminder(
	session: Doc<"bookings">
): Result<
	Doc<"bookings">,
	{ reason: "BOOKING_NOT_SENDABLE" } | { reason: "BOOKING_ALREADY_CLAIMED_OR_SENT" }
> {
	if (!isConfirmedSessionStatus(session.status)) {
		return err({ reason: "BOOKING_NOT_SENDABLE" });
	}

	if (session.reminderEmailSentAt || session.reminderEmailClaimedAt) {
		return err({ reason: "BOOKING_ALREADY_CLAIMED_OR_SENT" });
	}

	return ok(session);
}

export function takeConfirmedBookingsInReminderWindow(
	ctx: QueryCtx,
	args: { dayStart: number; dayEnd: number; limit?: number }
) {
	return okOrThrow(
		ctx.db
			.query("bookings")
			.withIndex("by_status_and_reminderEmailSentAt_and_sessionStartAt", (indexQuery) =>
				indexQuery
					.eq("status", "confirmed")
					.eq("reminderEmailSentAt", undefined)
					.gte("sessionStartAt", args.dayStart)
					.lt("sessionStartAt", args.dayEnd)
			)
			.take(args.limit ?? REMINDER_BATCH_SIZE)
	);
}

export function patchSessionReminderEmailClaimed(
	ctx: MutationCtx,
	args: ReminderBookingTimestampArgs
) {
	return okOrThrow(
		ctx.db
			.patch("bookings", args.bookingId, {
				reminderEmailClaimedAt: args.now,
				reminderEmailFailureCode: undefined
			})
			.then(() => null)
	);
}

export function patchSessionReminderEmailSent(
	ctx: MutationCtx,
	args: ReminderBookingTimestampArgs
) {
	return okOrThrow(
		ctx.db
			.patch("bookings", args.bookingId, {
				reminderEmailClaimedAt: undefined,
				reminderEmailSentAt: args.now,
				reminderEmailFailureCode: undefined
			})
			.then(() => null)
	);
}

export function patchSessionReminderEmailFailed(
	ctx: MutationCtx,
	args: ReminderBookingFailureArgs
) {
	return okOrThrow(
		ctx.db
			.patch("bookings", args.bookingId, {
				reminderEmailClaimedAt: undefined,
				reminderEmailFailureCode: args.failureCode
			})
			.then(() => null)
	);
}
