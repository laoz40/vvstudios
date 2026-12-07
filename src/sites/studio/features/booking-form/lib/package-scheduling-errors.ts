import type { FunctionReturnType } from "convex/server";
import { exhaustiveCheck } from "#/lib/result";
import { api } from "#convex/_generated/api";
import type { UnexpectedError } from "#/lib/result";
import { bookingConvexErrorMessages } from "#studio/features/booking-form/lib/booking-convex-errors";
import type {
	SavePackageBookingError,
	UnschedulePackageSessionError
} from "#studio/features/booking-form/lib/package-scheduling-types";

type PackageLookupError = NonNullable<
	FunctionReturnType<typeof api.packages.scheduling.getPackageByToken>[0]
>;

type PackageBusyWindowsError =
	| NonNullable<FunctionReturnType<typeof api.packages.schedulingCalendar.getPackageBusyWindows>[0]>
	| UnexpectedError;

type SaveDefaultSpaceError =
	| NonNullable<FunctionReturnType<typeof api.packages.scheduling.setDefaultSpace>[0]>
	| UnexpectedError;

export function getPackageLinkInvalidMessage(error: PackageLookupError) {
	const reason = error.reason;

	switch (reason) {
		case "PACKAGE_LINK_INVALID":
			return {
				title: "This package link is no longer valid.",
				description: "Please use the scheduling link from your latest VV Studios email."
			};
		case "PACKAGE_LINK_EXPIRED":
			return {
				title: "This package link has expired.",
				description: "This package scheduling window has ended."
			};
		case "PACKAGE_LINK_INACTIVE":
			return {
				title: "This package link is inactive.",
				description: "Please contact VV Studios if you need help with your package."
			};
		case "PACKAGE_NOT_PAID":
			return {
				title: "This package is not ready for scheduling.",
				description: "Packages can be scheduled after payment is confirmed."
			};
		default:
			return exhaustiveCheck(reason);
	}
}

export function getPackageAvailabilityErrorMessage(error: PackageBusyWindowsError) {
	const reason = error.reason;

	switch (reason) {
		case "PACKAGE_LINK_INVALID":
		case "PACKAGE_LINK_EXPIRED":
		case "PACKAGE_LINK_INACTIVE":
		case "PACKAGE_NOT_PAID":
			return getPackageLinkInvalidMessage(error).description;
		case "BOOKING_INVALID_DATE":
			return bookingConvexErrorMessages.BOOKING_INVALID_DATE;
		case "BOOKING_INVALID_TIME":
		case "INVALID_ZONED_TIME":
			return bookingConvexErrorMessages[reason];
		case "GOOGLE_CALENDAR_AUTH_FAILED":
		case "GOOGLE_CALENDAR_AVAILABILITY_FAILED":
		case "UNEXPECTED_ERROR":
			return "We couldn't load available session times. Refresh the page and try again. Contact VV Studios if it still fails.";
		case "GOOGLE_CALENDAR_RATE_LIMITED":
			return bookingConvexErrorMessages.GOOGLE_CALENDAR_RATE_LIMITED;
		default:
			return exhaustiveCheck(reason);
	}
}

export function getSaveDefaultSpaceToastMessage(error: SaveDefaultSpaceError) {
	const reason = error.reason;

	switch (reason) {
		case "PACKAGE_LINK_INVALID":
		case "PACKAGE_LINK_EXPIRED":
		case "PACKAGE_LINK_INACTIVE":
		case "PACKAGE_NOT_PAID":
			return getPackageLinkInvalidMessage(error).description;
		case "UNEXPECTED_ERROR":
			return "Could not save your default recording space. Please try again.";
		default:
			return exhaustiveCheck(reason);
	}
}

const saveFailed =
	"We couldn't save this session. Please try again. Contact VV Studios if it still fails.";

