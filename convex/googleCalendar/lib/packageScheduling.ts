import { err, ok } from "neverthrow";
import type { BookingAddon, BookingDuration, BookingService } from "#/domain/booking/catalog";
import type { BookingAddonQuantities } from "#/domain/booking/addon-quantities";
import { getBusyWindows } from "#convex/googleCalendar/lib/googleCalendarAvailability";
import {
	type GoogleCalendarWriteError,
	tryGoogleCalendarAvailability
} from "#convex/googleCalendar/lib/googleCalendarErrors";
import type { getGoogleCalendarClient } from "#convex/googleCalendar/lib/googleCalendarClient";
import type { SessionCalendarEventRecord } from "#convex/sessions/lib/calendarEventPayload";
import { isTimeSlotAvailable } from "#convex/sessions/lib/calendarTime";

export interface PackageCalendarDetails extends BookingAddonQuantities {
	addons: BookingAddon[];
	date: string;
	duration: BookingDuration;
	email: string;
	eventBufferMinutes: number;
	name: string;
	service: BookingService;
	time: string;
}

export type PackageCalendarWriteError =
	| { reason: "BOOKING_TIME_UNAVAILABLE" }
	| GoogleCalendarWriteError;

export interface PackageCalendarClient {
	calendar: ReturnType<typeof getGoogleCalendarClient>["calendar"];
	calendarId: string;
	calendarIds: string[];
	timeZone: string;
}

export interface PackageCalendarIdPatch {
	googleCalendarId?: string;
	googleEventId?: string;
}

export function packageCalendarIdPatchFromUpdate(
	session: SessionCalendarEventRecord | null,
	result: { googleCalendarId?: string; googleEventId?: string }
) {
	const googleCalendarId = result.googleCalendarId ?? session?.googleCalendarId;
	const googleEventId = result.googleEventId ?? session?.googleEventId;
	const patch: PackageCalendarIdPatch = {};

	if (googleCalendarId) patch.googleCalendarId = googleCalendarId;

	if (googleEventId) patch.googleEventId = googleEventId;

	return patch;
}

export function loadPackageBusyWindows(
	client: PackageCalendarClient,
	details: PackageCalendarDetails,
	session: SessionCalendarEventRecord | null
) {
	return tryGoogleCalendarAvailability(() =>
		getBusyWindows({
			calendar: client.calendar,
			calendarIds: client.calendarIds,
			date: details.date,
			ignoredEvent: session
				? { calendarId: session.googleCalendarId, eventId: session.googleEventId }
				: undefined,
			timeZone: client.timeZone
		})
	);
}

export function packageSlotAvailabilityResult(
	client: PackageCalendarClient,
	details: PackageCalendarDetails,
	busyWindows: Awaited<ReturnType<typeof getBusyWindows>>
) {
	const isAvailable = isTimeSlotAvailable({
		busyWindows,
		date: details.date,
		duration: details.duration,
		eventBufferMinutes: details.eventBufferMinutes,
		time: details.time,
		timeZone: client.timeZone
	});

	return isAvailable ? ok(client) : err({ reason: "BOOKING_TIME_UNAVAILABLE" as const });
}
