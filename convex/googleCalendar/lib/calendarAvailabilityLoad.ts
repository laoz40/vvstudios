import { addDays, formatDateValue, startOfToday } from "#/domain/time/studio-time";
import {
	getAvailableTimeOptions,
	groupBusyDaysByMonth,
	groupBusyWindowsByDay
} from "#convex/sessions/lib/calendarTime";
import { type BookingAvailabilitySettings } from "#/domain/booking/availability";
import {
	getBusyWindows,
	getBusyWindowsInRange
} from "#convex/googleCalendar/lib/googleCalendarAvailability";

export interface IgnoredBusyEvent {
	calendarId?: string;
	eventId?: string;
}

export function bookableRangeBusyWindowsForTimeZone(
	timeZone: string,
	busyWindows: Awaited<ReturnType<typeof getBusyWindowsInRange>>
) {
	return groupBusyWindowsByDay(busyWindows, timeZone).map((busyDays) => ({
		busyWindowsByMonth: groupBusyDaysByMonth(busyDays),
		timeZone
	}));
}

export function bookableRangeDateArgs(settings: BookingAvailabilitySettings) {
	const today = startOfToday();

	return {
		startDate: formatDateValue(today),
		endDate: formatDateValue(addDays(today, settings.maxDaysAhead))
	};
}

export function dayAvailableBookingTimes(
	args: { date: string; duration: string; settings: BookingAvailabilitySettings; timeZone: string },
	busyWindows: Awaited<ReturnType<typeof getBusyWindows>>
) {
	return {
		timeZone: args.timeZone,
		times: getAvailableTimeOptions({
			busyWindows,
			date: args.date,
			duration: args.duration,
			eventBufferMinutes: args.settings.eventBufferMinutes,
			timeZone: args.timeZone
		})
	};
}
