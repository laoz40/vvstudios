import { MAX_BOOKING_DURATION_MINUTES } from "#/domain/booking/catalog";
import { okAsync, type ResultAsync } from "neverthrow";
import type { Doc, Id } from "#convex/_generated/dataModel";
import type { MutationCtx } from "#convex/_generated/server";
import { doSessionWindowsOverlap } from "#convex/sessions/lib/calendarTime";
import { okOrThrow } from "#convex/shared/lib/result";
import {
	clearedSessionReservationPatch,
	getReservedTarget,
	sessionHasReservation,
	SLOT_RESERVATION_TTL_MS,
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

function collectConfirmedBookingsInWindow(
	ctx: MutationCtx,
	args: { searchStartAt: number; searchEndAt: number }
) {
	return okOrThrow(
		Promise.all([
			ctx.db
				.query("bookings")
				.withIndex("by_status_and_sessionStartAt", (query) =>
					query
						.eq("status", "confirmed")
						.gte("sessionStartAt", args.searchStartAt)
						.lte("sessionStartAt", args.searchEndAt)
				)
				.collect(),
			ctx.db
				.query("bookings")
				.withIndex("by_status_and_sessionStartAt", (query) =>
					query
						.eq("status", "email_failed")
						.gte("sessionStartAt", args.searchStartAt)
						.lte("sessionStartAt", args.searchEndAt)
				)
				.collect()
		])
	).map((rows) => rows.flat());
}

function collectActiveReservationBookings(ctx: MutationCtx, reservationCreatedAfter: number) {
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
	session: Doc<"bookings">;
	duration: string;
	sessionStartAt: number;
	eventBufferMinutes: number;
	confirmedBookings: Doc<"bookings">[];
	activeReservations: Doc<"bookings">[];
}) {
	const conflictingConfirmedBooking = args.confirmedBookings.some(
		(candidate) =>
			candidate._id !== args.session._id &&
			doSessionWindowsOverlap({
				firstDuration: args.duration,
				firstStartAt: args.sessionStartAt,
				secondDuration: candidate.duration,
				secondStartAt: candidate.sessionStartAt,
				eventBufferMinutes: args.eventBufferMinutes
			})
	);

	const conflictingReservation = args.activeReservations.some((candidate) => {
		if (candidate._id === args.session._id) return false;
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

export interface ReservationContext {
	ctx: MutationCtx;
	args: ReserveSessionArgs;
	session: Doc<"bookings">;
}

export function loadConfirmedReservationBookings(context: ReservationContext) {
	const searchPaddingMs =
		(MAX_BOOKING_DURATION_MINUTES + context.args.eventBufferMinutes) * 60 * 1000;

	return collectConfirmedBookingsInWindow(context.ctx, {
		searchStartAt: context.args.sessionStartAt - searchPaddingMs,
		searchEndAt: context.args.sessionStartAt + searchPaddingMs
	}).map((confirmedBookings) => ({ ...context, confirmedBookings }));
}

interface ConfirmedReservationContext extends ReservationContext {
	confirmedBookings: Doc<"bookings">[];
}

interface LoadedReservationContext extends ConfirmedReservationContext {
	activeReservations: Doc<"bookings">[];
}

export function loadActiveReservationBookings(context: ConfirmedReservationContext) {
	return collectActiveReservationBookings(
		context.ctx,
		context.args.now - SLOT_RESERVATION_TTL_MS
	).map((activeReservations) => ({ ...context, activeReservations }));
}

export function writeAvailableReservation(
	context: LoadedReservationContext
): ResultAsync<ReserveSessionOutcome, never> {
	const { ctx, args, session, confirmedBookings, activeReservations } = context;

	if (
		reservationConflictsWithSlot({
			session,
			duration: args.duration,
			sessionStartAt: args.sessionStartAt,
			eventBufferMinutes: args.eventBufferMinutes,
			confirmedBookings,
			activeReservations
		})
	)
		return okAsync({ outcome: "unavailable" });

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
