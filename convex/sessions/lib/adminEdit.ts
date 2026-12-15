import type { calendar_v3 } from "googleapis/build/src/apis/calendar/v3";
import type { Result } from "neverthrow";
import { err, ok } from "neverthrow";
import type { Doc, Id } from "#convex/_generated/dataModel";
import type { BookingAddonQuantities } from "#/domain/booking/addon-quantities";
import type { BookingAddon } from "#/domain/booking/catalog";
import {
	getUtcDateForZonedDateTime,
	type SessionTimeParseError
} from "#convex/sessions/lib/calendarTime";
import { type BookingAvailabilitySettings } from "#/domain/booking/availability";
import { normalizePhone } from "#/domain/booking/contact";

interface SessionEditValues extends BookingAddonQuantities {
	name: string;
	phone: string;
	accountName: string;
	abn?: string;
	email: string;
	date: string;
	time: string;
	duration: string;
	service: string;
	addons: BookingAddon[];
	notes?: string;
}

export function getSessionStartAt(
	date: string,
	time: string,
	timeZone: string
): Result<number, Exclude<SessionTimeParseError, { reason: "BOOKING_INVALID_DURATION" }>> {
	return getUtcDateForZonedDateTime(date, time, timeZone).map((startDate) => startDate.getTime());
}

type SessionEditField = keyof SessionEditValues;

const sessionEditFieldNames: Record<SessionEditField, null> = {
	abn: null,
	accountName: null,
	addons: null,
	clipsPackageQuantity: null,
	completeEditQuantity: null,
	date: null,
	duration: null,
	email: null,
	essentialEditQuantity: null,
	handcraftedClipsQuantity: null,
	name: null,
	notes: null,
	phone: null,
	service: null,
	time: null
};

function isSessionEditField(field: string): field is SessionEditField {
	return Object.hasOwn(sessionEditFieldNames, field);
}

// Timing field changes need availability checks.
const sessionTimingFields: readonly SessionEditField[] = ["date", "time", "duration"];

// Google event field changes will later update the calendar event.
const sessionGoogleEventFields: readonly SessionEditField[] = [
	"name",
	"email",
	"service",
	"addons",
	"date",
	"time",
	"duration",
	"essentialEditQuantity",
	"completeEditQuantity",
	"clipsPackageQuantity",
	"handcraftedClipsQuantity"
];

interface SessionFieldChangeSummary {
	changedFields: SessionEditField[];
	timingFieldsChanged: boolean;
	googleEventFieldsChanged: boolean;
}

interface SessionWithClientNotes extends Doc<"bookings"> {
	notes?: string;
}

// Compare one editable field from the saved session with the admin's draft.
// Addons are arrays, so compare their contents instead of the array objects.
function didSessionEditFieldChange(
	session: SessionWithClientNotes,
	values: SessionEditValues,
	field: SessionEditField
) {
	const currentValue = session[field];
	const nextValue = values[field];

	if (Array.isArray(currentValue) && Array.isArray(nextValue)) {
		if (currentValue.length !== nextValue.length) {
			return true;
		}

		return currentValue.some((value, index) => value !== nextValue[index]);
	}

	return (currentValue ?? undefined) !== (nextValue ?? undefined);
}

// Build summary of what changed
export function getSessionEditFieldChanges(
	session: SessionWithClientNotes,
	values: SessionEditValues
): SessionFieldChangeSummary {
	const valueFields = Object.keys(values).filter(isSessionEditField);

	const changedFields = valueFields.filter((field) =>
		didSessionEditFieldChange(session, values, field)
	);

	return {
		changedFields,
		timingFieldsChanged: sessionTimingFields.some((field) => changedFields.includes(field)),
		googleEventFieldsChanged: sessionGoogleEventFields.some((field) =>
			changedFields.includes(field)
		)
	};
}

export interface AdminSessionTimingPatch {
	name: string;
	phone: string;
	accountName: string;
	abn: string | undefined;
	email: string;
	date: string;
	time: string;
	duration: string;
	sessionStartAt: number;
	service: string;
	addons: Doc<"bookings">["addons"];
	essentialEditQuantity: string | undefined;
	completeEditQuantity: string | undefined;
	clipsPackageQuantity: string | undefined;
	handcraftedClipsQuantity: string | undefined;
	reminderEmailClaimedAt?: undefined;
	reminderEmailSentAt?: undefined;
	reminderEmailFailureCode?: undefined;
}