const savePackageBookingMessages = {
	PACKAGE_LINK_INVALID: "Please use the scheduling link from your latest VV Studios email.",
	PACKAGE_LINK_EXPIRED: "This package scheduling window has ended.",
	PACKAGE_LINK_INACTIVE: "Please contact VV Studios if you need help with your package.",
	PACKAGE_NOT_PAID: "Packages can be scheduled after payment is confirmed.",
	PACKAGE_CAPACITY_EXCEEDED: "All sessions in this package are already scheduled.",
	PACKAGE_BOOKING_NOT_FOUND: "This package session could not be found.",
	BOOKING_NOT_FOUND: "This package session could not be found.",
	BOOKING_INVALID_DATE: bookingConvexErrorMessages.BOOKING_INVALID_DATE,
	BOOKING_INVALID_DURATION: "This package has an invalid session duration.",
	BOOKING_INVALID_TIME: bookingConvexErrorMessages.BOOKING_INVALID_TIME,
	BOOKING_OUTSIDE_OPENING_HOURS: bookingConvexErrorMessages.BOOKING_OUTSIDE_OPENING_HOURS,
	BOOKING_TOO_FAR_AHEAD: "Please choose a date before your package expiry date.",
	BOOKING_TOO_SOON: bookingConvexErrorMessages.BOOKING_TOO_SOON,
	BOOKING_TIME_UNAVAILABLE: bookingConvexErrorMessages.BOOKING_TIME_UNAVAILABLE,
	INVALID_ZONED_TIME: bookingConvexErrorMessages.INVALID_ZONED_TIME,
	BOOKING_RATE_LIMITED: "Too many session updates. Please wait a minute and try again.",
	GOOGLE_CALENDAR_RATE_LIMITED: "Please wait a minute before trying to save this session again.",
	GOOGLE_CALENDAR_AUTH_FAILED: saveFailed,
	GOOGLE_CALENDAR_SYNC_FAILED: bookingConvexErrorMessages.GOOGLE_CALENDAR_SYNC_FAILED,
	GOOGLE_CALENDAR_AVAILABILITY_FAILED: saveFailed,
	GOOGLE_CALENDAR_CREATE_FAILED: bookingConvexErrorMessages.GOOGLE_CALENDAR_CREATE_FAILED,
	GOOGLE_CALENDAR_UPDATE_FAILED: bookingConvexErrorMessages.GOOGLE_CALENDAR_UPDATE_FAILED,
	GOOGLE_CALENDAR_DELETE_FAILED: bookingConvexErrorMessages.GOOGLE_CALENDAR_DELETE_FAILED,
	UNEXPECTED_ERROR: saveFailed
} satisfies Record<Exclude<SavePackageBookingError["reason"], "PACKAGE_BOOKING_LOCKED">, string>;

export function getSavePackageBookingToastMessage(
	error: SavePackageBookingError,
	noticeWindowLabel: string
) {
	const reason = error.reason;

	if (reason === "PACKAGE_BOOKING_LOCKED") {
		return `This session can only be changed more than ${noticeWindowLabel} before it starts.`;
	}

	return savePackageBookingMessages[reason];
}

export function getUnschedulePackageBookingToastMessage(
	error: UnschedulePackageSessionError,
	noticeWindowLabel: string
) {
	const reason = error.reason;

	switch (reason) {
		case "PACKAGE_LINK_INVALID":
		case "PACKAGE_LINK_EXPIRED":
		case "PACKAGE_LINK_INACTIVE":
		case "PACKAGE_NOT_PAID":
			return getPackageLinkInvalidMessage(error).description;
		case "PACKAGE_BOOKING_NOT_FOUND":
			return "This package session could not be found.";
		case "PACKAGE_BOOKING_LOCKED":
			return `This session can only be unscheduled more than ${noticeWindowLabel} before it starts.`;
		case "GOOGLE_CALENDAR_AUTH_FAILED":
		case "GOOGLE_CALENDAR_SYNC_FAILED":
		case "GOOGLE_CALENDAR_DELETE_FAILED":
		case "GOOGLE_CALENDAR_AVAILABILITY_FAILED":
		case "GOOGLE_CALENDAR_CREATE_FAILED":
		case "GOOGLE_CALENDAR_UPDATE_FAILED":
		case "UNEXPECTED_ERROR":
			return "We couldn't unschedule this session. Please try again. Contact VV Studios if it still fails.";
		case "GOOGLE_CALENDAR_RATE_LIMITED":
			return "Please wait a minute before trying to unschedule this session again.";
		default:
			return exhaustiveCheck(reason);
	}
}
