import { addDays, parseDateValue, startOfToday } from "#/domain/time/studio-time";
import { exhaustiveCheck } from "#/lib/result";
import type { RescheduleLinkInvalidContent } from "#studio/features/booking-form/lib/reschedule-errors";
import {
	getBookableAvailableTimes,
	getSelectedBusyDay,
	isBookingDateDisabled,
	isBookingDateUnavailable,
	type BusyWindowsByMonth
} from "#studio/features/booking-form/lib/monthly-availability";
import { formatMonthKey } from "#studio/lib/bookingdatetime";
import type { BookingAvailabilitySettings, BusyPeriod } from "#/domain/booking/availability";

export type AvailabilityState =
	| { kind: "loading" }
	| { kind: "ready"; windows: BusyWindowsByMonth }
	| {
			kind: "error";
			error: { reason: "rateLimited" | "unavailable"; message: string };
			cachedWindows: BusyWindowsByMonth;
	  }
	| { kind: "invalidLink"; content: RescheduleLinkInvalidContent };

export interface CalendarSelection {
	date: string;
	time: string;
	duration: string;
}

type SelectionValidity =
	| { kind: "empty" }
	| { kind: "pending" }
	| { kind: "valid" }
	| { kind: "invalid"; reason: "date" | "unavailable" };

export function getBookableDateRange({
	currentTimestamp,
	settings
}: {
	currentTimestamp: number;
	settings: BookingAvailabilitySettings;
}) {
	const today = startOfToday(currentTimestamp);
	const lastBookableDate = addDays(today, settings.maxDaysAhead);

	return { currentTimestamp, lastBookableDate, settings, today };
}

function getAvailabilityWindows(availability: AvailabilityState): BusyWindowsByMonth {
	switch (availability.kind) {
		case "ready":
			return availability.windows;
		case "error":
			return availability.cachedWindows;
		case "loading":
		case "invalidLink":
			return {};
		default:
			return exhaustiveCheck(availability);
	}
}

function getSelectionValidity({
	availableTimes,
	isDateValid,
	selectedTime
}: {
	availableTimes: string[] | undefined;
	isDateValid: boolean;
	selectedTime: string;
}): SelectionValidity {
	if (!selectedTime) {
		return { kind: "empty" };
	}

	if (!isDateValid) {
		return { kind: "invalid", reason: "date" };
	}

	// A fetch in progress or a failed fetch without cached data cannot disprove a selection.
	if (availableTimes === undefined) {
		return { kind: "pending" };
	}

	return availableTimes.includes(selectedTime)
		? { kind: "valid" }
		: { kind: "invalid", reason: "unavailable" };
}

interface AvailabilityPickerInput {
	availability: AvailabilityState;
	calendar: { month: Temporal.PlainDate; dateRange: ReturnType<typeof getBookableDateRange> };
	selection: CalendarSelection;
}

function getSelectedSlot({ availability, calendar, selection }: AvailabilityPickerInput) {
	const { currentTimestamp, lastBookableDate, settings, today } = calendar.dateRange;
	const monthlyBusyWindowsByMonth = getAvailabilityWindows(availability);
	const selectedDate = parseDateValue(selection.date);
	const selectedMonth = selection.date.slice(0, 7);

	const isViewingSelectedMonth =
		!selection.date || selectedMonth === formatMonthKey(calendar.month);

	const isSelectedDateInPast = selectedDate
		? Temporal.PlainDate.compare(selectedDate, today) < 0
		: false;

	const isDateValid = Boolean(
		selection.duration &&
		selectedDate &&
		!isSelectedDateInPast &&
		Temporal.PlainDate.compare(selectedDate, lastBookableDate) <= 0
	);

	const selectedBusyDay = getSelectedBusyDay({
		date: selection.date,
		monthlyBusyWindowsByMonth,
		selectedMonth
	});

	const hasSelectedMonthAvailability = monthlyBusyWindowsByMonth[selectedMonth] !== undefined;

	// Browsing another month must not change whether the selected slot is valid.
	const selectedDateTimes = getBookableAvailableTimes({
		currentTimestamp,
		duration: selection.duration,
		lastBookableDate,
		monthlyBusyWindowsByMonth,
		selectedBusyDay,
		selectedDate,
		selectedDateValue: selection.date,
		selectedMonth,
		settings,
		today
	});

	const validity = getSelectionValidity({
		availableTimes: hasSelectedMonthAvailability ? selectedDateTimes : undefined,
		isDateValid,
		selectedTime: selection.time
	});

	return {
		availableTimes: isViewingSelectedMonth ? selectedDateTimes : [],
		isSelectedDateInPast,
		isViewingSelectedMonth,
		selectedBusyPeriods: selectedBusyDay?.busyPeriods ?? [],
		selectedDate,
		validity
	};
}

export interface AvailabilityPickerView {
	availabilityError: string;
	availableTimes: string[];
	disabledDates: (date: Temporal.PlainDate) => boolean;
	isLoadingMonthAvailability: boolean;
	isSelectedDateInPast: boolean;
	isViewingSelectedMonth: boolean;
	selectedBusyPeriods: BusyPeriod[];
	selectedDate: Temporal.PlainDate | undefined;
	unavailableDates: (date: Temporal.PlainDate) => boolean;
}

interface AvailabilityPickerResult extends AvailabilityPickerView {
	validity: SelectionValidity;
}

export function getAvailabilityPicker(input: AvailabilityPickerInput): AvailabilityPickerResult {
	const { availability, calendar, selection } = input;
	const slot = getSelectedSlot(input);
	const { currentTimestamp, lastBookableDate, settings, today } = calendar.dateRange;
	const monthlyBusyWindowsByMonth = getAvailabilityWindows(availability);
	const error = availability.kind === "error" ? availability.error : null;

	return {
		...slot,
		availabilityError: error?.message ?? "",
		disabledDates: (date: Temporal.PlainDate) =>
			isBookingDateDisabled({
				date,
				isAvailabilityRateLimited: error?.reason === "rateLimited",
				lastBookableDate,
				monthlyBusyWindowsByMonth,
				today
			}),
		isLoadingMonthAvailability: availability.kind === "loading",
		unavailableDates: (date: Temporal.PlainDate) =>
			isBookingDateUnavailable({
				currentTimestamp,
				date,
				duration: selection.duration,
				lastBookableDate,
				monthlyBusyWindowsByMonth,
				settings,
				today
			})
	};
}
