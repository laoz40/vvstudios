import {
	getUtcInstantForZonedDateTime,
	getUtcInstantForZonedParts,
	parseCalendarDate,
	STUDIO_TIME_ZONE
} from "#/domain/time/studio-time";

const HOUR_MS = 60 * 60 * 1000;

const DAY_MS = 24 * HOUR_MS;

const EDITOR_EDIT_DUE_HOUR = 17;

const EDITOR_EDIT_DUE_TIME = "17:00";

export const EDITOR_EDIT_DUE_DAYS_AFTER_SESSION = 6;

export function getBookingStartTimestamp(dateValue: string, timeValue: string) {
	const utcInstant = getUtcInstantForZonedDateTime(dateValue, timeValue, STUDIO_TIME_ZONE);

	if (!utcInstant) {
		return 0;
	}

	return utcInstant.epochMilliseconds;
}

export function getEditorEditDueAt(sessionStartAt: number, editorDueDate?: string) {
	if (editorDueDate !== undefined && parseCalendarDate(editorDueDate) !== null) {
		return getBookingStartTimestamp(editorDueDate, EDITOR_EDIT_DUE_TIME);
	}

	const dueCalendarDate = Temporal.Instant.fromEpochMilliseconds(sessionStartAt)
		.toZonedDateTimeISO(STUDIO_TIME_ZONE)
		.toPlainDate()
		.add({ days: EDITOR_EDIT_DUE_DAYS_AFTER_SESSION });

	return getUtcInstantForZonedParts({
		day: dueCalendarDate.day,
		hours: EDITOR_EDIT_DUE_HOUR,
		minutes: 0,
		month: dueCalendarDate.month,
		timeZone: STUDIO_TIME_ZONE,
		year: dueCalendarDate.year
	}).match(
		(dueAt) => dueAt.epochMilliseconds,
		() => sessionStartAt + EDITOR_EDIT_DUE_DAYS_AFTER_SESSION * DAY_MS
	);
}

const editorEditDueEmailFormatter = new Intl.DateTimeFormat("en-AU", {
	day: "numeric",
	hour: "numeric",
	hour12: true,
	minute: "2-digit",
	month: "long",
	timeZone: STUDIO_TIME_ZONE,
	timeZoneName: "short",
	weekday: "long",
	year: "numeric"
});

export function formatEditorEditDueEmailLabel(dueAt: number) {
	return editorEditDueEmailFormatter.format(dueAt);
}
