import { useReducer } from "react";
import { useBookingCalendar } from "#studio/features/booking-form/hooks/useBookingCalendar";
import { getBookingTimeSelectionMessage } from "#studio/features/booking-form/lib/booking-form-model";
import {
	initialRescheduleSelectionState,
	reduceRescheduleSelection
} from "#studio/features/booking-form/lib/reschedule-selection-machine";

interface UseRescheduleAvailabilityOptions {
	duration: string;
	token: string;
}

export function useRescheduleAvailability({ duration, token }: UseRescheduleAvailabilityOptions) {
	const [selection, dispatch] = useReducer(
		reduceRescheduleSelection,
		initialRescheduleSelectionState
	);

	const { selectedDateValue, selectedTime } = selection;

	const availability = useBookingCalendar({
		source: { kind: "reschedule", token },
		selection: { date: selectedDateValue, time: selectedTime, duration }
	});

	const effectiveSelectedTime = availability.validity.kind === "invalid" ? "" : selectedTime;

	const timeSelectionMessage = getBookingTimeSelectionMessage({
		hasDate: Boolean(selectedDateValue),
		hasDuration: true,
		isViewingSelectedMonth: availability.isViewingSelectedMonth
	});

	function handleDateChange(dateValue: string) {
		dispatch({ type: "dateChanged", dateValue });
	}

	function handleTimeChange(time: string) {
		dispatch({ type: "timeChanged", time });
	}

	return {
		availability,
		hasCompleteSelection: availability.validity.kind === "valid",
		invalidLinkMessage: availability.invalidLinkMessage,
		selectedDateValue,
		selectedTime: effectiveSelectedTime,
		handleDateChange,
		handleTimeChange,
		timeSelectionMessage
	};
}
