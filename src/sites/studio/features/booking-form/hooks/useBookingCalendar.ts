import { useState } from "react";
import { useMinuteClock } from "#/lib/use-minute-clock";
import { startOfMonth } from "#studio/lib/bookingdatetime";
import { useBookingCalendarData } from "#studio/features/booking-form/hooks/useBookingCalendarData";
import {
	getAvailabilityPicker,
	type AvailabilityPickerView,
	type CalendarSelection
} from "#studio/features/booking-form/lib/availability-picker-machine";
import type { BookingCalendarSource } from "#studio/features/booking-form/lib/booking-calendar-source";

export interface AvailabilityPickerState extends AvailabilityPickerView {
	calendarMonth: Temporal.PlainDate;
	setCalendarMonth: (date: Temporal.PlainDate) => void;
}

export function useBookingCalendar({
	source,
	selection
}: {
	source: BookingCalendarSource;
	selection: CalendarSelection;
}) {
	const currentTimestamp = useMinuteClock();

	const [calendarMonth, setCalendarMonth] = useState(() =>
		startOfMonth(Temporal.Now.plainDateISO())
	);

	const data = useBookingCalendarData({ source, currentTimestamp });

	const picker = getAvailabilityPicker({
		availability: data.availability,
		calendar: { month: calendarMonth, dateRange: data.dateRange },
		selection
	});

	const invalidSelection =
		picker.validity.kind === "invalid" ? `${selection.date}:${selection.time}` : null;

	return {
		...picker,
		calendarMonth,
		invalidLinkMessage: data.availability.kind === "invalidLink" ? data.availability.content : null,
		invalidSelection,
		setCalendarMonth
	};
}
