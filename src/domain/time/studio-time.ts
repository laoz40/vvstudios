import { getDurationMinutesOrDefault } from "#/domain/booking/catalog";
import { err, ok, type Result } from "neverthrow";
import { z } from "zod";

export const STUDIO_TIME_ZONE = "Australia/Sydney";

const finiteInt = z.number().finite().int();

const isoDateStringSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

const calendarDateFieldsSchema = z
	.object({
		day: finiteInt.min(1).max(31),
		month: finiteInt.min(1).max(12),
		year: finiteInt.min(1)
	})
	.refine(
		({ day, month, year }) => {
			const date = new Date(0);
			date.setUTCFullYear(year, month - 1, day);

			return (
				date.getUTCFullYear() === year &&
				date.getUTCMonth() === month - 1 &&
				date.getUTCDate() === day
			);
		},
		{ message: "Invalid calendar date" }
	);

const calendarDateSchema = isoDateStringSchema
	.transform((value) => {
		const [year, month, day] = value.split("-").map(Number);

		return { year, month, day };
	})
	.pipe(calendarDateFieldsSchema);

export type CalendarDate = z.infer<typeof calendarDateSchema>;

const yearMonthStringSchema = z.string().regex(/^\d{4}-\d{2}$/);

const yearMonthSchema = yearMonthStringSchema
	.transform((value) => {
		const [year, month] = value.split("-").map(Number);

		return { year, month };
	})
	.pipe(z.object({ month: finiteInt.min(1).max(12), year: finiteInt.min(1) }));

export type YearMonth = z.infer<typeof yearMonthSchema>;

const timeOfDayFieldsSchema = z.object({
	hours: finiteInt.min(0).max(23),
	minutes: finiteInt.min(0).max(59)
});

const timeOfDayStringSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);

const timeOfDaySchema = timeOfDayStringSchema
	.transform((value) => {
		const [hours, minutes] = value.split(":").map(Number);

		return { hours, minutes };
	})
	.pipe(timeOfDayFieldsSchema);

export type TimeOfDay = z.infer<typeof timeOfDaySchema>;

const scheduleTimeStringSchema = z.string().regex(/^([01]\d|2[0-3]):(00|30)$/);

const scheduleTimeSchema = scheduleTimeStringSchema
	.transform((value) => {
		const [hours, minutes] = value.split(":").map(Number);

		return { hours, minutes };
	})
	.pipe(timeOfDayFieldsSchema);

export function parseCalendarDate(value: string): CalendarDate | null {
	const result = calendarDateSchema.safeParse(value);

	return result.success ? result.data : null;
}

export function parseYearMonth(value: string): YearMonth | null {
	const result = yearMonthSchema.safeParse(value);

	return result.success ? result.data : null;
}

export function parseTimeOfDay(value: string): TimeOfDay | null {
	const result = timeOfDaySchema.safeParse(value);

	return result.success ? result.data : null;
}

export function parseScheduleTime(value: string): TimeOfDay | null {
	const result = scheduleTimeSchema.safeParse(value);

	return result.success ? result.data : null;
}

export type ZonedDateTimeParts = {
	day: number;
	hours: number;
	minutes: number;
	month: number;
	seconds?: number;
	timeZone: string;
	year: number;
};

export type TimeZoneParts = {
	day: number;
	hours: number;
	minutes: number;
	month: number;
	seconds: number;
	year: number;
};

const timeZoneFormatterCache = new Map<string, Intl.DateTimeFormat>();

function getTimeZoneFormatter(timeZone: string) {
	const cachedFormatter = timeZoneFormatterCache.get(timeZone);

	if (cachedFormatter) {
		return cachedFormatter;
	}

	const formatter = new Intl.DateTimeFormat("en-CA", {
		day: "2-digit",
		hour: "2-digit",
		hour12: false,
		hourCycle: "h23",
		minute: "2-digit",
		month: "2-digit",
		second: "2-digit",
		timeZone,
		year: "numeric"
	});

	timeZoneFormatterCache.set(timeZone, formatter);

	return formatter;
}

function getTimeZonePartValue(
	parts: Intl.DateTimeFormatPart[],
	type: Intl.DateTimeFormatPartTypes
) {
	return Number(parts.find((part) => part.type === type)?.value);
}

