import { err, ok, ResultAsync, safeTry } from "neverthrow";
import type { Id } from "#convex/_generated/dataModel";
import type { MutationCtx, QueryCtx } from "#convex/_generated/server";
import { getBookingRow } from "#convex/sessions/lib/lookup";
import {
	SLOT_RESERVATION_TTL_MS,
	type SessionReservation
} from "#convex/sessions/lib/reservations";
import {
	clearMatchingReservation,
	collectActiveReservationBookings,
	collectConfirmedBookingsForSlot,
	reservationConflictsWithSlot,
	toActiveReservationBusyWindows,
	writeSessionReservation,
	type ReserveSessionArgs,
	type SlotConflictCheckArgs
} from "#convex/sessions/lib/reservationsSteps";
import { getSessionFromDb } from "#convex/sessions/services/lookup";

function hasConflictingStudioSlot(
	ctx: QueryCtx | MutationCtx,
	args: SlotConflictCheckArgs
): ResultAsync<boolean, never> {
	return ResultAsync.combine([
		collectConfirmedBookingsForSlot(ctx, args),
		collectActiveReservationBookings(ctx, args.now - SLOT_RESERVATION_TTL_MS)
	]).map(([confirmedBookings, activeReservations]) =>
		reservationConflictsWithSlot({
			excludeBookingId: args.excludeBookingId,
			duration: args.duration,
			sessionStartAt: args.sessionStartAt,
			eventBufferMinutes: args.eventBufferMinutes,
			confirmedBookings,
			activeReservations
		})
	);
}

export function reserveSessionTime(ctx: MutationCtx, args: ReserveSessionArgs) {
	return safeTry(async function* () {
		const session = yield* getSessionFromDb(ctx, args.bookingId);

		const hasConflict = yield* hasConflictingStudioSlot(ctx, {
			excludeBookingId: session._id,
			duration: args.duration,
			sessionStartAt: args.sessionStartAt,
			eventBufferMinutes: args.eventBufferMinutes,
			now: args.now
		});

		if (hasConflict) return ok({ outcome: "unavailable" as const });

		return ok(yield* writeSessionReservation(ctx, args, session));
	});
}

export function unreserveSessionTime(
	ctx: MutationCtx,
	bookingId: Id<"bookings">,
	expected: SessionReservation
) {
	return safeTry(async function* () {
		const session = yield* getBookingRow(ctx, bookingId);

		return ok(yield* clearMatchingReservation(ctx, bookingId, expected, session));
	});
}

export function listActiveReservationBusyWindows(
	ctx: QueryCtx,
	args: { now: number; timeMax: string; timeMin: string }
) {
	return collectActiveReservationBookings(ctx, args.now - SLOT_RESERVATION_TTL_MS).map(
		(activeReservations) =>
			toActiveReservationBusyWindows(activeReservations, args.timeMin, args.timeMax)
	);
}

export function rejectConflictingStudioSlot(
	ctx: QueryCtx | MutationCtx,
	args: SlotConflictCheckArgs
): ResultAsync<null, { reason: "BOOKING_TIME_UNAVAILABLE" }> {
	return safeTry(async function* () {
		const hasConflict = yield* hasConflictingStudioSlot(ctx, args);

		if (hasConflict) return err({ reason: "BOOKING_TIME_UNAVAILABLE" as const });

		return ok(null);
	});
}
