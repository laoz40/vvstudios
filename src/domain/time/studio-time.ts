import { install as installTemporalPolyfill } from "temporal-polyfill/shim";
import { getDurationMinutesOrDefault } from "#/domain/booking/catalog";
import { err, ok, type Result } from "neverthrow";
import { z } from "zod";

installTemporalPolyfill();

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
			const plainDate = Temporal.PlainDate.from({ day, month, year });

			return plainDate.year === year && plainDate.month === month && plainDate.day === day;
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

function toInstant(value: Temporal.Instant | number): Temporal.Instant {
	return value instanceof Temporal.Instant ? value : Temporal.Instant.fromEpochMilliseconds(value);
}

export function getTimeZoneParts(
	timestamp: Temporal.Instant | number,
	timeZone: string
): TimeZoneParts {
	const zoned = toInstant(timestamp).toZonedDateTimeISO(timeZone);

	return {
		day: zoned.day,
		hours: zoned.hour,
		minutes: zoned.minute,
		month: zoned.month,
		seconds: zoned.second,
		year: zoned.year
	};
}

export function getTimeZoneDateKey(timestamp: Temporal.Instant | number, timeZone: string) {
	return toInstant(timestamp).toZonedDateTimeISO(timeZone).toPlainDate().toString();
}

export function resolveUtcMsForZonedParts({
	day,
	hours,
	minutes,
	month,
	seconds = 0,
	timeZone,
	year
}: ZonedDateTimeParts) {
	return Temporal.ZonedDateTime.from({
		day,
		hour: hours,
		minute: minutes,
		month,
		second: seconds,
		timeZone,
		year
	}).epochMilliseconds;
}

export function getUtcInstantForZonedParts(
	parts: ZonedDateTimeParts
): Result<Temporal.Instant, { reason: "INVALID_ZONED_TIME" }> {
	const seconds = parts.seconds ?? 0;

	const zoned = Temporal.ZonedDateTime.from({
		day: parts.day,
		hour: parts.hours,
		minute: parts.minutes,
		month: parts.month,
		second: seconds,
		timeZone: parts.timeZone,
		year: parts.year
	});

	if (
		zoned.year !== parts.year ||
		zoned.month !== parts.month ||
		zoned.day !== parts.day ||
		zoned.hour !== parts.hours ||
		zoned.minute !== parts.minutes ||
		zoned.second !== seconds
	) {
		return err({ reason: "INVALID_ZONED_TIME" });
	}

	return ok(zoned.toInstant());
}

export function getUtcInstantForZonedDateTime(
	dateValue: string,
	timeValue: string,
	timeZone: string
) {
	const calendarDate = parseCalendarDate(dateValue);

	if (!calendarDate) {
		return null;
	}

	const timeOfDay = parseTimeOfDay(timeValue);

	if (!timeOfDay) {
		return null;
	}

	const zonedTimeResult = getUtcInstantForZonedParts({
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

export function formatDateValue(date: Temporal.PlainDate) {
	return date.toString();
}

export function parseDateValue(value: string) {
	if (!value) {
		return undefined;
	}

	const calendarDate = parseCalendarDate(value);

	if (!calendarDate) {
		return undefined;
	}

	return Temporal.PlainDate.from(calendarDate);
}

export function startOfToday(timestamp?: Temporal.Instant | number) {
	if (timestamp === undefined) {
		return Temporal.Now.plainDateISO();
	}

	return toInstant(timestamp).toZonedDateTimeISO(Temporal.Now.timeZoneId()).toPlainDate();
}

export function addDays(date: Temporal.PlainDate, days: number) {
	return date.add({ days });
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

export function formatTimestampDateShort(
	timestamp: Temporal.Instant | number,
	timeZone = STUDIO_TIME_ZONE
) {
	return new Intl.DateTimeFormat("en-AU", {
		day: "numeric",
		month: "short",
		timeZone,
		year: "numeric"
	}).format(timestamp instanceof Temporal.Instant ? timestamp.epochMilliseconds : timestamp);
}

export function formatTimeValue(time: string) {
	const timeOfDay = parseTimeOfDay(time);

	if (!timeOfDay) {
		return time;
	}

	return new Intl.DateTimeFormat("en-AU", { hour: "numeric", hour12: true, minute: "2-digit" })
		.format(Temporal.PlainTime.from({ hour: timeOfDay.hours, minute: timeOfDay.minutes }))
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
	}).format(Temporal.Instant.from(dateTime));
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
	}).format(Temporal.PlainDate.from(calendarDate));
}

export function formatSessionDateWithoutYear(date: string) {
	const calendarDate = parseCalendarDate(date);

	if (!calendarDate) {
		return date;
	}

	const { day, month } = calendarDate;
	const suffix = getOrdinalSuffix(day);

	const monthLabel = new Intl.DateTimeFormat("en-AU", { month: "long" }).format(
		Temporal.PlainDate.from({ day, month, year: 2000 })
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

type TimeZoneDate = CalendarDate & { hour: number };

export function getTimeZoneDate(
	timestamp: Temporal.Instant | number,
	timeZone: string
): TimeZoneDate {
	const { day, hours, month, year } = getTimeZoneParts(timestamp, timeZone);

	return { day, hour: hours, month, year };
}

export function getUtcTimeForTimeZoneDate(
	{ day, hour, month, year }: TimeZoneDate,
	timeZone: string
) {
	return resolveUtcMsForZonedParts({ day, hours: hour, minutes: 0, month, timeZone, year });
}

export function getTimeZoneDayRange(
	timestamp: Temporal.Instant | number,
	timeZone: string,
	dayOffset = 0
) {
	const currentDate = toInstant(timestamp).toZonedDateTimeISO(timeZone).toPlainDate();
	const targetDate = currentDate.add({ days: dayOffset });
	const nextDate = targetDate.add({ days: 1 });

	return {
		dayEnd: nextDate.toZonedDateTime({ plainTime: "00:00", timeZone }).epochMilliseconds,
		dayStart: targetDate.toZonedDateTime({ plainTime: "00:00", timeZone }).epochMilliseconds
	};
}
