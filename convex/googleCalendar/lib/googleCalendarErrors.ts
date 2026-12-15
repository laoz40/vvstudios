import type { ResultAsync } from "neverthrow";
import { z } from "zod";

import { logError } from "#convex/shared/lib/logger";
import { tryPromise } from "#convex/shared/lib/result";

export type CalendarFallbackCode =
	| "GOOGLE_CALENDAR_AVAILABILITY_FAILED"
	| "GOOGLE_CALENDAR_CREATE_FAILED"
	| "GOOGLE_CALENDAR_DELETE_FAILED"
	| "GOOGLE_CALENDAR_SYNC_FAILED"
	| "GOOGLE_CALENDAR_UPDATE_FAILED";

export type GoogleCalendarWriteError =
	| { reason: "GOOGLE_CALENDAR_AUTH_FAILED" }
	| { reason: "GOOGLE_CALENDAR_RATE_LIMITED" }
	| { reason: CalendarFallbackCode };

type GoogleCalendarErrorCode<T extends CalendarFallbackCode = CalendarFallbackCode> =
	| "GOOGLE_CALENDAR_AUTH_FAILED"
	| "GOOGLE_CALENDAR_RATE_LIMITED"
	| T;

export const calendarErrorSchema = z.object({
	message: z.string().optional(),
	response: z.object({ status: z.number().optional() }).optional()
});

export type CalendarApiError = z.infer<typeof calendarErrorSchema>;

export interface GoogleCalendarAvailabilityError {
	reason: GoogleCalendarErrorCode<"GOOGLE_CALENDAR_AVAILABILITY_FAILED">;
}

export function parseCalendarErrorReason<T extends CalendarFallbackCode>(
	cause: unknown,
	fallbackCode: T
): GoogleCalendarErrorCode<T> {
	const parsedError = calendarErrorSchema.safeParse(cause);

	return parsedError.success ? mapCalendarErrorCode(parsedError.data, fallbackCode) : fallbackCode;
}

export function isCalendarEventNotFoundCause(cause: unknown): boolean {
	const parsedError = calendarErrorSchema.safeParse(cause);

	return parsedError.success && isCalendarEventNotFound(parsedError.data);
}

export interface GoogleCalendarLogContext {
	bookingId?: string;
	calendarId?: string;
	eventId?: string;
}

export function logAndMapCalendarError<T extends CalendarFallbackCode>(
	cause: unknown,
	fallbackCode: T,
	operation: string,
	context?: GoogleCalendarLogContext
) {
	const failure = { reason: parseCalendarErrorReason(cause, fallbackCode) };

	logError({ ...context, operation, ...failure }, cause);

	return failure;
}

export function tryGoogleCalendarAvailability<T>(
	tryFn: () => Promise<T>
): ResultAsync<T, GoogleCalendarAvailabilityError> {
	return tryPromise({
		try: tryFn,
		catch: (cause) =>
			logAndMapCalendarError(
				cause,
				"GOOGLE_CALENDAR_AVAILABILITY_FAILED",
				"googleCalendar.availability.load"
			)
	});
}

export function mapCalendarErrorCode<T extends CalendarFallbackCode>(
	error: CalendarApiError,
	fallbackCode: T
): GoogleCalendarErrorCode<T> {
	if (error.message?.includes("invalid_grant")) {
		return "GOOGLE_CALENDAR_AUTH_FAILED";
	}

	const status = error.response?.status;

	if (status === 401 || status === 403) {
		return "GOOGLE_CALENDAR_AUTH_FAILED";
	}

	if (status === 429) {
		return "GOOGLE_CALENDAR_RATE_LIMITED";
	}

	return fallbackCode;
}

export function isCalendarEventNotFound(error: CalendarApiError) {
	const status = error.response?.status;

	return status === 404 || status === 410;
}
