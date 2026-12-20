import { ok, ResultAsync, safeTry } from "neverthrow";
import type { Id } from "#convex/_generated/dataModel";
import type { MutationCtx, QueryCtx } from "#convex/_generated/server";
import { getBookingRow } from "#convex/sessions/lib/lookup";
import {
	SLOT_RESERVATION_TTL_MS,
	type SessionReservation
} from "#convex/sessions/lib/reservations";
import {
	collectActiveReservationBookings,
	collectConfirmedBookingsForSlot,
	loadConfirmedReservationBookings,
	loadActiveReservationBookings,
	requireNonConflictingStudioSlot,
	toActiveReservationBusyWindows,
	writeAvailableReservation,
	clearMatchingReservation,
	type ReserveSessionArgs,
	type SlotConflictCheckArgs
} from "#convex/sessions/lib/reservationsSteps";
import { getSessionFromDb } from "#convex/sessions/services/lookup";

export function reserveSessionTime(ctx: MutationCtx, args: ReserveSessionArgs) {
	return safeTry(async function* () {
		const session = yield* getSessionFromDb(ctx, args.bookingId);
		const reservationInput = { ctx, args, session };
		const confirmedBookings = yield* loadConfirmedReservationBookings(reservationInput);
		const activeBookings = yield* loadActiveReservationBookings(confirmedBookings);

		return ok(yield* writeAvailableReservation(activeBookings));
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
) {
	return safeTry(async function* () {
		const [confirmedBookings, activeReservations] = yield* ResultAsync.combine([
			collectConfirmedBookingsForSlot(ctx, args),
			collectActiveReservationBookings(ctx, args.now - SLOT_RESERVATION_TTL_MS)
		]);

		yield* requireNonConflictingStudioSlot({
			excludeBookingId: args.excludeBookingId,
			duration: args.duration,
			sessionStartAt: args.sessionStartAt,
			eventBufferMinutes: args.eventBufferMinutes,
			confirmedBookings,
			activeReservations
		});

		return ok(null);
	});
}
