import { getBookingStartTimestamp } from "#/domain/booking/editor-due";
import {
	formatMinutesToTime,
	formatTimeValue,
	formatTimestampDateShort,
	getTimeZoneDateKey,
	getTimeZoneParts,
	parseDateValue,
	parseTimeToMinutes,
	parseYearMonth,
	STUDIO_TIME_ZONE
} from "#/domain/time/studio-time";

const HOUR_MS = 60 * 60 * 1000;

const DAY_MS = 24 * HOUR_MS;

export function formatMonthKey(date: Date) {
	return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

export function parseMonthKey(monthKey: string) {
	const yearMonth = parseYearMonth(monthKey);

	if (!yearMonth) {
		throw new Error(`Invalid month key: ${monthKey}`);
	}

	return new Date(yearMonth.year, yearMonth.month - 1, 1);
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

	const day = String(date.getDate()).padStart(2, "0");
	const month = String(date.getMonth() + 1).padStart(2, "0");
	const year = String(date.getFullYear()).slice(-2);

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

export function formatShortMonthFullDate(date: Date | number) {
	return formatTimestampDateShort(date);
}

export function getSydneyDateValue(date = new Date()) {
	return getTimeZoneDateKey(date, STUDIO_TIME_ZONE);
}

export function getSydneyTimeValue(date: Date | number) {
	const { hours, minutes } = getTimeZoneParts(date, STUDIO_TIME_ZONE);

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

export function formatEditorEditDueDateTime(dueAt: number, now = new Date()) {
	const dueDate = new Date(dueAt);

	const options: Intl.DateTimeFormatOptions = {
		day: "numeric",
		hour: "numeric",
		hour12: true,
		minute: "2-digit",
		month: "short",
		timeZoneName: "short"
	};

	if (dueDate.getFullYear() !== now.getFullYear()) {
		options.year = "numeric";
	}

	return new Intl.DateTimeFormat("en-AU", options).format(dueDate).replace(/:00\s?(am|pm)/i, "$1");
}

export function formatEditorEditDueDateTimeSydney(dueAt: number) {
	return editorEditDueSydneyFormatter.format(dueAt);
}

export function formatEditorEditDueEmailLabel(dueAt: number) {
	return editorEditDueEmailFormatter.format(dueAt);
}

export function formatEditorEditDueLabel(dueAt: number, now = new Date()) {
	const msUntilDue = dueAt - now.getTime();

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

function getDateUtcTimestamp(dateValue: string) {
	const date = parseDateValue(dateValue);

	if (!date) {
		return null;
	}

	return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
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

export function startOfMonth(date: Date) {
	return new Date(date.getFullYear(), date.getMonth(), 1);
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

	return formatShortMonthFullDate(date);
}

export function getBookingDayDifference(dateValue: string, now = new Date()) {
	const bookingTimestamp = getDateUtcTimestamp(dateValue);
	const todayTimestamp = getDateUtcTimestamp(getSydneyDateValue(now));

	if (bookingTimestamp === null || todayTimestamp === null) {
		return null;
	}

	return Math.round((bookingTimestamp - todayTimestamp) / (24 * 60 * 60 * 1000));
}

export function formatBookingRelativeDate(dateValue: string, now = new Date()) {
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
