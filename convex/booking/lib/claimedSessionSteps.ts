"use node";

import type { calendar_v3 } from "googleapis/build/src/apis/calendar/v3";

import { err, ok, okAsync, type Result, type ResultAsync } from "neverthrow";

import { internal } from "#convex/_generated/api";
import type { Doc, Id } from "#convex/_generated/dataModel";
import type { ActionCtx } from "#convex/_generated/server";
import type { ReserveSessionSlotResult } from "#convex/sessions/lib/slotReservationAction";

import type { getGoogleCalendarClient } from "#convex/googleCalendar/lib/googleCalendarClient";
import { fromConvexTuple } from "#convex/shared/lib/result";
import { logError } from "#convex/shared/lib/logger";
import {
	buildSessionCalendarEventPayload,
	toSessionCalendarEventDetails
} from "#convex/sessions/lib/calendarEventPayload";

import type { SessionReservation } from "#convex/sessions/lib/reservations";

import type { CompleteClaimedSessionSuccess } from "#convex/booking/lib/confirmationSteps";
import { isConfirmedSessionStatus } from "#convex/shared/lib/status";

interface FailBookingConfirmationMutationArgs {
	bookingId: Id<"bookings">;
	failureCode: string;
	reservation?: SessionReservation;
}

function failBookingConfirmation(
	ctx: ActionCtx,
	bookingId: Id<"bookings">,
	failureCode: string,
	reservation?: SessionReservation
) {
	const mutationArgs: FailBookingConfirmationMutationArgs = { bookingId, failureCode };

	if (reservation) {
		mutationArgs.reservation = reservation;
	}

	return fromConvexTuple(
		ctx.runMutation(internal.booking.confirmation.markBookingConfirmationFailed, mutationArgs)
	);
}

export type CompleteClaimedSessionError =
	| { reason: "BOOKING_NOT_FOUND" }
	| { reason: "BOOKING_CONFIRMATION_NOT_CLAIMED" }
	| { reason: "BOOKING_RESERVATION_MISMATCH" }
	| { reason: "GOOGLE_CALENDAR_AUTH_FAILED" }
	| { reason: "GOOGLE_CALENDAR_AVAILABILITY_FAILED" }
	| { reason: "GOOGLE_CALENDAR_RATE_LIMITED" };

export type GoogleCalendarClient = ReturnType<typeof getGoogleCalendarClient>;

interface ClaimedSessionStepDone {
	kind: "done";
	outcome: CompleteClaimedSessionSuccess;
}

export type VerifyClaimedBookingScheduleResult = { kind: "schedulable" } | ClaimedSessionStepDone;

export type ReserveClaimedBookingSlotResult =
	| { kind: "reserved"; reservation: SessionReservation }
	| ClaimedSessionStepDone;

export type InsertClaimedBookingCalendarEventResult =
	| { kind: "created"; googleEventId: string | undefined }
	| ClaimedSessionStepDone;

export type LoadedClaimedSession =
	| { kind: "done"; outcome: CompleteClaimedSessionSuccess }
	| { kind: "pending"; session: Doc<"bookings"> };

type PreparedClaimedCalendarEvent =
	| { kind: "ready"; body: calendar_v3.Schema$Event }
	| ClaimedSessionStepDone;

export function selectPendingClaimedSessions(loaded: LoadedClaimedSession) {
	return loaded.kind === "pending" ? [loaded.session] : [];
}

export function selectSchedulableClaimedSessions(
	schedule: VerifyClaimedBookingScheduleResult,
	session: Doc<"bookings">
) {
	return schedule.kind === "schedulable" ? [session] : [];
}

export function selectClaimedBookingReservations(hold: ReserveClaimedBookingSlotResult) {
	return hold.kind === "reserved" ? [hold.reservation] : [];
}

export function selectCreatedClaimedCalendarEvents(
	calendar: InsertClaimedBookingCalendarEventResult
) {
	return calendar.kind === "created" ? [calendar] : [];
}

export function selectConfirmedClaimedBookings(saved: boolean, session: Doc<"bookings">) {
	return saved ? [session] : [];
}

export function resolveClaimedSessionCompletion(
	decision:
		| LoadedClaimedSession
		| VerifyClaimedBookingScheduleResult
		| ReserveClaimedBookingSlotResult
		| InsertClaimedBookingCalendarEventResult,
	completions: CompleteClaimedSessionSuccess[]
): CompleteClaimedSessionSuccess {
	if (decision.kind === "done") return decision.outcome;

	const [completion] = completions;

	if (completion === undefined)
		throw new Error("Pending claimed booking did not produce a completion");

	return completion;
}

