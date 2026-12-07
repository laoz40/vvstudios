import {
	getTimeZoneParts,
	getUtcDateForZonedDateTime,
	getUtcDateForZonedParts,
	parseCalendarDate,
	STUDIO_TIME_ZONE
} from "#/domain/time/studio-time";

const HOUR_MS = 60 * 60 * 1000;

const DAY_MS = 24 * HOUR_MS;

const EDITOR_EDIT_DUE_HOUR = 17;

const EDITOR_EDIT_DUE_TIME = "17:00";

export const EDITOR_EDIT_DUE_DAYS_AFTER_SESSION = 6;

export function getBookingStartTimestamp(dateValue: string, timeValue: string) {
	const utcDate = getUtcDateForZonedDateTime(dateValue, timeValue, STUDIO_TIME_ZONE);

	if (!utcDate) {
		return 0;
	}

	return utcDate.getTime();
}

export function getEditorEditDueAt(sessionStartAt: number, editorDueDate?: string) {
	if (editorDueDate !== undefined && parseCalendarDate(editorDueDate) !== null) {
		return getBookingStartTimestamp(editorDueDate, EDITOR_EDIT_DUE_TIME);
	}

	const { day, month, year } = getTimeZoneParts(sessionStartAt, STUDIO_TIME_ZONE);

	const dueCalendarDate = new Date(
		Date.UTC(year, month - 1, day + EDITOR_EDIT_DUE_DAYS_AFTER_SESSION)
	);

	return getUtcDateForZonedParts({
		day: dueCalendarDate.getUTCDate(),
		hours: EDITOR_EDIT_DUE_HOUR,
		minutes: 0,
		month: dueCalendarDate.getUTCMonth() + 1,
		timeZone: STUDIO_TIME_ZONE,
		year: dueCalendarDate.getUTCFullYear()
	}).match(
		(dueAt) => dueAt.getTime(),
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
