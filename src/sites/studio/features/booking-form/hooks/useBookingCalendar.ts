import { useEffect, useReducer } from "react";
import { useBookingCalendarData } from "#studio/features/booking-form/hooks/useBookingCalendarData";
import {
	createAvailabilityCalendar,
	getAvailabilityPicker,
	reduceAvailabilityCalendar,
	type CalendarSelection
} from "#studio/features/booking-form/lib/availability-picker-machine";
import type { BookingCalendarSource } from "#studio/features/booking-form/lib/booking-calendar-source";

export type AvailabilityPickerState = Omit<ReturnType<typeof getAvailabilityPicker>, "validity"> & {
	calendarMonth: Date;
	setCalendarMonth: (date: Date) => void;
};

export function useBookingCalendar({
	source,
	selection
}: {
	source: BookingCalendarSource;
	selection: CalendarSelection & { onTimeInvalidated: () => void };
}) {
	const [state, dispatch] = useReducer(reduceAvailabilityCalendar, undefined, () =>
		createAvailabilityCalendar(Date.now())
	);

	const data = useBookingCalendarData({ source, currentTimestamp: state.currentTimestamp });

	useEffect(() => {
		const interval = window.setInterval(() => {
			dispatch({ type: "clockAdvanced", timestamp: Date.now() });
		}, 60_000);

		return () => window.clearInterval(interval);
	}, []);

	const availability = data.availability;

	const picker = getAvailabilityPicker({
		availability,
		calendar: { month: state.month, dateRange: data.dateRange },
		selection
	});

	const { onTimeInvalidated } = selection;

	const invalidSelection =
		picker.validity.kind === "invalid" ? `${selection.date}:${selection.time}` : null;

	// The form owns the selection. Availability and clock changes can invalidate it.
	useEffect(() => {
		if (invalidSelection !== null) {
			onTimeInvalidated();
		}
	}, [invalidSelection, onTimeInvalidated]);

	return {
		...picker,
		calendarMonth: state.month,
		invalidLinkMessage: availability.kind === "invalidLink" ? availability.content : null,
		setCalendarMonth: (month: Date) => dispatch({ type: "monthChanged", month })
	};
}
