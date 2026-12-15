import type { calendar_v3 } from "googleapis/build/src/apis/calendar/v3";
import type { Id } from "#convex/_generated/dataModel";
import {
	isCalendarEventNotFoundCause,
	logAndMapCalendarError,
	parseCalendarErrorReason,
	type GoogleCalendarLogContext
} from "#convex/googleCalendar/lib/googleCalendarErrors";
import { logError } from "#convex/shared/lib/logger";
import { tryPromise } from "#convex/shared/lib/result";

export interface GoogleCalendarEventsClient {
	events: calendar_v3.Calendar["events"];
}

export interface GoogleCalendarDeleteError {
	reason:
		| "GOOGLE_CALENDAR_DELETE_FAILED"
		| "GOOGLE_CALENDAR_AUTH_FAILED"
		| "GOOGLE_CALENDAR_RATE_LIMITED";
}

export interface GoogleCalendarTimingMutationError {
	reason:
		| "GOOGLE_CALENDAR_AUTH_FAILED"
		| "GOOGLE_CALENDAR_CREATE_FAILED"
		| "GOOGLE_CALENDAR_RATE_LIMITED"
		| "GOOGLE_CALENDAR_UPDATE_FAILED";
}

export type OrphanedSessionCalendarEventCleanupError = GoogleCalendarDeleteError;

export function removeOrphanedSessionCalendarEvent({
	bookingId,
	calendar,
	calendarId,
	googleEventId
}: {
	bookingId: Id<"bookings">;
	calendar: GoogleCalendarEventsClient;
	calendarId: string;
	googleEventId: string;
}) {
	return tryPromise({
		try: () => calendar.events.delete({ calendarId, eventId: googleEventId, sendUpdates: "all" }),
		catch: (error) => {
			const failure = { reason: parseCalendarErrorReason(error, "GOOGLE_CALENDAR_DELETE_FAILED") };

			if (!isCalendarEventNotFoundCause(error)) {
				logError(
					{
						operation: "googleCalendar.event.removeOrphaned",
						bookingId,
						googleEventId,
						...failure
					},
					error
				);
			}

			return failure;
		}
	}).map(() => undefined);
}

async function deleteCalendarEventIfFound(
	calendar: GoogleCalendarEventsClient,
	calendarId: string,
	eventId: string
) {
	try {
		await calendar.events.delete({ calendarId, eventId, sendUpdates: "all" });

		return true;
	} catch (error) {
		if (isCalendarEventNotFoundCause(error)) {
			return false;
		}

		throw error;
	}
}

export function deleteGoogleCalendarEventIfFound(
	calendar: GoogleCalendarEventsClient,
	calendarId: string,
	eventId: string
) {
	return tryPromise({
		try: () => deleteCalendarEventIfFound(calendar, calendarId, eventId),
		catch: (cause) =>
			logAndMapCalendarError(
				cause,
				"GOOGLE_CALENDAR_DELETE_FAILED",
				"googleCalendar.event.deleteIfFound",
				{ calendarId, eventId }
			)
	});
}

export function listGoogleCalendarEventsInWindow({
	calendar,
	calendarId,
	timeMax,
	timeMin
}: {
	calendar: GoogleCalendarEventsClient;
	calendarId: string;
	timeMax: string;
	timeMin: string;
}) {
	return tryPromise({
		try: () =>
			calendar.events.list({
				calendarId,
				singleEvents: true,
				showDeleted: false,
				showHiddenInvitations: true,
				timeMax,
				timeMin
			}),
		catch: (error) =>
			logAndMapCalendarError(error, "GOOGLE_CALENDAR_DELETE_FAILED", "googleCalendar.events.list", {
				calendarId
			})
	}).map((response) => response.data.items ?? []);
}

export interface GoogleCalendarEventMissing {
	kind: "missing";
}

export function getGoogleCalendarEvent({
	calendar,
	calendarId,
	eventId
}: {
	calendar: GoogleCalendarEventsClient;
	calendarId: string;
	eventId: string;
}) {
	return tryPromise({
		try: () => calendar.events.get({ calendarId, eventId }),
		catch: (cause): GoogleCalendarEventMissing | GoogleCalendarTimingMutationError =>
			isCalendarEventNotFoundCause(cause)
				? { kind: "missing" }
				: logAndMapCalendarError(
						cause,
						"GOOGLE_CALENDAR_UPDATE_FAILED",
						"googleCalendar.event.get",
						{ calendarId, eventId }
					)
	});
}

export function patchGoogleCalendarEvent({
	calendar,
	calendarId,
	eventId,
	requestBody
}: {
	calendar: GoogleCalendarEventsClient;
	calendarId: string;
	eventId: string;
	requestBody: calendar_v3.Schema$Event;
}) {
	return tryPromise({
		try: () => calendar.events.patch({ calendarId, eventId, sendUpdates: "all", requestBody }),
		catch: (cause): GoogleCalendarEventMissing | GoogleCalendarTimingMutationError =>
			isCalendarEventNotFoundCause(cause)
				? { kind: "missing" }
				: logAndMapCalendarError(
						cause,
						"GOOGLE_CALENDAR_UPDATE_FAILED",
						"googleCalendar.event.patch",
						{ calendarId, eventId }
					)
	});
}

export function insertGoogleCalendarEvent({
	calendar,
	calendarId,
	requestBody,
	operation = "googleCalendar.event.insert",
	logContext
}: {
	calendar: GoogleCalendarEventsClient;
	calendarId: string;
	requestBody: calendar_v3.Schema$Event;
	operation?: string;
	logContext?: GoogleCalendarLogContext;
}) {
	return tryPromise({
		try: () => calendar.events.insert({ calendarId, sendUpdates: "all", requestBody }),
		catch: (error) =>
			logAndMapCalendarError(error, "GOOGLE_CALENDAR_CREATE_FAILED", operation, {
				calendarId,
				...logContext
			})
	});
}
