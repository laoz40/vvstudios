"use node";

import { err, ok, safeTry } from "neverthrow";
import type { Doc, Id } from "#convex/_generated/dataModel";
import type { ActionCtx } from "#convex/_generated/server";
import { queryBookingAvailabilitySettings } from "#convex/booking/lib/settingsIo";
import { getSessionFromQuery } from "#convex/sessions/services/lookup";
import { requirePermissionActions } from "#convex/shared/services/authPermissions";
import {
	clearSessionReservation,
	requireAvailableReservation,
	reserveSessionReservation
} from "#convex/sessions/lib/slotReservationAction";
import { saveAdminSessionUpdate } from "#convex/sessions/lib/calendarActionBoundaries";
import { insertGoogleCalendarEvent } from "#convex/googleCalendar/lib/googleCalendarEventCalls";
import { toSessionCalendarEventDetails } from "#convex/sessions/lib/calendarEventPayload";
import { updateSessionTimingWithGoogleCalendar } from "#convex/googleCalendar/services/calendarTimingSync";
import type { SessionReservation } from "#convex/sessions/lib/reservations";
import {
	didSessionTimingChange,
	getSessionStartAt,
	type AdminSessionUpdateArgs,
	type AdminSessionUpdateError,
	type AdminSessionUpdateResult as LibAdminSessionUpdateResult
} from "#convex/sessions/lib/adminEdit";
import {
	validateSessionTimingEdit,
	verifySessionCanBeScheduled
} from "#convex/sessions/services/adminEdit";
import { notifyHostOfAdminSessionReschedule } from "#convex/sessions/services/rescheduleEmails";
import {
	buildFailedSessionEventPayload,
	requireSchedulableFailedSession,
	loadAdminEditGoogleClient,
	saveAdminFieldsOnly,
	saveConfirmedTimingUpdate,
	resolveConfirmedGoogleSyncOutcome,
	failedSessionAvailabilityArgs,
	promotedSessionSaveArgs,
	cleanupPromotedEventAfterSaveFailure,
	classifyAdminSessionSync,
	shouldNotifyAdminHost,
	type AdminUpdateContext,
	type PromotedAdminUpdateContext
} from "#convex/googleCalendar/lib/adminUpdateSteps";

export type AdminSessionUpdateResult = LibAdminSessionUpdateResult;

export function requireEditSessionsPermissionAndLoadBooking(
	ctx: ActionCtx,
	bookingId: Id<"bookings">
) {
	return safeTry(async function* () {
		yield* requirePermissionActions(ctx, "edit:sessions");

		return ok(yield* getSessionFromQuery(ctx, bookingId));
	});
}

export function loadAdminSessionEditDeps(ctx: ActionCtx) {
	return safeTry(async function* () {
		const settings = yield* queryBookingAvailabilitySettings(ctx);

		return ok(yield* loadAdminEditGoogleClient(settings));
	});
}

function verifyFailedSessionNewSlot(context: AdminUpdateContext) {
	return safeTry(async function* () {
		const availability = yield* verifySessionCanBeScheduled(failedSessionAvailabilityArgs(context));

		return ok(yield* requireSchedulableFailedSession(availability));
	});
}

function compensatePromotedSaveFailure(
	context: PromotedAdminUpdateContext,
	error: AdminSessionUpdateError
) {
	return safeTry(async function* () {
		yield* cleanupPromotedEventAfterSaveFailure(context, error);

		return err(error);
	});
}

function savePromotedFailedSession(context: PromotedAdminUpdateContext) {
	return saveAdminSessionUpdate(context.ctx, promotedSessionSaveArgs(context)).orElse((error) =>
		compensatePromotedSaveFailure(context, error)
	);
}

function insertAndSaveFailedSession(
	context: AdminUpdateContext,
	requestBody: Parameters<typeof insertGoogleCalendarEvent>[0]["requestBody"]
) {
	return safeTry(async function* () {
		const event = yield* insertGoogleCalendarEvent({
			calendar: context.client.calendar,
			calendarId: context.client.calendarId,
			requestBody,
			operation: "googleCalendar.adminFailedSessionEvent.insert"
		});

		return ok(
			yield* savePromotedFailedSession({ ...context, googleEventId: event.data.id ?? undefined })
		);
	});
}

function promoteFailedSession(context: AdminUpdateContext) {
	return safeTry(async function* () {
		yield* verifyFailedSessionNewSlot(context);
		const requestBody = yield* buildFailedSessionEventPayload(context);
		yield* insertAndSaveFailedSession(context, requestBody);

		return ok({ googleOutcome: "createdFromFailed" as const });
	});
}

