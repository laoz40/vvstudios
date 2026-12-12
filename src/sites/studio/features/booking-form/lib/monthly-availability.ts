import {
	type BusyDayWindow,
	getAvailableTimesForDate,
	type BookingAvailabilitySettings
} from "#/domain/booking/availability";
import { formatDateValue } from "#/domain/time/studio-time";
import { formatMonthKey } from "#studio/lib/bookingdatetime";

export type BusyWindowsByMonth = Partial<Record<string, BusyDayWindow[]>>;

export interface BookableRangeBusyWindowsResult {
	busyWindowsByMonth: Record<string, BusyDayWindow[]>;
}

export function getBookableMonthKeys(startDate: Temporal.PlainDate, endDate: Temporal.PlainDate) {
	const monthKeys: string[] = [];
	const firstMonth = startDate.toPlainYearMonth();
	const endMonth = endDate.toPlainYearMonth();

	for (
		let month = firstMonth;
		Temporal.PlainYearMonth.compare(month, endMonth) <= 0;
		month = month.add({ months: 1 })
	) {
		monthKeys.push(month.toString());
	}

	return monthKeys;
}

export function mergeBookableRangeBusyWindows({
	bookableMonthKeys,
	result
}: {
	bookableMonthKeys: string[];
	result: BookableRangeBusyWindowsResult;
}) {
	const merged: Record<string, BusyDayWindow[]> = {};

	for (const month of bookableMonthKeys) {
		merged[month] = result.busyWindowsByMonth[month] ?? [];
	}

	return merged;
}

export function getSelectedBusyDay({
	date,
	monthlyBusyWindowsByMonth,
	selectedMonth
}: {
	date: string;
	monthlyBusyWindowsByMonth: BusyWindowsByMonth;
	selectedMonth: string;
}) {
	return monthlyBusyWindowsByMonth[selectedMonth]?.find((day) => day.date === date) ?? null;
}

export function excludeBusyEvent(monthlyBusyWindowsByMonth: BusyWindowsByMonth, eventId?: string) {
	if (!eventId) {
		return monthlyBusyWindowsByMonth;
	}

	const filteredMonths: Array<[string, BusyDayWindow[]]> = [];

	for (const [month, days] of Object.entries(monthlyBusyWindowsByMonth)) {
		if (!days) {
			continue;
		}

		filteredMonths.push([
			month,
			days.map((day) => ({
				...day,
				busyPeriods: day.busyPeriods.filter((period) => period.eventId !== eventId)
			}))
		]);
	}

	return Object.fromEntries(filteredMonths);
}

export function getBookableAvailableTimes({
	currentTimestamp,
	duration,
	lastBookableDate,
	monthlyBusyWindowsByMonth,
	selectedBusyDay,
	selectedDate,
	selectedDateValue,
	selectedMonth,
	settings,
	today
}: {
	currentTimestamp: number;
	duration: string;
	lastBookableDate: Temporal.PlainDate;
	monthlyBusyWindowsByMonth: BusyWindowsByMonth;
	selectedBusyDay: BusyDayWindow | null;
	selectedDate: Temporal.PlainDate | undefined;
	selectedDateValue: string;
	selectedMonth: string;
	settings: BookingAvailabilitySettings;
	today: Temporal.PlainDate;
}) {
	if (
		!selectedDateValue ||
		!duration ||
		!selectedDate ||
		Temporal.PlainDate.compare(selectedDate, today) < 0 ||
		Temporal.PlainDate.compare(selectedDate, lastBookableDate) > 0
	) {
		return [];
	}

	if (!monthlyBusyWindowsByMonth[selectedMonth]) {
		return [];
	}

	return getAvailableTimesForDate({
		busyDay: selectedBusyDay,
		currentTimestamp,
		dateValue: selectedDateValue,
		duration,
		settings
	});
}

export function isBookingDateDisabled({
	date,
	isAvailabilityRateLimited,
	lastBookableDate,
	monthlyBusyWindowsByMonth,
	today
}: {
	date: Temporal.PlainDate;
	isAvailabilityRateLimited: boolean;
	lastBookableDate: Temporal.PlainDate;
	monthlyBusyWindowsByMonth: BusyWindowsByMonth;
	today: Temporal.PlainDate;
}) {
	if (
		Temporal.PlainDate.compare(date, today) < 0 ||
		Temporal.PlainDate.compare(date, lastBookableDate) > 0
	) {
		return true;
	}

	return !monthlyBusyWindowsByMonth[formatMonthKey(date)] && isAvailabilityRateLimited;
}

export function isBookingDateUnavailable({
	currentTimestamp,
	date,
	duration,
	lastBookableDate,
	monthlyBusyWindowsByMonth,
	settings,
	today
}: {
	currentTimestamp: number;
	date: Temporal.PlainDate;
	duration: string;
	lastBookableDate: Temporal.PlainDate;
	monthlyBusyWindowsByMonth: BusyWindowsByMonth;
	settings: BookingAvailabilitySettings;
	today: Temporal.PlainDate;
}) {
	if (
		Temporal.PlainDate.compare(date, today) < 0 ||
		Temporal.PlainDate.compare(date, lastBookableDate) > 0
	) {
		return false;
	}

	const busyDays = monthlyBusyWindowsByMonth[formatMonthKey(date)];

	if (!busyDays) {
		return false;
	}

	const dateValue = formatDateValue(date);
	const busyDay = busyDays.find((day) => day.date === dateValue);

	return (
		getAvailableTimesForDate({
			busyDay: busyDay ?? null,
			currentTimestamp,
			dateValue,
			duration,
			settings
		}).length === 0
	);
}
