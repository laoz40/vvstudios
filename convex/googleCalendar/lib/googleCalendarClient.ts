"use node";

import { google } from "googleapis";

import { env } from "#convex/env";
import { getGoogleOAuthClient } from "#convex/googleCalendar/lib/googleAuth";
import {
	logAndMapCalendarError,
	type CalendarFallbackCode
} from "#convex/googleCalendar/lib/googleCalendarErrors";
import { tryPromise } from "#convex/shared/lib/result";

function parseGoogleCalendarAvailabilityIds(calendarId: string) {
	return (env.GOOGLE_CALENDAR_AVAILABILITY_IDS ?? calendarId)
		.split(",")
		.map((id) => id.trim())
		.filter(Boolean);
}

export function loadGoogleCalendarClient<T extends CalendarFallbackCode>(fallbackReason: T) {
	return tryPromise({
		try: () => Promise.resolve().then(() => getGoogleCalendarClient()),
		catch: (error) => logAndMapCalendarError(error, fallbackReason, "googleCalendar.client.load")
	});
}

export function getGoogleCalendarClient() {
	const calendarId = env.GOOGLE_CALENDAR_ID;
	const oauth2Client = getGoogleOAuthClient();

	return {
		calendarId,
		calendarIds: parseGoogleCalendarAvailabilityIds(calendarId),
		timeZone: env.GOOGLE_CALENDAR_TIMEZONE,
		calendar: google.calendar({ version: "v3", auth: oauth2Client })
	};
}
