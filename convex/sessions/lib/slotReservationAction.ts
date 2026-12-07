import { err, ok, type Result, type ResultAsync } from "neverthrow";
import { internal } from "#convex/_generated/api";
import type { Id } from "#convex/_generated/dataModel";
import type { ActionCtx } from "#convex/_generated/server";
import type { SessionReservation } from "#convex/sessions/lib/reservations";
import type { SaveClientSessionRescheduleArgs } from "#convex/sessions/lib/schedulingArgs";
import { fromConvexTuple } from "#convex/shared/lib/result";

export type ReserveSessionSlotResult =
	| { outcome: "reserved"; reservation: SessionReservation }
	| { outcome: "unavailable" };

export function reserveSessionReservation(
	ctx: ActionCtx,
	args: {
		bookingId: Id<"bookings">;
		duration: string;
		eventBufferMinutes: number;
		sessionStartAt: number;
	}
): ResultAsync<ReserveSessionSlotResult, { reason: "BOOKING_NOT_FOUND" }> {
	return fromConvexTuple(
		ctx.runMutation(internal.sessions.scheduling.reserveSessionReservation, {
			bookingId: args.bookingId,
			duration: args.duration,
			eventBufferMinutes: args.eventBufferMinutes,
			now: Date.now(),
			sessionStartAt: args.sessionStartAt
		})
	);
}

export function requireAvailableReservation(
	reservationResult: ReserveSessionSlotResult
): Result<SessionReservation, { reason: "BOOKING_TIME_UNAVAILABLE" }> {
	if (reservationResult.outcome === "unavailable") {
		return err({ reason: "BOOKING_TIME_UNAVAILABLE" as const });
	}

	return ok(reservationResult.reservation);
}

export function clearSessionReservation(
	ctx: ActionCtx,
	args: { bookingId: Id<"bookings">; reservation: SessionReservation }
): ResultAsync<{ cleared: boolean }, never> {
	return fromConvexTuple(
		ctx.runMutation(internal.sessions.scheduling.clearSessionReservation, args)
	);
}

export function saveClientSessionReschedule(
	ctx: ActionCtx,
	args: SaveClientSessionRescheduleArgs
): ResultAsync<
	null,
	{ reason: "BOOKING_NOT_FOUND" | "BOOKING_TIME_UNAVAILABLE" | "BOOKING_INVALID_DURATION" }
> {
	return fromConvexTuple(
		ctx.runMutation(internal.sessions.scheduling.saveClientSessionReschedule, args)
	);
}
