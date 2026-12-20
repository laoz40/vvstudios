import { getDurationMinutes, MAX_BOOKING_DURATION_MINUTES } from "#/domain/booking/catalog";
import { okAsync, type ResultAsync } from "neverthrow";
import type { Doc, Id } from "#convex/_generated/dataModel";
import type { MutationCtx, QueryCtx } from "#convex/_generated/server";
import { doSessionWindowsOverlap, type BusyWindow } from "#convex/sessions/lib/calendarTime";
import { okOrThrow } from "#convex/shared/lib/result";
import {
	clearedSessionReservationPatch,
	getReservedTarget,
	sessionHasReservation,
	type SessionReservation
} from "#convex/sessions/lib/reservations";

function writeBookingReservationFields(
	ctx: MutationCtx,
	bookingId: Id<"bookings">,
	fields: {
		reservationCreatedAt: number;
		reservationSessionStartAt: number;
		reservationDuration: string;
	}
) {
	return okOrThrow(ctx.db.patch("bookings", bookingId, fields).then(() => null));
}

function clearBookingReservationFields(ctx: MutationCtx, bookingId: Id<"bookings">) {
	return okOrThrow(
		ctx.db.patch("bookings", bookingId, clearedSessionReservationPatch).then(() => null)
	);
}

export function collectConfirmedBookingsForSlot(
	ctx: QueryCtx | MutationCtx,
	args: { eventBufferMinutes: number; sessionStartAt: number }
) {
	const searchPaddingMs = (MAX_BOOKING_DURATION_MINUTES + args.eventBufferMinutes) * 60 * 1000;
	const searchStartAt = args.sessionStartAt - searchPaddingMs;
	const searchEndAt = args.sessionStartAt + searchPaddingMs;

	return okOrThrow(
		Promise.all([
			ctx.db
				.query("bookings")
				.withIndex("by_status_and_sessionStartAt", (query) =>
					query
						.eq("status", "confirmed")
						.gte("sessionStartAt", searchStartAt)
						.lte("sessionStartAt", searchEndAt)
				)
				.collect(),
			ctx.db
				.query("bookings")
				.withIndex("by_status_and_sessionStartAt", (query) =>
					query
						.eq("status", "email_failed")
						.gte("sessionStartAt", searchStartAt)
						.lte("sessionStartAt", searchEndAt)
				)
				.collect()
		])
	).map((rows) => rows.flat());
}

export function collectActiveReservationBookings(
	ctx: QueryCtx | MutationCtx,
	reservationCreatedAfter: number
) {
	return okOrThrow(
		ctx.db
			.query("bookings")
			.withIndex("by_reservationCreatedAt", (query) =>
				query.gt("reservationCreatedAt", reservationCreatedAfter)
			)
			.collect()
	);
}

export function reservationConflictsWithSlot(args: {
	excludeBookingId?: Id<"bookings">;
	duration: string;
	sessionStartAt: number;
	eventBufferMinutes: number;
	confirmedBookings: Doc<"bookings">[];
	activeReservations: Doc<"bookings">[];
}) {
	const conflictingConfirmedBooking = args.confirmedBookings.some(
		(candidate) =>
			candidate._id !== args.excludeBookingId &&
			doSessionWindowsOverlap({
				firstDuration: args.duration,
				firstStartAt: args.sessionStartAt,
				secondDuration: candidate.duration,
				secondStartAt: candidate.sessionStartAt,
				eventBufferMinutes: args.eventBufferMinutes
			})
	);

	const conflictingReservation = args.activeReservations.some((candidate) => {
		if (candidate._id === args.excludeBookingId) return false;
		const target = getReservedTarget(candidate);

		if (target === null) return false;

		return doSessionWindowsOverlap({
			firstDuration: args.duration,
			firstStartAt: args.sessionStartAt,
			secondDuration: target.duration,
			secondStartAt: target.sessionStartAt,
			eventBufferMinutes: args.eventBufferMinutes
		});
	});

	return conflictingConfirmedBooking || conflictingReservation;
}

export interface SlotConflictCheckArgs {
	duration: string;
	eventBufferMinutes: number;
	excludeBookingId?: Id<"bookings">;
	now: number;
	sessionStartAt: number;
}

export function toActiveReservationBusyWindows(
	activeReservations: Doc<"bookings">[],
	timeMin: string,
	timeMax: string
): BusyWindow[] {
	const rangeStartMs = Date.parse(timeMin);
	const rangeEndMs = Date.parse(timeMax);
	const busyWindows: BusyWindow[] = [];

	for (const booking of activeReservations) {
		const target = getReservedTarget(booking);

		if (target === null) continue;

		const durationMinutes = getDurationMinutes(target.duration);

		if (durationMinutes === null) continue;

		const startMs = target.sessionStartAt;
		const endMs = startMs + durationMinutes * 60 * 1000;

		if (endMs <= rangeStartMs || startMs >= rangeEndMs) continue;

		busyWindows.push({
			start: new Date(startMs).toISOString(),
			end: new Date(endMs).toISOString()
		});
	}

	return busyWindows;
}

export interface ReserveSessionArgs {
	bookingId: Id<"bookings">;
	duration: string;
	eventBufferMinutes: number;
	now: number;
	sessionStartAt: number;
}

export type ReserveSessionOutcome =
	| { outcome: "unavailable" }
	| { outcome: "reserved"; reservation: SessionReservation };

export function writeSessionReservation(
	ctx: MutationCtx,
	args: ReserveSessionArgs,
	session: Doc<"bookings">
): ResultAsync<ReserveSessionOutcome, never> {
	const reservedAt = Math.max(args.now, (session.reservationCreatedAt ?? 0) + 1);

	const reservation = { reservedAt, sessionStartAt: args.sessionStartAt, duration: args.duration };

	return writeBookingReservationFields(ctx, session._id, {
		reservationCreatedAt: reservation.reservedAt,
		reservationSessionStartAt: reservation.sessionStartAt,
		reservationDuration: reservation.duration
	}).map(() => ({ outcome: "reserved", reservation }));
}

export function clearMatchingReservation(
	ctx: MutationCtx,
	bookingId: Id<"bookings">,
	expected: SessionReservation,
	session: Doc<"bookings"> | null
): ResultAsync<{ cleared: boolean }, never> {
	if (session === null || !sessionHasReservation(session, expected))
		return okAsync({ cleared: false });

	return clearBookingReservationFields(ctx, bookingId).map(() => ({ cleared: true }));
}