export function getTimeZoneParts(date: Date | number, timeZone: string): TimeZoneParts {
	const parts = getTimeZoneFormatter(timeZone).formatToParts(date);
	const hour = getTimeZonePartValue(parts, "hour");

	return {
		day: getTimeZonePartValue(parts, "day"),
		hours: hour === 24 ? 0 : hour,
		minutes: getTimeZonePartValue(parts, "minute"),
		month: getTimeZonePartValue(parts, "month"),
		seconds: getTimeZonePartValue(parts, "second"),
		year: getTimeZonePartValue(parts, "year")
	};
}

export function getTimeZoneDateKey(date: Date | number, timeZone: string) {
	const parts = getTimeZoneParts(date, timeZone);

	return `${parts.year}-${String(parts.month).padStart(2, "0")}-${String(parts.day).padStart(2, "0")}`;
}

export function resolveUtcMsForZonedParts(
	{ day, hours, minutes, month, seconds = 0, timeZone, year }: ZonedDateTimeParts,
	options?: { useInitialHourOffset: true }
) {
	const targetUtcMs = Date.UTC(year, month - 1, day, hours, minutes, seconds, 0);
	const useInitialHourOffset = options?.useInitialHourOffset === true;
	let guessUtcMs = targetUtcMs;

	for (let iteration = 0; iteration < 3; iteration += 1) {
		const zonedParts = getTimeZoneParts(guessUtcMs, timeZone);

		const currentUtcMs = Date.UTC(
			zonedParts.year,
			zonedParts.month - 1,
			zonedParts.day,
			zonedParts.hours,
			useInitialHourOffset ? minutes : zonedParts.minutes,
			useInitialHourOffset ? seconds : zonedParts.seconds,
			0
		);

		const diffMs = targetUtcMs - currentUtcMs;

		guessUtcMs += diffMs;

		if (diffMs === 0 || useInitialHourOffset) {
			break;
		}
	}

	return guessUtcMs;
}

export function getUtcDateForZonedParts(
	parts: ZonedDateTimeParts
): Result<Date, { reason: "INVALID_ZONED_TIME" }> {
	const seconds = parts.seconds ?? 0;
	const resolvedDate = new Date(resolveUtcMsForZonedParts({ ...parts, seconds }));
	const resolvedParts = getTimeZoneParts(resolvedDate, parts.timeZone);

	if (
		resolvedParts.year !== parts.year ||
		resolvedParts.month !== parts.month ||
		resolvedParts.day !== parts.day ||
		resolvedParts.hours !== parts.hours ||
		resolvedParts.minutes !== parts.minutes ||
		resolvedParts.seconds !== seconds
	) {
		return err({ reason: "INVALID_ZONED_TIME" });
	}

	return ok(resolvedDate);
}

export function getUtcDateForZonedDateTime(dateValue: string, timeValue: string, timeZone: string) {
	const calendarDate = parseCalendarDate(dateValue);

	if (!calendarDate) {
		return null;
	}

	const timeOfDay = parseTimeOfDay(timeValue);

	if (!timeOfDay) {
		return null;
	}

	const zonedTimeResult = getUtcDateForZonedParts({
		day: calendarDate.day,
		hours: timeOfDay.hours,
		minutes: timeOfDay.minutes,
		month: calendarDate.month,
		timeZone,
		year: calendarDate.year
	});

	return zonedTimeResult.isOk() ? zonedTimeResult.value : null;
}

export function parseTimeToMinutes(time: string) {
	const timeOfDay = parseTimeOfDay(time);

	if (!timeOfDay) {
		return null;
	}

	return timeOfDay.hours * 60 + timeOfDay.minutes;
}

