import { err, ok, type Result } from "neverthrow";
import {
	overlapsBufferedBusyPeriod,
	type BusyDayWindow,
	type BusyPeriod
} from "#/domain/booking/availability";
import {
	BOOKING_EVENT_BUFFER_MINUTES,
	BOOKING_TIME_OPTIONS
} from "#studio/lib/bookingAvailabilitySettings";
import { getTimeZoneDateKey, getUtcDateForZonedParts } from "#studio/lib/zonedDateTime";
import {
	type CalendarDate,
	type TimeOfDay,
	parseCalendarDate,
	parseTimeOfDay
} from "#studio/lib/calendarDate";

export interface BusyWindow {
	calendarId?: string;
	end: string;
	eventId?: string;
	start: string;
}

export type SessionAvailabilitySettings = {
	eventBufferMinutes: number;
	leadTimeMinutes: number;
	maxDaysAhead: number;
	weekSchedule: Array<{ endTime: string; startTime: string }>;
};

export type SessionAvailabilityValidationError = {
	reason:
		| "BOOKING_INVALID_DATE"
		| "BOOKING_INVALID_DURATION"
		| "BOOKING_INVALID_TIME"
		| "BOOKING_OUTSIDE_OPENING_HOURS"
		| "BOOKING_TOO_FAR_AHEAD"
		| "BOOKING_TOO_SOON"
		| "BOOKING_TIME_UNAVAILABLE"
		| "INVALID_ZONED_TIME";
};

export type SessionTimeParseError =
	| { reason: "BOOKING_INVALID_DATE" }
	| { reason: "BOOKING_INVALID_DURATION" }
	| { reason: "BOOKING_INVALID_TIME" }
	| { reason: "INVALID_ZONED_TIME" };

export type SessionAvailabilityArgs = {
	date: string;
	duration: string;
	latestBookableDate?: Date;
	now?: number;
	settings: SessionAvailabilitySettings;
	time: string;
	timeZone: string;
};

export type SessionAvailabilityDayInput = {
	args: SessionAvailabilityArgs;
	durationMinutes: number;
	daySchedule: { endTime: string; startTime: string };
};

export function availabilityNow(args: SessionAvailabilityArgs) {
	return args.now ?? Date.now();
}

export function validateAvailabilityDateRange(args: SessionAvailabilityArgs, bookingDate: Date) {
	return validateBookingDateRange(
		bookingDate,
		args.latestBookableDate,
		availabilityNow(args),
		args.settings
	);
}

export function validateAvailabilityDay(input: SessionAvailabilityDayInput) {
	return validateBookingDaySchedule(input.durationMinutes, input.args.time, input.daySchedule);
}

export function validateAvailabilityLeadTime(args: SessionAvailabilityArgs, bookingStart: Date) {
	return validateBookingLeadTime(
		bookingStart,
		availabilityNow(args),
		args.settings.leadTimeMinutes
	);
}

export function parseDurationMinutes(
	duration: string
): Result<number, { reason: "BOOKING_INVALID_DURATION" }> {
	if (duration === "1h") return ok(60);

	if (duration === "2h") return ok(120);

	if (duration === "3h") return ok(180);

	return err({ reason: "BOOKING_INVALID_DURATION" });
}

export function parseDate(date: string): Result<CalendarDate, { reason: "BOOKING_INVALID_DATE" }> {
	const calendarDate = parseCalendarDate(date);

	return calendarDate ? ok(calendarDate) : err({ reason: "BOOKING_INVALID_DATE" });
}

export function parseTime(time: string): Result<TimeOfDay, { reason: "BOOKING_INVALID_TIME" }> {
	const timeOfDay = parseTimeOfDay(time);

	return timeOfDay ? ok(timeOfDay) : err({ reason: "BOOKING_INVALID_TIME" });
}

// turn a local date and time in a timezone into a real utc date
export function getUtcDateForZonedDateTime(
	date: string,
	time: string,
	timeZone: string
): Result<Date, Exclude<SessionTimeParseError, { reason: "BOOKING_INVALID_DURATION" }>> {
	const calendarDate = parseCalendarDate(date);

	if (!calendarDate) {
		return err({ reason: "BOOKING_INVALID_DATE" });
	}

	const timeOfDay = parseTimeOfDay(time);

	if (!timeOfDay) {
		return err({ reason: "BOOKING_INVALID_TIME" });
	}

	return getUtcDateForZonedParts({
		day: calendarDate.day,
		hours: timeOfDay.hours,
		minutes: timeOfDay.minutes,
		month: calendarDate.month,
		timeZone,
		year: calendarDate.year
	});
}

