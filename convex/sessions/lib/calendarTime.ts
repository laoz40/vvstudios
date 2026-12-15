import { getDurationMinutes } from "#/domain/booking/catalog";
import {
	type BookingAvailabilitySettings,
	type BookingDaySchedule,
	overlapsBufferedBusyPeriod,
	type BusyDayWindow,
	type BusyPeriod,
	BOOKING_EVENT_BUFFER_MINUTES,
	BOOKING_TIME_OPTIONS
} from "#/domain/booking/availability";
import { err, ok, type Result } from "neverthrow";
import {
	getTimeZoneDateKey,
	getUtcInstantForZonedParts,
	parseCalendarDate,
	parseTimeOfDay,
	parseTimeToMinutes,
	startOfToday,
	addDays,
	parseDateValue as parseLocalDateValue
} from "#/domain/time/studio-time";

export interface BusyWindow {
	calendarId?: string;
	end: string;
	eventId?: string;
	start: string;
}

export interface SessionAvailabilityValidationError {
	reason:
		| "BOOKING_INVALID_DATE"
		| "BOOKING_INVALID_DURATION"
		| "BOOKING_INVALID_TIME"
		| "BOOKING_OUTSIDE_OPENING_HOURS"
		| "BOOKING_TOO_FAR_AHEAD"
		| "BOOKING_TOO_SOON"
		| "BOOKING_TIME_UNAVAILABLE"
		| "INVALID_ZONED_TIME";
}

export type SessionTimeParseError =
	| { reason: "BOOKING_INVALID_DATE" }
	| { reason: "BOOKING_INVALID_DURATION" }
	| { reason: "BOOKING_INVALID_TIME" }
	| { reason: "INVALID_ZONED_TIME" };

export interface SessionAvailabilityArgs {
	date: string;
	duration: string;
	latestBookableDate?: Date;
	now?: number;
	settings: BookingAvailabilitySettings;
	time: string;
	timeZone: string;
}

export function parseDurationMinutes(
	duration: string
): Result<number, { reason: "BOOKING_INVALID_DURATION" }> {
	const minutes = getDurationMinutes(duration);

	return minutes === null ? err({ reason: "BOOKING_INVALID_DURATION" }) : ok(minutes);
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

	return getUtcInstantForZonedParts({
		day: calendarDate.day,
		hours: timeOfDay.hours,
		minutes: timeOfDay.minutes,
		month: calendarDate.month,
		timeZone,
		year: calendarDate.year
	}).map((instant) => new Date(instant.epochMilliseconds));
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
	return getUtcDateForZonedDateTime(shiftCalendarDate(endDate, 1), "00:00", timeZone);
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

	return overlapsBufferedBusyPeriod({
		startAt: firstStartAt,
		endAt: firstEndAt,
		busyPeriod: { startAt: secondStartAt, endAt: secondEndAt },
		bufferMs
	});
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
function plainDateToLocalDate(plainDate: Temporal.PlainDate) {
	return new Date(plainDate.year, plainDate.month - 1, plainDate.day);
}

export function parseDateValue(value: string): Result<Date, { reason: "BOOKING_INVALID_DATE" }> {
	const date = parseLocalDateValue(value);

	return date ? ok(plainDateToLocalDate(date)) : err({ reason: "BOOKING_INVALID_DATE" });
}

export function validateBookingDateRange(
	bookingDate: Date,
	latestBookableDate: Date | undefined,
	now: number | undefined,
	settings: BookingAvailabilitySettings
): Result<BookingDaySchedule, SessionAvailabilityValidationError> {
	const today = plainDateToLocalDate(startOfToday(now ?? Date.now()));

	const lastBookableDate =
		latestBookableDate ??
		plainDateToLocalDate(addDays(startOfToday(now ?? Date.now()), settings.maxDaysAhead));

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
	now: number | undefined,
	leadTimeMinutes: number
): Result<null, SessionAvailabilityValidationError> {
	const earliestStartAt = (now ?? Date.now()) + leadTimeMinutes * 60 * 1000;

	if (bookingStart.getTime() < earliestStartAt) {
		return err({ reason: "BOOKING_TOO_SOON" as const });
	}

	return ok(null);
}

export function validateBookingDaySchedule(
	durationMinutes: number,
	time: string,
	daySchedule: BookingDaySchedule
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
		timeMin: getUtcDateForBufferedQuery(shiftCalendarDate(date, -1), "00:00").toISOString(),
		timeMax: getUtcDateForBufferedQuery(shiftCalendarDate(date, 1), "23:59").toISOString()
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
			const localDateKey = getTimeZoneDateKey(segmentStartMs, timeZone);

			const dayEndResult = getUtcDateForZonedDateTime(
				shiftCalendarDate(localDateKey, 1),
				"00:00",
				timeZone
			);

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

function shiftCalendarDate(date: string, deltaDays: number) {
	const calendarDate = parseCalendarDate(date);

	if (!calendarDate) {
		return date;
	}

	const nextDate = new Date(
		Date.UTC(calendarDate.year, calendarDate.month - 1, calendarDate.day + deltaDays, 0, 0, 0, 0)
	);

	const nextYear = nextDate.getUTCFullYear();
	const nextMonth = String(nextDate.getUTCMonth() + 1).padStart(2, "0");
	const nextDay = String(nextDate.getUTCDate()).padStart(2, "0");

	return `${nextYear}-${nextMonth}-${nextDay}`;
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

export function formatCalendarEventTime(dateTime: string, timeZone: string) {
	return new Intl.DateTimeFormat("en-AU", {
		hour: "numeric",
		minute: "2-digit",
		hour12: true,
		timeZone
	}).format(new Date(dateTime));
}
