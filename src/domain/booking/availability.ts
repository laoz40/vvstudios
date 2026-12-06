import { getDurationMinutesOrDefault } from "#/domain/booking/catalog";
import {
	getUtcDateForZonedDateTime,
	parseCalendarDate,
	parseTimeToMinutes,
	STUDIO_TIME_ZONE
} from "#/domain/time/studio-time";

export interface BookingDaySchedule {
	endTime: string;
	startTime: string;
}

export interface BookingAvailabilitySettings {
	eventBufferMinutes: number;
	leadTimeMinutes: number;
	maxDaysAhead: number;
	weekSchedule: BookingDaySchedule[];
}

export interface BusyPeriod {
	calendarId?: string;
	end: string;
	endAt: number;
	eventId?: string;
	start: string;
	startAt: number;
}

export interface BusyDayWindow {
	busyPeriods: BusyPeriod[];
	date: string;
	label: string;
	timeZone: string;
}

const DEFAULT_BOOKING_START_TIME = "08:00";

const DEFAULT_BOOKING_END_TIME = "22:00";

const BOOKING_LEAD_TIME_MINUTES = 12 * 60;

export const BOOKING_EVENT_BUFFER_MINUTES = 30;

const BOOKING_MAX_DAYS_AHEAD = 60;

export const BOOKING_TIME_OPTIONS = Array.from({ length: 48 }, (_, index) => {
	const hours = String(Math.floor(index / 2)).padStart(2, "0");
	const minutes = index % 2 === 0 ? "00" : "30";

	return `${hours}:${minutes}`;
});

const DEFAULT_BOOKING_WEEK_SCHEDULE: BookingDaySchedule[] = [
	{ startTime: "10:00", endTime: "21:00" }, // Sunday
	{ startTime: DEFAULT_BOOKING_START_TIME, endTime: DEFAULT_BOOKING_END_TIME },
	{ startTime: DEFAULT_BOOKING_START_TIME, endTime: DEFAULT_BOOKING_END_TIME },
	{ startTime: DEFAULT_BOOKING_START_TIME, endTime: DEFAULT_BOOKING_END_TIME },
	{ startTime: DEFAULT_BOOKING_START_TIME, endTime: DEFAULT_BOOKING_END_TIME },
	{ startTime: DEFAULT_BOOKING_START_TIME, endTime: DEFAULT_BOOKING_END_TIME },
	{ startTime: DEFAULT_BOOKING_START_TIME, endTime: "21:00" }
];

export const DEFAULT_BOOKING_AVAILABILITY_SETTINGS: BookingAvailabilitySettings = {
	eventBufferMinutes: BOOKING_EVENT_BUFFER_MINUTES,
	leadTimeMinutes: BOOKING_LEAD_TIME_MINUTES,
	maxDaysAhead: BOOKING_MAX_DAYS_AHEAD,
	weekSchedule: DEFAULT_BOOKING_WEEK_SCHEDULE
};

export function overlapsBufferedBusyPeriod({
	startAt,
	endAt,
	busyPeriod,
	bufferMs
}: {
	startAt: number;
	endAt: number;
	busyPeriod: Pick<BusyPeriod, "startAt" | "endAt">;
	bufferMs: number;
}) {
	return startAt < busyPeriod.endAt + bufferMs && endAt > busyPeriod.startAt - bufferMs;
}

export function formatNoticeWindowLabel(leadTimeMinutes: number) {
	const hours = leadTimeMinutes / 60;

	if (Number.isInteger(hours)) {
		return `${hours} ${hours === 1 ? "hour" : "hours"}`;
	}

	return `${leadTimeMinutes} ${leadTimeMinutes === 1 ? "minute" : "minutes"}`;
}

export function getAvailableTimesForDate({
	busyDay,
	currentTimestamp,
	dateValue,
	duration,
	settings = DEFAULT_BOOKING_AVAILABILITY_SETTINGS
}: {
	busyDay: BusyDayWindow | null;
	currentTimestamp: number;
	dateValue: string;
	duration: string;
	settings?: BookingAvailabilitySettings;
}) {
	const calendarDate = parseCalendarDate(dateValue);

	if (!calendarDate) {
		return [];
	}

	const dayOfWeek = new Date(
		Date.UTC(calendarDate.year, calendarDate.month - 1, calendarDate.day)
	).getUTCDay();

	const daySchedule = settings.weekSchedule.at(dayOfWeek);

	if (!daySchedule) {
		return [];
	}

	const durationMinutes = getDurationMinutesOrDefault(duration);
	const dayStartMinutes = parseTimeToMinutes(daySchedule.startTime) ?? 0;
	const dayEndMinutes = parseTimeToMinutes(daySchedule.endTime) ?? 0;
	const bufferMs = settings.eventBufferMinutes * 60 * 1000;
	const earliestStartTimestamp = currentTimestamp + settings.leadTimeMinutes * 60 * 1000;
	const timeZone = busyDay?.timeZone ?? STUDIO_TIME_ZONE;

	return BOOKING_TIME_OPTIONS.filter((time) => {
		const startMinutes = parseTimeToMinutes(time) ?? 0;

		if (startMinutes < dayStartMinutes || startMinutes + durationMinutes > dayEndMinutes) {
			return false;
		}

		const zonedStart = getUtcDateForZonedDateTime(dateValue, time, timeZone);

		if (!zonedStart) {
			return false;
		}

		const startAt = zonedStart.getTime();

		if (startAt < earliestStartTimestamp) {
			return false;
		}

		if (!busyDay || busyDay.busyPeriods.length === 0) {
			return true;
		}

		const endAt = startAt + durationMinutes * 60 * 1000;

		return !busyDay.busyPeriods.some((busyPeriod) =>
			overlapsBufferedBusyPeriod({ startAt, endAt, busyPeriod, bufferMs })
		);
	});
}

const MS_PER_MINUTE = 60 * 1000;

export function isPackageSessionLocked(
	sessionStartAt: number,
	leadTimeMinutes: number,
	now = Date.now()
) {
	return sessionStartAt - now <= leadTimeMinutes * MS_PER_MINUTE;
}