function nextCalendarDate(date: string) {
	const calendarDate = parseCalendarDate(date);

	if (!calendarDate) {
		return date;
	}

	const nextDate = new Date(
		Date.UTC(calendarDate.year, calendarDate.month - 1, calendarDate.day + 1, 0, 0, 0, 0)
	);

	const nextYear = nextDate.getUTCFullYear();
	const nextMonth = String(nextDate.getUTCMonth() + 1).padStart(2, "0");
	const nextDay = String(nextDate.getUTCDate()).padStart(2, "0");

	return `${nextYear}-${nextMonth}-${nextDay}`;
}

export function mapDateAvailabilityRangeFromStartStep(
	startDate: string,
	timeZone: string,
	timeMaxDate: Date
) {
	return getUtcDateForZonedDateTime(startDate, "00:00", timeZone).map((timeMinDate) => ({
		timeMax: timeMaxDate.toISOString(),
		timeMin: timeMinDate.toISOString()
	}));
}

export function getDateAvailabilityEndDateTime(endDate: string, timeZone: string) {
	return getUtcDateForZonedDateTime(nextCalendarDate(endDate), "00:00", timeZone);
}

export function buildEventWindow(
	date: string,
	time: string,
	duration: string,
	timeZone: string
): Result<{ startDateTime: string; endDateTime: string }, SessionTimeParseError> {
	const durationResult = parseDurationMinutes(duration);

	if (durationResult.isErr()) return err(durationResult.error);
	const minutes = durationResult.value;

	return getUtcDateForZonedDateTime(date, time, timeZone).map((startUtc) => {
		const endUtc = new Date(startUtc.getTime() + minutes * 60 * 1000);

		return { startDateTime: startUtc.toISOString(), endDateTime: endUtc.toISOString() };
	});
}

// keep only the times that do not overlap with busy calendar events
interface GetAvailableTimeOptionsArgs {
	busyWindows: BusyWindow[];
	date: string;
	duration: string;
	eventBufferMinutes?: number;
	timeZone: string;
}

export function getAvailableTimeOptions({
	busyWindows,
	date,
	duration,
	eventBufferMinutes = BOOKING_EVENT_BUFFER_MINUTES,
	timeZone
}: GetAvailableTimeOptionsArgs) {
	return BOOKING_TIME_OPTIONS.filter((time) =>
		isTimeSlotAvailable({ busyWindows, date, duration, eventBufferMinutes, time, timeZone })
	);
}

// check if one booking time overlaps with any busy calendar event
interface IsTimeSlotAvailableArgs {
	busyWindows: BusyWindow[];
	date: string;
	duration: string;
	eventBufferMinutes?: number;
	time: string;
	timeZone: string;
}

export function doSessionWindowsOverlap({
	firstDuration,
	firstStartAt,
	secondDuration,
	secondStartAt,
	eventBufferMinutes
}: {
	firstDuration: string;
	firstStartAt: number;
	secondDuration: string;
	secondStartAt: number;
	eventBufferMinutes: number;
}) {
	const firstDurationResult = parseDurationMinutes(firstDuration);
	const secondDurationResult = parseDurationMinutes(secondDuration);

	if (firstDurationResult.isErr() || secondDurationResult.isErr()) {
		return true;
	}

	const bufferMs = eventBufferMinutes * 60 * 1000;
	const firstEndAt = firstStartAt + firstDurationResult.value * 60 * 1000;
	const secondEndAt = secondStartAt + secondDurationResult.value * 60 * 1000;

	return firstStartAt < secondEndAt + bufferMs && firstEndAt + bufferMs > secondStartAt;
}

export function isTimeSlotAvailable({
	busyWindows,
	date,
	duration,
	eventBufferMinutes = BOOKING_EVENT_BUFFER_MINUTES,
	time,
	timeZone
}: IsTimeSlotAvailableArgs) {
	const eventWindowResult = buildEventWindow(date, time, duration, timeZone);

	if (eventWindowResult.isErr()) {
		return false;
	}

	const startAt = Date.parse(eventWindowResult.value.startDateTime);
	const endAt = Date.parse(eventWindowResult.value.endDateTime);
	const bufferMs = eventBufferMinutes * 60 * 1000;

	return !busyWindows.some((window) =>
		overlapsBufferedBusyPeriod({
			startAt,
			endAt,
			busyPeriod: { startAt: Date.parse(window.start), endAt: Date.parse(window.end) },
			bufferMs
		})
	);
}