export function buildAdminSessionUpdatePatch({
	session,
	timeZone,
	values
}: {
	session: SessionWithClientNotes;
	timeZone: string;
	values: SessionEditValues;
}) {
	const changes = getSessionEditFieldChanges(session, values);
	const scheduleChanged = changes.timingFieldsChanged;

	return getSessionStartAt(values.date, values.time, timeZone).map((sessionStartAt) => {
		const phone = normalizePhone(values.phone);

		const patch: AdminSessionTimingPatch = {
			name: values.name,
			phone,
			accountName: values.accountName,
			abn: values.abn,
			email: values.email.trim().toLowerCase(),
			date: values.date,
			time: values.time,
			duration: values.duration,
			sessionStartAt,
			service: values.service,
			addons: values.addons,
			essentialEditQuantity: values.essentialEditQuantity,
			completeEditQuantity: values.completeEditQuantity,
			clipsPackageQuantity: values.clipsPackageQuantity,
			handcraftedClipsQuantity: values.handcraftedClipsQuantity
		};

		if (scheduleChanged) {
			patch.reminderEmailClaimedAt = undefined;
			patch.reminderEmailSentAt = undefined;
			patch.reminderEmailFailureCode = undefined;
		}

		return patch;
	});
}

export interface SessionTimingValues {
	date: string;
	duration: string;
	time: string;
}

export interface GoogleCalendarLike {
	events: calendar_v3.Calendar["events"];
}

export interface ExistingSessionTiming extends SessionTimingValues {
	googleCalendarId?: string;
	googleEventId?: string;
}

export interface ValidateSessionTimingEditArgs {
	bypassAvailabilitySettings?: boolean;
	calendar: GoogleCalendarLike;
	calendarIds: string[];
	existing: ExistingSessionTiming;
	next: SessionTimingValues;
	settings: BookingAvailabilitySettings;
	timeZone: string;
}

export type AdminSessionUpdateError =
	| { reason: "BOOKING_INVALID_DATE" }
	| { reason: "BOOKING_INVALID_DURATION" }
	| { reason: "BOOKING_INVALID_INPUT" }
	| { reason: "BOOKING_INVALID_TIME" }
	| { reason: "BOOKING_NOT_FOUND" }
	| { reason: "BOOKING_OUTSIDE_OPENING_HOURS" }
	| { reason: "BOOKING_TIME_UNAVAILABLE" }
	| { reason: "BOOKING_TOO_FAR_AHEAD" }
	| { reason: "BOOKING_TOO_SOON" }
	| { reason: "GOOGLE_CALENDAR_AUTH_FAILED" }
	| { reason: "GOOGLE_CALENDAR_AVAILABILITY_FAILED" }
	| { reason: "GOOGLE_CALENDAR_CREATE_FAILED" }
	| { reason: "GOOGLE_CALENDAR_RATE_LIMITED" }
	| { reason: "GOOGLE_CALENDAR_UPDATE_FAILED" }
	| { reason: "INVALID_ZONED_TIME" };

export function didSessionTimingChange(existing: SessionTimingValues, next: SessionTimingValues) {
	return (
		existing.date !== next.date ||
		existing.time !== next.time ||
		existing.duration !== next.duration
	);
}

export function selectChangedSessionTimingEdits(args: ValidateSessionTimingEditArgs) {
	return didSessionTimingChange(args.existing, args.next) ? [args] : [];
}

export function selectSessionTimingEditsRequiringSettingsValidation(
	args: ValidateSessionTimingEditArgs
) {
	return args.bypassAvailabilitySettings ? [] : [args];
}

export interface SessionSchedulingAvailabilityArgs {
	calendar: GoogleCalendarLike;
	calendarIds: string[];
	session: Doc<"bookings">;
	settings: BookingAvailabilitySettings;
	timeZone: string;
}

export function selectAvailableSessionSchedulingChecks(
	available: boolean,
	args: SessionSchedulingAvailabilityArgs
) {
	return available ? [args] : [];
}

export function sessionTimingAvailabilityResult(isAvailable: boolean) {
	return isAvailable ? ok(null) : err({ reason: "BOOKING_TIME_UNAVAILABLE" as const });
}

export interface AdminSessionUpdateArgs extends SessionEditValues {
	bookingId: Id<"bookings">;
}

export interface AdminSessionUpdateResult {
	googleOutcome?: "createdFromFailed" | "replacementCreated";
}