export function formatMinutesToTime(totalMinutes: number) {
	const normalizedMinutes = totalMinutes % (24 * 60);
	const hours = Math.floor(normalizedMinutes / 60);
	const minutes = normalizedMinutes % 60;

	return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

export function formatDateValue(date: Date) {
	return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(
		date.getDate()
	).padStart(2, "0")}`;
}

export function parseDateValue(value: string) {
	if (!value) {
		return undefined;
	}

	const calendarDate = parseCalendarDate(value);

	if (!calendarDate) {
		return undefined;
	}

	return new Date(calendarDate.year, calendarDate.month - 1, calendarDate.day);
}

export function startOfToday(today = new Date()) {
	return new Date(today.getFullYear(), today.getMonth(), today.getDate());
}

export function addDays(date: Date, days: number) {
	const result = new Date(date);
	result.setDate(result.getDate() + days);

	return result;
}

export function formatTimestampDateLong(
	timestamp: number,
	timeZone = STUDIO_TIME_ZONE,
	weekday?: "long"
) {
	return new Intl.DateTimeFormat("en-AU", {
		day: "numeric",
		month: "long",
		weekday,
		timeZone,
		year: "numeric"
	}).format(timestamp);
}

export function formatTimestampDateShort(timestamp: Date | number, timeZone = STUDIO_TIME_ZONE) {
	return new Intl.DateTimeFormat("en-AU", {
		day: "numeric",
		month: "short",
		timeZone,
		year: "numeric"
	}).format(timestamp);
}

export function formatTimeValue(time: string) {
	const timeOfDay = parseTimeOfDay(time);

	if (!timeOfDay) {
		return time;
	}

	return new Intl.DateTimeFormat("en-AU", { hour: "numeric", hour12: true, minute: "2-digit" })
		.format(new Date(2000, 0, 1, timeOfDay.hours, timeOfDay.minutes))
		.replace(/\s?(am|pm)$/i, "$1");
}

export function formatBookingTimeRange(timeValue: string, duration: string) {
	const startMinutes = parseTimeToMinutes(timeValue) ?? 0;
	const endMinutes = startMinutes + getDurationMinutesOrDefault(duration);

	return `${formatTimeValue(timeValue)} - ${formatTimeValue(formatMinutesToTime(endMinutes))}`;
}

export function formatCalendarEventDate(dateTime: string, timeZone: string) {
	return new Intl.DateTimeFormat("en-AU", {
		weekday: "long",
		month: "long",
		day: "numeric",
		year: "numeric",
		timeZone
	}).format(new Date(dateTime));
}

export function formatSessionDateLong(date: string) {
	const calendarDate = parseCalendarDate(date);

	if (!calendarDate) {
		return date;
	}

	return new Intl.DateTimeFormat("en-AU", {
		weekday: "long",
		month: "long",
		day: "numeric",
		year: "numeric"
	}).format(new Date(calendarDate.year, calendarDate.month - 1, calendarDate.day));
}

export function formatSessionDateWithoutYear(date: string) {
	const calendarDate = parseCalendarDate(date);

	if (!calendarDate) {
		return date;
	}

	const { day, month } = calendarDate;
	const suffix = getOrdinalSuffix(day);

	const monthLabel = new Intl.DateTimeFormat("en-AU", { month: "long" }).format(
		new Date(2000, month - 1, day)
	);

	return `${day}${suffix} ${monthLabel}`;
}

export function formatSessionDateShort(date: string) {
	const [year, month, day] = date.split("-");

	if (!year || !month || !day) {
		return date;
	}

	return `${day}/${month}/${year.slice(-2)}`;
}

function getOrdinalSuffix(day: number) {
	if (day >= 11 && day <= 13) {
		return "th";
	}

	switch (day % 10) {
		case 1:
			return "st";
		case 2:
			return "nd";
		case 3:
			return "rd";
		default:
			return "th";
	}
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;

type TimeZoneDate = CalendarDate & { hour: number };

export function getTimeZoneDate(date: Date, timeZone: string): TimeZoneDate {
	const { day, hours, month, year } = getTimeZoneParts(date, timeZone);

	return { day, hour: hours, month, year };
}

export function getUtcTimeForTimeZoneDate(
	{ day, hour, month, year }: TimeZoneDate,
	timeZone: string
) {
	// Keep the hour offset used by existing reminder and admin search windows.
	return resolveUtcMsForZonedParts(
		{ day, hours: hour, minutes: 0, month, timeZone, year },
		{ useInitialHourOffset: true }
	);
}

export const getTimeZoneDayRange = (date: Date, timeZone: string, dayOffset = 0) => {
	const currentDay = getTimeZoneDate(date, timeZone);

	const targetDate = new Date(
		Date.UTC(currentDay.year, currentDay.month - 1, currentDay.day) + dayOffset * MS_PER_DAY
	);

	const nextDate = new Date(targetDate.getTime() + MS_PER_DAY);
	const targetDay = getTimeZoneDate(targetDate, timeZone);
	const nextDay = getTimeZoneDate(nextDate, timeZone);

	return {
		dayEnd: getUtcTimeForTimeZoneDate({ ...nextDay, hour: 0 }, timeZone),
		dayStart: getUtcTimeForTimeZoneDate({ ...targetDay, hour: 0 }, timeZone)
	};
};