// wider search range for google calendar
// this helps catch events that start the night before or end the next day
// and still block time on the selected date
export function parseDateValue(value: string): Result<Date, { reason: "BOOKING_INVALID_DATE" }> {
	const calendarDate = parseCalendarDate(value);

	if (!calendarDate) {
		return err({ reason: "BOOKING_INVALID_DATE" });
	}

	return ok(new Date(calendarDate.year, calendarDate.month - 1, calendarDate.day));
}

function parseTimeToMinutes(time: string) {
	const timeOfDay = parseTimeOfDay(time);

	if (!timeOfDay) {
		return null;
	}

	return timeOfDay.hours * 60 + timeOfDay.minutes;
}

function startOfToday(now = new Date()) {
	return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

function addDays(date: Date, days: number) {
	const result = new Date(date);
	result.setDate(result.getDate() + days);

	return result;
}

export function validateBookingDateRange(
	bookingDate: Date,
	latestBookableDate: Date | undefined,
	now: number,
	settings: SessionAvailabilitySettings
): Result<{ endTime: string; startTime: string }, SessionAvailabilityValidationError> {
	const today = startOfToday(new Date(now));
	const lastBookableDate = latestBookableDate ?? addDays(today, settings.maxDaysAhead);

	if (bookingDate < today) {
		return err({ reason: "BOOKING_TOO_SOON" });
	}

	if (bookingDate > lastBookableDate) {
		return err({ reason: "BOOKING_TOO_FAR_AHEAD" });
	}

	const bookingDay = bookingDate.getDay();
	const daySchedule = settings.weekSchedule.find((_schedule, day) => day === bookingDay);

	if (!daySchedule) {
		return err({ reason: "BOOKING_OUTSIDE_OPENING_HOURS" });
	}

	return ok(daySchedule);
}

export function validateBookingLeadTime(
	bookingStart: Date,
	now: number,
	leadTimeMinutes: number
): Result<null, SessionAvailabilityValidationError> {
	const earliestStartAt = now + leadTimeMinutes * 60 * 1000;

	if (bookingStart.getTime() < earliestStartAt) {
		return err({ reason: "BOOKING_TOO_SOON" as const });
	}

	return ok(null);
}

export function validateBookingDaySchedule(
	durationMinutes: number,
	time: string,
	daySchedule: { endTime: string; startTime: string }
): Result<null, SessionAvailabilityValidationError> {
	const startMinutes = parseTimeToMinutes(time);
	const dayStartMinutes = parseTimeToMinutes(daySchedule.startTime);
	const dayEndMinutes = parseTimeToMinutes(daySchedule.endTime);

	if (startMinutes === null || dayStartMinutes === null || dayEndMinutes === null) {
		return err({ reason: "BOOKING_INVALID_TIME" as const });
	}

	const endMinutes = startMinutes + durationMinutes;

	if (startMinutes < dayStartMinutes || endMinutes > dayEndMinutes) {
		return err({ reason: "BOOKING_OUTSIDE_OPENING_HOURS" as const });
	}

	return ok(null);
}

export function getAvailabilityRange(date: string) {
	return {
		timeMin: getUtcDateForBufferedQuery(getPreviousDate(date), "00:00").toISOString(),
		timeMax: getUtcDateForBufferedQuery(getNextDate(date), "23:59").toISOString()
	};
}

export function groupBusyWindowsByDay(
	busyWindows: BusyWindow[],
	timeZone: string
): Result<BusyDayWindow[], Exclude<SessionTimeParseError, { reason: "BOOKING_INVALID_DURATION" }>> {
	const dayBuckets = new Map<string, BusyDayWindow>();

	for (const window of busyWindows) {
		let segmentStartMs = Date.parse(window.start);
		const windowEndMs = Date.parse(window.end);

		while (segmentStartMs < windowEndMs) {
			const segmentStartDate = new Date(segmentStartMs);
			const localDateKey = getLocalDateKey(segmentStartDate, timeZone);
			const dayEndResult = getUtcDateForZonedDateTime(getNextDate(localDateKey), "00:00", timeZone);

			if (dayEndResult.isErr()) {
				return err(dayEndResult.error);
			}

			const dayEndMs = dayEndResult.value.getTime();
			const segmentEndMs = Math.min(windowEndMs, dayEndMs);
			const bucket = getOrCreateDayBucket(dayBuckets, localDateKey, timeZone);

			const busyPeriod: BusyPeriod = {
				end: formatTimeInTimeZone(
					new Date(segmentEndMs === dayEndMs ? segmentEndMs - 60 * 1000 : segmentEndMs),
					timeZone
				),
				endAt: segmentEndMs,
				start: formatTimeInTimeZone(segmentStartDate, timeZone),
				startAt: segmentStartMs
			};

			if (window.calendarId) {
				busyPeriod.calendarId = window.calendarId;
			}

			if (window.eventId) {
				busyPeriod.eventId = window.eventId;
			}

			bucket.busyPeriods.push(busyPeriod);

			segmentStartMs = segmentEndMs;
		}
	}

	return ok(Array.from(dayBuckets.values()));
}

export function groupBusyDaysByMonth(busyDays: BusyDayWindow[]) {
	const busyWindowsByMonth: Record<string, BusyDayWindow[]> = {};

	for (const busyDay of busyDays) {
		const month = busyDay.date.slice(0, 7);
		busyWindowsByMonth[month] = [...(busyWindowsByMonth[month] ?? []), busyDay];
	}

	return busyWindowsByMonth;
}

// turn google event dates into one normal datetime value we can compare (for all day events)
interface EventDateTimeRange {
	date?: string | null;
	dateTime?: string | null;
}

export function getEventDateTime(
	dateTimeRange: EventDateTimeRange | null | undefined,
	timeZone: string
) {
	if (dateTimeRange?.dateTime) {
		return dateTimeRange.dateTime;
	}

	if (dateTimeRange?.date) {
		return getUtcDateForZonedDateTime(dateTimeRange.date, "00:00", timeZone)
			.map((date) => date.toISOString())
			.unwrapOr(null);
	}

	return null;
}

function getUtcDateForBufferedQuery(date: string, time: string) {
	return new Date(`${date}T${time}:00.000Z`);
}

function getPreviousDate(date: string) {
	const calendarDate = parseCalendarDate(date);

	if (!calendarDate) {
		return date;
	}

	const previousDate = new Date(
		Date.UTC(calendarDate.year, calendarDate.month - 1, calendarDate.day - 1, 0, 0, 0, 0)
	);

	const previousYear = previousDate.getUTCFullYear();
	const previousMonth = String(previousDate.getUTCMonth() + 1).padStart(2, "0");
	const previousDay = String(previousDate.getUTCDate()).padStart(2, "0");

	return `${previousYear}-${previousMonth}-${previousDay}`;
}

function getNextDate(date: string) {
	const calendarDate = parseCalendarDate(date);

	if (!calendarDate) {
		return date;
	}

	const nextDate = new Date(
		Date.UTC(calendarDate.year, calendarDate.month - 1, calendarDate.day + 1, 0, 0, 0, 0)
	);

	const nextYear = nextDate.getUTCFullYear();
	const nextMonth = String(nextDate.getUTCMonth() + 1).padStart(2, "0");
	const nextDay = String(nextDate.getUTCDate()).padStart(2, "0");

	return `${nextYear}-${nextMonth}-${nextDay}`;
}

function getLocalDateKey(date: Date, timeZone: string) {
	return getTimeZoneDateKey(date, timeZone);
}

function getOrCreateDayBucket(
	dayBuckets: Map<string, BusyDayWindow>,
	date: string,
	timeZone: string
) {
	const existingBucket = dayBuckets.get(date);

	if (existingBucket) {
		return existingBucket;
	}

	const bucket: BusyDayWindow = {
		busyPeriods: [],
		date,
		label: formatDayLabel(date, timeZone),
		timeZone
	};

	dayBuckets.set(date, bucket);

	return bucket;
}

function formatDayLabel(date: string, timeZone: string) {
	return getUtcDateForZonedDateTime(date, "12:00", timeZone)
		.map((labelDate) =>
			new Intl.DateTimeFormat("en-US", {
				day: "numeric",
				month: "short",
				weekday: "short",
				timeZone
			}).format(labelDate)
		)
		.unwrapOr(date);
}

function formatTimeInTimeZone(date: Date, timeZone: string) {
	return new Intl.DateTimeFormat("en-US", {
		hour: "numeric",
		hour12: true,
		minute: "2-digit",
		timeZone
	}).format(date);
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

export function formatCalendarEventTime(dateTime: string, timeZone: string) {
	return new Intl.DateTimeFormat("en-AU", {
		hour: "numeric",
		minute: "2-digit",
		hour12: true,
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

export function formatSessionDateShort(date: string) {
	const [year, month, day] = date.split("-");

	if (!year || !month || !day) {
		return date;
	}

	return `${day}/${month}/${year.slice(-2)}`;
}
