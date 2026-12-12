import { getBookingStartTimestamp } from "#/domain/booking/editor-due";
import {
	formatMinutesToTime,
	formatTimeValue,
	formatTimestampDateShort,
	getTimeZoneDateKey,
	getTimeZoneParts,
	parseDateValue,
	parseTimeToMinutes,
	STUDIO_TIME_ZONE
} from "#/domain/time/studio-time";

const HOUR_MS = 60 * 60 * 1000;

const DAY_MS = 24 * HOUR_MS;

export function formatMonthKey(date: Temporal.PlainDate) {
	return date.toPlainYearMonth().toString();
}

export function formatBookingDate(dateValue: string) {
	const date = parseDateValue(dateValue);

	if (!date) {
		return dateValue;
	}

	return new Intl.DateTimeFormat("en-AU", { dateStyle: "full" }).format(date);
}

export function formatBookingDateCompact(dateValue: string) {
	const date = parseDateValue(dateValue);

	if (!date) {
		return dateValue;
	}

	const day = String(date.day).padStart(2, "0");
	const month = String(date.month).padStart(2, "0");
	const year = String(date.year).slice(-2);

	return `${day}.${month}.${year}`;
}

export function formatBookingDateSummary(dateValue: string) {
	const date = parseDateValue(dateValue);

	if (!date) {
		return dateValue;
	}

	return new Intl.DateTimeFormat("en-AU", {
		day: "numeric",
		month: "long",
		weekday: "short",
		year: "numeric"
	}).format(date);
}

export function formatShortMonthFullDate(timestamp: Temporal.Instant | number) {
	return formatTimestampDateShort(timestamp);
}

export function getSydneyDateValue(timestamp: Temporal.Instant | number = Temporal.Now.instant()) {
	return getTimeZoneDateKey(timestamp, STUDIO_TIME_ZONE);
}

export function getSydneyTimeValue(timestamp: Temporal.Instant | number) {
	const { hours, minutes } = getTimeZoneParts(timestamp, STUDIO_TIME_ZONE);

	return formatMinutesToTime(hours * 60 + minutes);
}

const editorEditDueSydneyFormatter = new Intl.DateTimeFormat("en-AU", {
	day: "numeric",
	hour: "numeric",
	hour12: true,
	minute: "2-digit",
	month: "short",
	timeZone: STUDIO_TIME_ZONE,
	timeZoneName: "short",
	year: "numeric"
});

export function formatEditorEditDueDateTime(
	dueAt: number,
	now: Temporal.Instant | number = Temporal.Now.instant()
) {
	const localTimeZone = Temporal.Now.timeZoneId();
	const dueZoned = Temporal.Instant.fromEpochMilliseconds(dueAt).toZonedDateTimeISO(localTimeZone);

	const nowZoned = (
		now instanceof Temporal.Instant ? now : Temporal.Instant.fromEpochMilliseconds(now)
	).toZonedDateTimeISO(localTimeZone);

	const options: Intl.DateTimeFormatOptions = {
		day: "numeric",
		hour: "numeric",
		hour12: true,
		minute: "2-digit",
		month: "short",
		timeZoneName: "short"
	};

	if (dueZoned.year !== nowZoned.year) {
		options.year = "numeric";
	}

	return new Intl.DateTimeFormat("en-AU", options).format(dueAt).replace(/:00\s?(am|pm)/i, "$1");
}

export function formatEditorEditDueDateTimeSydney(dueAt: number) {
	return editorEditDueSydneyFormatter.format(dueAt);
}

export function formatEditorEditDueLabel(
	dueAt: number,
	now: Temporal.Instant | number = Temporal.Now.instant()
) {
	const nowMs = now instanceof Temporal.Instant ? now.epochMilliseconds : now;
	const msUntilDue = dueAt - nowMs;

	if (msUntilDue <= 0) {
		return "Overdue";
	}

	if (msUntilDue < HOUR_MS) {
		return "Due in <1 hour";
	}

	if (msUntilDue < DAY_MS) {
		const hoursUntilDue = Math.floor(msUntilDue / HOUR_MS);

		return hoursUntilDue === 1 ? "Due in 1 hour" : `Due in ${hoursUntilDue} hours`;
	}

	const daysUntilDue = Math.floor(msUntilDue / DAY_MS);

	return daysUntilDue === 1 ? "Due in 1 day" : `Due in ${daysUntilDue} days`;
}

