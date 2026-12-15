import type { calendar_v3 } from "googleapis/build/src/apis/calendar/v3";
import type { Doc } from "#convex/_generated/dataModel";
import type { SessionCalendarEventDetails } from "#convex/sessions/lib/calendarEventPayload";
import type { BookingAvailabilitySettings } from "#/domain/booking/availability";

interface GoogleCalendarLike {
	events: calendar_v3.Calendar["events"];
}

export interface AdminSessionGoogleCalendarClient {
	calendar: GoogleCalendarLike;
	calendarId: string;
	calendarIds: string[];
	timeZone: string;
}

export interface SessionTimingSyncArgs {
	bypassAvailabilitySettings?: boolean;
	session: Doc<"bookings">;
	client: AdminSessionGoogleCalendarClient;
	date: string;
	details: SessionCalendarEventDetails;
	duration: string;
	createMissingEvent?: boolean;
	settings: BookingAvailabilitySettings;
	time: string;
}

export interface SessionCalendarTimingUpdateResult {
	googleCalendarId?: string;
	googleEventId?: string;
	outcome?: "replacementCreated";
}