export function buildClaimedCalendarEventOrFail(
	ctx: ActionCtx,
	session: Doc<"bookings">,
	client: GoogleCalendarClient,
	reservation: SessionReservation
): ResultAsync<PreparedClaimedCalendarEvent, CompleteClaimedSessionError> {
	const payload = buildSessionCalendarEventPayload({
		date: session.date,
		time: session.time,
		timeZone: client.timeZone,
		details: toSessionCalendarEventDetails(session)
	});

	if (payload.isErr()) {
		logError(
			{
				operation: "booking.prepareCalendarEvent",
				bookingId: session._id,
				reason: "BOOKING_INVALID_INPUT"
			},
			payload.error
		);

		return failInvalidClaimedSession(ctx, session, reservation);
	}

	return okAsync({ kind: "ready", body: payload.value });
}

export function selectReadyClaimedCalendarPayloads(prepared: PreparedClaimedCalendarEvent) {
	return prepared.kind === "ready" ? [prepared.body] : [];
}

export function resolveClaimedCalendarCreation(
	prepared: PreparedClaimedCalendarEvent,
	creations: InsertClaimedBookingCalendarEventResult[]
): InsertClaimedBookingCalendarEventResult {
	if (prepared.kind === "done") return prepared;

	const [creation] = creations;

	if (creation === undefined)
		throw new Error("Valid claimed booking did not produce a calendar result");

	return creation;
}

export function requireClaimed(
	session: Doc<"bookings">
): Result<Doc<"bookings">, { reason: "BOOKING_CONFIRMATION_NOT_CLAIMED" }> {
	return session.bookingConfirmationClaimedAt
		? ok(session)
		: err({ reason: "BOOKING_CONFIRMATION_NOT_CLAIMED" as const });
}

function markClaimedBookingTimeUnavailable(ctx: ActionCtx, bookingId: Id<"bookings">) {
	const failure = { reason: "BOOKING_TIME_UNAVAILABLE" } as const;

	logError({ operation: "booking.confirmCheckout", bookingId, ...failure });

	return failBookingConfirmation(ctx, bookingId, failure.reason).map(() => ({
		outcome: "booking_time_unavailable" as const
	}));
}

function unavailableClaimedSessionDone(ctx: ActionCtx, bookingId: Id<"bookings">) {
	return markClaimedBookingTimeUnavailable(ctx, bookingId).map((outcome) => ({
		kind: "done" as const,
		outcome
	}));
}

export function finishVerifyClaimedBookingSchedule(
	ctx: ActionCtx,
	bookingId: Id<"bookings">,
	canBeScheduled: boolean
) {
	if (!canBeScheduled) {
		return unavailableClaimedSessionDone(ctx, bookingId);
	}

	return okAsync({ kind: "schedulable" as const });
}

export function finishReserveClaimedBookingSlot(
	ctx: ActionCtx,
	bookingId: Id<"bookings">,
	reservationResult: ReserveSessionSlotResult
) {
	if (reservationResult.outcome === "unavailable") {
		return unavailableClaimedSessionDone(ctx, bookingId);
	}

	return okAsync({ kind: "reserved" as const, reservation: reservationResult.reservation });
}

export function failCalendarCreateForClaimedBooking(
	ctx: ActionCtx,
	session: Doc<"bookings">,
	reservation: SessionReservation,

	_error: { reason: string }
) {
	return failBookingConfirmation(
		ctx,
		session._id,
		"GOOGLE_CALENDAR_CREATE_FAILED",
		reservation
	).map(() => ({
		kind: "done" as const,
		outcome: { outcome: "google_calendar_create_failed" as const }
	}));
}

function alreadyCompletedSession(session: Doc<"bookings">): CompleteClaimedSessionSuccess | null {
	return isConfirmedSessionStatus(session.status) ? { outcome: "already_completed" } : null;
}

export function loadedClaimedSessionFromPending(
	session: Doc<"bookings">
): ResultAsync<LoadedClaimedSession, never> {
	const completed = alreadyCompletedSession(session);

	return completed
		? okAsync({ kind: "done", outcome: completed })
		: okAsync({ kind: "pending", session });
}

export function failInvalidClaimedSession(
	ctx: ActionCtx,
	session: Doc<"bookings">,
	reservation: SessionReservation
) {
	return failBookingConfirmation(ctx, session._id, "BOOKING_INVALID_INPUT", reservation).map(
		() => ({ kind: "done" as const, outcome: { outcome: "booking_invalid_input" as const } })
	);
}
