"use node";

import { ok, type ResultAsync, safeTry } from "neverthrow";
import type { Doc, Id } from "#convex/_generated/dataModel";
import type { ActionCtx } from "#convex/_generated/server";
import { queryBookingAvailabilitySettings } from "#convex/booking/lib/settingsIo";
import { reserveSessionReservation } from "#convex/sessions/lib/slotReservationAction";
import {
	saveConfirmedBooking,
	sendConfirmedBookingInvoice
} from "#convex/booking/services/confirmationWorkflow";
import { loadGoogleCalendarClient } from "#convex/googleCalendar/lib/googleCalendarClient";
import { insertGoogleCalendarEvent } from "#convex/googleCalendar/lib/googleCalendarEventCalls";
import type { BookingAvailabilitySettings } from "#/domain/booking/availability";
import { verifySessionCanBeScheduled } from "#convex/sessions/services/adminEdit";
import type { SessionReservation } from "#convex/sessions/lib/reservations";
import { getSessionFromQuery } from "#convex/sessions/services/lookup";
import type { CompleteClaimedSessionSuccess } from "#convex/booking/lib/confirmationSteps";
import {
	requireClaimed,
	loadedClaimedSessionFromPending,
	finishVerifyClaimedBookingSchedule,
	finishReserveClaimedBookingSlot,
	buildClaimedCalendarEventOrFail,
	failCalendarCreateForClaimedBooking,
	type CompleteClaimedSessionError as ClaimedError,
	type LoadedClaimedSession as LoadedSession,
	type GoogleCalendarClient,
	type VerifyClaimedBookingScheduleResult,
	type ReserveClaimedBookingSlotResult,
	type InsertClaimedBookingCalendarEventResult
} from "#convex/booking/lib/claimedSessionSteps";

type CompleteClaimedSessionError = ClaimedError;

export type LoadedClaimedSession = LoadedSession;

export function loadClaimedSession(
	ctx: ActionCtx,
	bookingId: Id<"bookings">
): ResultAsync<LoadedClaimedSession, CompleteClaimedSessionError> {
	return safeTry(async function* () {
		const session = yield* getSessionFromQuery(ctx, bookingId);
		const claimed = yield* requireClaimed(session);
		const loaded = yield* loadedClaimedSessionFromPending(claimed);

		return ok(loaded);
	});
}

export function verifyClaimedBookingSchedule(
	ctx: ActionCtx,
	session: Doc<"bookings">,
	settings: BookingAvailabilitySettings,
	calendarClient: GoogleCalendarClient
): ResultAsync<VerifyClaimedBookingScheduleResult, CompleteClaimedSessionError> {
	return safeTry(async function* () {
		const availability = yield* verifySessionCanBeScheduled({
			session,
			calendar: calendarClient.calendar,
			calendarIds: calendarClient.calendarIds,
			settings,
			timeZone: calendarClient.timeZone
		});

		const result = yield* finishVerifyClaimedBookingSchedule(ctx, session._id, availability);

		return ok(result);
	});
}

export function reserveClaimedBookingSlot(
	ctx: ActionCtx,
	session: Doc<"bookings">,
	settings: BookingAvailabilitySettings
): ResultAsync<ReserveClaimedBookingSlotResult, CompleteClaimedSessionError> {
	return safeTry(async function* () {
		const reservation = yield* reserveSessionReservation(ctx, {
			bookingId: session._id,
			duration: session.duration,
			eventBufferMinutes: settings.eventBufferMinutes,
			sessionStartAt: session.sessionStartAt
		});

		const result = yield* finishReserveClaimedBookingSlot(ctx, session._id, reservation);

		return ok(result);
	});
}

function insertAndHandleClaimedCalendarEvent(
	ctx: ActionCtx,
	session: Doc<"bookings">,
	client: GoogleCalendarClient,
	reservation: SessionReservation,
	body: Parameters<typeof insertGoogleCalendarEvent>[0]["requestBody"]
): ResultAsync<InsertClaimedBookingCalendarEventResult, CompleteClaimedSessionError> {
	return safeTry(async function* () {
		const createdEvent = yield* insertGoogleCalendarEvent({
			calendar: client.calendar,
			calendarId: client.calendarId,
			requestBody: body,
			operation: "calendar.createBookingEvent",
			logContext: { bookingId: session._id }
		});

		return ok({ kind: "created" as const, googleEventId: createdEvent.data.id ?? undefined });
	}).orElse((error) => failCalendarCreateForClaimedBooking(ctx, session, reservation, error));
}

export function createClaimedBookingCalendarEvent(
	ctx: ActionCtx,
	session: Doc<"bookings">,
	client: GoogleCalendarClient,
	reservation: SessionReservation
): ResultAsync<InsertClaimedBookingCalendarEventResult, CompleteClaimedSessionError> {
	return safeTry(async function* () {
		const calendarEvent = yield* buildClaimedCalendarEventOrFail(ctx, session, client, reservation);

		if (calendarEvent.kind === "done") return ok(calendarEvent);

		return ok(
			yield* insertAndHandleClaimedCalendarEvent(
				ctx,
				session,
				client,
				reservation,
				calendarEvent.body
			)
		);
	});
}

export function saveConfirmedClaimedBookingAndSendInvoice(
	ctx: ActionCtx,
	session: Doc<"bookings">,
	settings: BookingAvailabilitySettings,
	client: GoogleCalendarClient,
	reservation: SessionReservation,
	eventId: string | undefined
): ResultAsync<CompleteClaimedSessionSuccess, CompleteClaimedSessionError> {
	return safeTry(async function* () {
		const saved = yield* saveConfirmedBooking(ctx, session, client, reservation, eventId);

		if (!saved) return ok({ outcome: "reservation_lost" as const });

		yield* sendConfirmedBookingInvoice(ctx, session, settings);

		return ok({ outcome: "completed" as const });
	});
}

export function completeClaimedBookingSession(
	ctx: ActionCtx,
	bookingId: Id<"bookings">
): ResultAsync<CompleteClaimedSessionSuccess, CompleteClaimedSessionError> {
	return safeTry(async function* () {
		const loaded = yield* loadClaimedSession(ctx, bookingId);

		if (loaded.kind === "done") return ok(loaded.outcome);

		const calendarClient = yield* loadGoogleCalendarClient("GOOGLE_CALENDAR_AVAILABILITY_FAILED");
		const settings: BookingAvailabilitySettings = yield* queryBookingAvailabilitySettings(ctx);

		const schedule = yield* verifyClaimedBookingSchedule(
			ctx,
			loaded.session,
			settings,
			calendarClient
		);

		if (schedule.kind === "done") return ok(schedule.outcome);

		const hold = yield* reserveClaimedBookingSlot(ctx, loaded.session, settings);

		if (hold.kind === "done") return ok(hold.outcome);

		const calendar = yield* createClaimedBookingCalendarEvent(
			ctx,
			loaded.session,
			calendarClient,
			hold.reservation
		);

		if (calendar.kind === "done") return ok(calendar.outcome);

		return ok(
			yield* saveConfirmedClaimedBookingAndSendInvoice(
				ctx,
				loaded.session,
				settings,
				calendarClient,
				hold.reservation,
				calendar.googleEventId
			)
		);
	});
}
