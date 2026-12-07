export const bookingConvexErrorMessages = {
	BOOKING_INVALID_DATE: "Choose a valid booking date.",
	BOOKING_INVALID_DURATION: "Choose a valid booking duration.",
	BOOKING_INVALID_INPUT: "Some booking details were invalid. Please review the form and try again.",
	BOOKING_INVALID_TIME: "Choose a valid booking time.",
	BOOKING_OUTSIDE_OPENING_HOURS:
		"That time is outside our opening hours. Please choose another time.",
	BOOKING_TIME_UNAVAILABLE: "That time was just taken. Please choose another available time.",
	BOOKING_TOO_FAR_AHEAD: "That date is too far ahead. Please choose a closer date.",
	BOOKING_TOO_SOON: "That time is too soon. Please choose a later slot.",
	INVALID_ZONED_TIME: "Choose a valid booking time.",
	GOOGLE_CALENDAR_AUTH_FAILED:
		"We couldn't load booking times right now. Please refresh or contact us if this keeps happening.",
	GOOGLE_CALENDAR_AVAILABILITY_FAILED:
		"We couldn't load booking times right now. Please refresh or try again soon.",
	GOOGLE_CALENDAR_RATE_LIMITED:
		"Booking times are being checked too often. Please wait a minute, then try again.",
	GOOGLE_CALENDAR_CREATE_FAILED: "We couldn't create the calendar event. Please try again.",
	GOOGLE_CALENDAR_UPDATE_FAILED: "We couldn't update the calendar event. Please try again.",
	GOOGLE_CALENDAR_DELETE_FAILED: "We couldn't remove the calendar event. Please try again.",
	GOOGLE_CALENDAR_SYNC_FAILED: "We couldn't update the calendar. Please try again.",
	UNEXPECTED_ERROR: "Something went wrong. Please try again."
} as const;