function updateConfirmedGoogleEvent(context: AdminUpdateContext) {
	return safeTry(async function* () {
		const timingUpdate = yield* updateSessionTimingWithGoogleCalendar({
			bypassAvailabilitySettings: true,
			session: context.session,
			client: context.client,
			date: context.args.date,
			details: toSessionCalendarEventDetails(context.args),
			duration: context.args.duration,
			settings: context.settings,
			time: context.args.time
		});

		return ok(yield* saveConfirmedTimingUpdate(context, timingUpdate));
	});
}

function validateAndSaveDraft(context: AdminUpdateContext) {
	return safeTry(async function* () {
		yield* validateSessionTimingEdit({
			bypassAvailabilitySettings: true,
			calendar: context.client.calendar,
			calendarIds: context.client.calendarIds,
			existing: {
				date: context.session.date,
				duration: context.session.duration,
				googleCalendarId: context.session.googleCalendarId,
				googleEventId: context.session.googleEventId,
				time: context.session.time
			},
			next: { date: context.args.date, duration: context.args.duration, time: context.args.time },
			settings: context.settings,
			timeZone: context.client.timeZone
		});

		return ok(yield* saveAdminFieldsOnly(context));
	});
}

function updateAndSaveConfirmed(context: AdminUpdateContext) {
	return safeTry(async function* () {
		const outcome = yield* updateConfirmedGoogleEvent(context);

		return ok(yield* resolveConfirmedGoogleSyncOutcome(context, outcome));
	});
}

function syncAdminSessionGoogleAndSave(context: AdminUpdateContext) {
	return safeTry(async function* () {
		const mode = classifyAdminSessionSync(context);

		switch (mode) {
			case "failed":
				return ok(yield* promoteFailedSession(context));
			case "draft":
				return ok(yield* validateAndSaveDraft(context));
			case "sync_google":
				return ok(yield* updateAndSaveConfirmed(context));
			case "fields_only":
			default:
				return ok(yield* saveAdminFieldsOnly(context));
		}
	});
}

function reserveAdminSlot(context: AdminUpdateContext, sessionStartAt: number) {
	return safeTry(async function* () {
		const reservation = yield* reserveSessionReservation(context.ctx, {
			bookingId: context.session._id,
			duration: context.args.duration,
			eventBufferMinutes: context.settings.eventBufferMinutes,
			sessionStartAt
		});

		return ok(yield* requireAvailableReservation(reservation));
	});
}

function reserveSlotForAdminTimingChange(context: AdminUpdateContext) {
	return safeTry(async function* () {
		const sessionStartAt = yield* getSessionStartAt(
			context.args.date,
			context.args.time,
			context.client.timeZone
		);

		return ok(yield* reserveAdminSlot(context, sessionStartAt));
	});
}

function compensateFailedAdminUpdate(
	context: AdminUpdateContext,
	reservation: SessionReservation,
	error: AdminSessionUpdateError
) {
	return safeTry(async function* () {
		yield* clearSessionReservation(context.ctx, { bookingId: context.session._id, reservation });

		return err(error);
	});
}

function syncWithAdminReservation(context: AdminUpdateContext, reservation: SessionReservation) {
	return syncAdminSessionGoogleAndSave({ ...context, reservation }).orElse(
		(error: AdminSessionUpdateError) => compensateFailedAdminUpdate(context, reservation, error)
	);
}

function reserveAndSyncAdminSession(context: AdminUpdateContext) {
	return safeTry(async function* () {
		const reservation = yield* reserveSlotForAdminTimingChange(context);

		return ok(yield* syncWithAdminReservation(context, reservation));
	});
}

export function syncAdminBookingGoogleCalendarAndDb(context: AdminUpdateContext) {
	return safeTry(async function* () {
		const timingChanged = didSessionTimingChange(context.session, context.args);

		if (timingChanged) return ok(yield* reserveAndSyncAdminSession(context));

		return ok(yield* syncAdminSessionGoogleAndSave(context));
	});
}

export function notifyHostIfNeeded(
	ctx: ActionCtx,
	args: AdminSessionUpdateArgs,
	session: Doc<"bookings">,
	result: AdminSessionUpdateResult
) {
	return safeTry(async function* () {
		const shouldNotify = shouldNotifyAdminHost(args, session, result);

		if (!shouldNotify) return ok(result);

		return ok(
			yield* notifyHostOfAdminSessionReschedule(ctx, {
				bookingId: args.bookingId,
				originalDate: session.date,
				originalTime: session.time,
				result
			})
		);
	});
}

export type UpdateSessionFromAdminError =
	| AdminSessionUpdateError
	| { reason: "NOT_AUTHENTICATED" }
	| { reason: "NOT_AUTHORIZED" }
	| { reason: "BOOKING_NOT_FOUND" };
