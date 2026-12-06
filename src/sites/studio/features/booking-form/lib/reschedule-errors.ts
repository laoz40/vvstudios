import type { FunctionReturnType } from "convex/server";
import { z } from "zod";
import type { api } from "#convex/_generated/api";
import type { UnexpectedError } from "#/lib/result";
import { bookingConvexErrorMessages } from "#studio/features/booking-form/lib/booking-convex-errors";

export type RescheduleLinkInvalidContent = { title: string; description: string };

type RescheduleLinkLookupError = NonNullable<
	FunctionReturnType<typeof api.sessions.reschedule.getRescheduleSessionByToken>[0]
>;

type RescheduleBusyWindowsLoadError =
	| NonNullable<
			FunctionReturnType<
				typeof api.googleCalendar.calendar.getRescheduleBookableRangeBusyWindows
			>[0]
	  >
	| UnexpectedError;

type RescheduleAvailabilityError = Exclude<
	RescheduleBusyWindowsLoadError,
	RescheduleLinkLookupError
>;

export type RescheduleUpdateToastError =
	| NonNullable<FunctionReturnType<typeof api.googleCalendar.calendar.rescheduleSession>[0]>
	| UnexpectedError;

const invalidLinkContent = {
	RESCHEDULE_LINK_NOT_FOUND: {
		title: "This reschedule link could not be found.",
		description: "Please use the reschedule button in your latest booking email."
	},
	RESCHEDULE_LINK_USED: {
		title: "This reschedule link has already been used.",
		description: "Please use the newest reschedule link from your latest booking email."
	},
	RESCHEDULE_LINK_EXPIRED: {
		title: "This reschedule link has expired.",
		description: "Please contact us if you still need to move your session."
	},
	BOOKING_NOT_FOUND: {
		title: "We could not find this booking.",
		description: "Please contact us and we’ll help you reschedule your session."
	},
	BOOKING_NOT_RESCHEDULABLE: {
		title: "This booking can’t be rescheduled online.",
		description: "Please contact us and we’ll help you with your booking."
	}
} satisfies Record<RescheduleLinkLookupError["reason"], RescheduleLinkInvalidContent>;

const availabilityErrorMessages = {
	BOOKING_INVALID_DATE: bookingConvexErrorMessages.BOOKING_INVALID_DATE,
	BOOKING_INVALID_DURATION: bookingConvexErrorMessages.BOOKING_INVALID_DURATION,
	BOOKING_INVALID_TIME: bookingConvexErrorMessages.BOOKING_INVALID_TIME,
	BOOKING_OUTSIDE_OPENING_HOURS: bookingConvexErrorMessages.BOOKING_OUTSIDE_OPENING_HOURS,
	BOOKING_TIME_UNAVAILABLE: bookingConvexErrorMessages.BOOKING_TIME_UNAVAILABLE,
	BOOKING_TOO_FAR_AHEAD: bookingConvexErrorMessages.BOOKING_TOO_FAR_AHEAD,
	BOOKING_TOO_SOON: bookingConvexErrorMessages.BOOKING_TOO_SOON,
	GOOGLE_CALENDAR_AUTH_FAILED: bookingConvexErrorMessages.GOOGLE_CALENDAR_AUTH_FAILED,
	GOOGLE_CALENDAR_AVAILABILITY_FAILED:
		bookingConvexErrorMessages.GOOGLE_CALENDAR_AVAILABILITY_FAILED,
	GOOGLE_CALENDAR_RATE_LIMITED: bookingConvexErrorMessages.GOOGLE_CALENDAR_RATE_LIMITED,
	INVALID_ZONED_TIME: bookingConvexErrorMessages.INVALID_ZONED_TIME,
	UNEXPECTED_ERROR: bookingConvexErrorMessages.UNEXPECTED_ERROR
} satisfies Record<RescheduleAvailabilityError["reason"], string>;

const rescheduleBusyWindowsLoadErrorSchema = z.object({
	reason: z.enum([...Object.keys(invalidLinkContent), ...Object.keys(availabilityErrorMessages)])
});

export function isRescheduleBusyWindowsLoadError(
	error: unknown
): error is RescheduleBusyWindowsLoadError {
	return rescheduleBusyWindowsLoadErrorSchema.safeParse(error).success;
}

function isLinkLookupReason(
	reason: RescheduleBusyWindowsLoadError["reason"]
): reason is RescheduleLinkLookupError["reason"] {
	return Object.hasOwn(invalidLinkContent, reason);
}

export function resolveRescheduleBusyWindowsLoadError(
	error: RescheduleBusyWindowsLoadError
):
	| { kind: "availabilityError"; message: string }
	| { kind: "invalidLink"; content: RescheduleLinkInvalidContent } {
	const { reason } = error;

	return isLinkLookupReason(reason)
		? { kind: "invalidLink", content: invalidLinkContent[reason] }
		: { kind: "availabilityError", message: availabilityErrorMessages[reason] };
}

const saveFailed =
	"We couldn't save your new session time. Please try again. Contact VV Studios if it still fails.";

const rescheduleUpdateToastMessages = {
	...availabilityErrorMessages,
	RESCHEDULE_LINK_NOT_FOUND: invalidLinkContent.RESCHEDULE_LINK_NOT_FOUND.title,
	RESCHEDULE_LINK_USED: invalidLinkContent.RESCHEDULE_LINK_USED.title,
	RESCHEDULE_LINK_EXPIRED: invalidLinkContent.RESCHEDULE_LINK_EXPIRED.title,
	BOOKING_NOT_FOUND: invalidLinkContent.BOOKING_NOT_FOUND.title,
	BOOKING_NOT_RESCHEDULABLE: invalidLinkContent.BOOKING_NOT_RESCHEDULABLE.title,
	BOOKING_INVALID_INPUT:
		"This booking can’t be updated from this link. Please contact us for help.",
	BOOKING_RATE_LIMITED: "Too many reschedule attempts. Please wait a moment and try again.",
	GOOGLE_CALENDAR_RATE_LIMITED:
		"Please wait a moment before trying to save your new session time again.",
	GOOGLE_CALENDAR_AUTH_FAILED: saveFailed,
	GOOGLE_CALENDAR_AVAILABILITY_FAILED: saveFailed,
	GOOGLE_CALENDAR_CREATE_FAILED: bookingConvexErrorMessages.GOOGLE_CALENDAR_CREATE_FAILED,
	GOOGLE_CALENDAR_UPDATE_FAILED: bookingConvexErrorMessages.GOOGLE_CALENDAR_UPDATE_FAILED,
	UNEXPECTED_ERROR: saveFailed
} satisfies Record<RescheduleUpdateToastError["reason"], string>;

export function getRescheduleUpdateToastMessage(error: RescheduleUpdateToastError): string {
	return rescheduleUpdateToastMessages[error.reason];
}