function formatRelativeDateDistance(dayDifference: number) {
	const absoluteDays = Math.abs(dayDifference);

	if (absoluteDays < 30) {
		return `${absoluteDays} ${absoluteDays === 1 ? "day" : "days"}`;
	}

	if (absoluteDays < 365) {
		const months = Math.max(1, Math.round(absoluteDays / 30));

		return `${months} ${months === 1 ? "month" : "months"}`;
	}

	const years = Math.max(1, Math.round(absoluteDays / 365));

	return `${years} ${years === 1 ? "year" : "years"}`;
}

export function startOfMonth(date: Temporal.PlainDate) {
	return date.with({ day: 1 });
}

export function getTimeValueMinutes(time: string) {
	if (/\s[AP]M$/i.test(time.trim())) {
		return parseReadableTimeToMinutes(time);
	}

	return parseTimeToMinutes(time) ?? 0;
}

export function formatBookingTimestampTime(timestamp: number) {
	return new Intl.DateTimeFormat("en-AU", {
		hour: "numeric",
		hour12: true,
		minute: "2-digit",
		timeZone: STUDIO_TIME_ZONE
	})
		.format(timestamp)
		.replace(/\s?(am|pm)$/i, (_, meridiem: string) => meridiem.toUpperCase());
}

export function formatBookingDateMedium(dateValue: string) {
	const date = parseDateValue(dateValue);

	if (!date) {
		return dateValue;
	}

	return new Intl.DateTimeFormat("en-AU", {
		day: "numeric",
		month: "short",
		year: "numeric"
	}).format(date);
}

export function getBookingDayDifference(
	dateValue: string,
	now: Temporal.Instant | number = Temporal.Now.instant()
) {
	const bookingDate = parseDateValue(dateValue);
	const todayDate = parseDateValue(getSydneyDateValue(now));

	if (!bookingDate || !todayDate) {
		return null;
	}

	return todayDate.until(bookingDate, { largestUnit: "days" }).days;
}

export function formatBookingRelativeDate(
	dateValue: string,
	now: Temporal.Instant | number = Temporal.Now.instant()
) {
	const dayDifference = getBookingDayDifference(dateValue, now);

	if (dayDifference === null) {
		return dateValue;
	}

	if (dayDifference === 0) {
		return "Today";
	}

	if (dayDifference === 1) {
		return "Tomorrow";
	}

	if (dayDifference === -1) {
		return "Yesterday";
	}

	const distance = formatRelativeDateDistance(dayDifference);

	return dayDifference > 0 ? `In ${distance}` : `${distance} ago`;
}

export function formatBookingTimeLabel(timeValue: string | undefined) {
	if (!timeValue) {
		return "Time TBD";
	}

	return formatTimeValue(timeValue).replace(/(am|pm)$/i, " $1");
}

export function isUpcomingBooking(dateValue: string, timeValue: string, now = Date.now()) {
	return getBookingStartTimestamp(dateValue, timeValue) >= now;
}

export function toOptionId(value: string) {
	return value.toLowerCase().replaceAll(/[^a-z0-9]+/g, "-");
}

function parseReadableTimeToMinutes(time: string) {
	const match = time.trim().match(/^(\d{1,2}):(\d{2})\s([AP]M)$/i);

	if (!match) {
		return 0;
	}

	const hours = Number(match[1]);
	const minutes = Number(match[2]);
	const meridiem = match[3];

	if (!meridiem) {
		return 0;
	}

	const normalizedMeridiem = meridiem.toUpperCase();
	const normalizedHours = (hours % 12) + (normalizedMeridiem === "PM" ? 12 : 0);

	return normalizedHours * 60 + minutes;
}
