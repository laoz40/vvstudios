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

export function getBookableMonthKeys(startDate: Date, endDate: Date) {
	const monthKeys: string[] = [];
	const firstMonth = new Date(startDate.getFullYear(), startDate.getMonth(), 1);
	const endMonth = new Date(endDate.getFullYear(), endDate.getMonth(), 1);

	for (
		let month = firstMonth;
		month <= endMonth;
		month = new Date(month.getFullYear(), month.getMonth() + 1, 1)
	) {
		monthKeys.push(formatMonthKey(month));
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
	lastBookableDate: Date;
	monthlyBusyWindowsByMonth: BusyWindowsByMonth;
	selectedBusyDay: BusyDayWindow | null;
	selectedDate: Date | undefined;
	selectedDateValue: string;
	selectedMonth: string;
	settings: BookingAvailabilitySettings;
	today: Date;
}) {
	if (
		!selectedDateValue ||
		!duration ||
		!selectedDate ||
		selectedDate < today ||
		selectedDate > lastBookableDate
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
	date: Date;
	isAvailabilityRateLimited: boolean;
	lastBookableDate: Date;
	monthlyBusyWindowsByMonth: BusyWindowsByMonth;
	today: Date;
}) {
	if (date < today || date > lastBookableDate) {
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
	date: Date;
	duration: string;
	lastBookableDate: Date;
	monthlyBusyWindowsByMonth: BusyWindowsByMonth;
	settings: BookingAvailabilitySettings;
	today: Date;
}) {
	if (date < today || date > lastBookableDate) {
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
