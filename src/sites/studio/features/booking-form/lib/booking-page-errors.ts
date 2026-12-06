import type { FunctionReturnType } from "convex/server";
import { api } from "#convex/_generated/api";
import type { UnexpectedError } from "#/lib/result";
import { bookingConvexErrorMessages } from "#studio/features/booking-form/lib/booking-convex-errors";

const bookingPageErrorMessages = {
	BOOKING_EMAIL_DOMAIN_INVALID:
		"This email domain doesn't appear able to receive email. Please check for typos.",
	BOOKING_RATE_LIMITED: "Too many booking attempts. Please try again in one minute.",
	CLOSE_CHECKOUT_FAILED:
		"We couldn't close checkout. Refresh the page and try again. Contact VV Studios if it still fails.",
	LOAD_AVAILABILITY_FAILED:
		"We couldn't load booking times. Refresh the page and try again. Contact VV Studios if it still fails.",
	START_CHECKOUT_FAILED:
		"We couldn't start checkout. Refresh the page and try again. Contact VV Studios if it still fails.",
	STRIPE_CHECKOUT_CLOSE_FAILED:
		"We couldn't close checkout. Refresh the page and try again. Contact VV Studios if it still fails.",
	STRIPE_CHECKOUT_CREATE_FAILED:
		"We couldn't start checkout. Refresh the page and try again. Contact VV Studios if it still fails.",
	STRIPE_SESSION_MISMATCH:
		"We couldn’t close this checkout session safely. Please refresh the page and try again."
} as const;

type StartCheckoutToastError =
	| NonNullable<FunctionReturnType<typeof api.stripe.checkout.createEmbeddedCheckoutSession>[0]>
	| UnexpectedError;

type CloseCheckoutToastError =
	| NonNullable<FunctionReturnType<typeof api.stripe.checkout.closeEmbeddedCheckoutSession>[0]>
	| NonNullable<
			FunctionReturnType<typeof api.packages.payment.closeEmbeddedPackageCheckoutSession>[0]
	  >
	| UnexpectedError;

type AvailabilityToastError =
	| NonNullable<
			FunctionReturnType<typeof api.googleCalendar.calendar.getBookableRangeBusyWindows>[0]
	  >
	| UnexpectedError;

type CreatePackageToastError =
	| NonNullable<FunctionReturnType<typeof api.packages.payment.createPackageCheckoutSession>[0]>
	| UnexpectedError;

export const startCheckoutToastMessages = {
	BOOKING_EMAIL_DOMAIN_INVALID: bookingPageErrorMessages.BOOKING_EMAIL_DOMAIN_INVALID,
	BOOKING_INVALID_DATE: bookingConvexErrorMessages.BOOKING_INVALID_DATE,
	BOOKING_INVALID_DURATION: bookingConvexErrorMessages.BOOKING_INVALID_DURATION,
	BOOKING_INVALID_INPUT: bookingConvexErrorMessages.BOOKING_INVALID_INPUT,
	BOOKING_INVALID_TIME: bookingConvexErrorMessages.BOOKING_INVALID_TIME,
	BOOKING_OUTSIDE_OPENING_HOURS: bookingConvexErrorMessages.BOOKING_OUTSIDE_OPENING_HOURS,
	BOOKING_RATE_LIMITED: bookingPageErrorMessages.BOOKING_RATE_LIMITED,
	BOOKING_TIME_UNAVAILABLE: bookingConvexErrorMessages.BOOKING_TIME_UNAVAILABLE,
	BOOKING_TOO_FAR_AHEAD: bookingConvexErrorMessages.BOOKING_TOO_FAR_AHEAD,
	BOOKING_TOO_SOON: bookingConvexErrorMessages.BOOKING_TOO_SOON,
	INVALID_ZONED_TIME: bookingConvexErrorMessages.INVALID_ZONED_TIME,
	STRIPE_CHECKOUT_CREATE_FAILED: bookingPageErrorMessages.STRIPE_CHECKOUT_CREATE_FAILED,
	UNEXPECTED_ERROR: bookingPageErrorMessages.START_CHECKOUT_FAILED
} satisfies Record<StartCheckoutToastError["reason"], string>;

export const createPackageToastMessages = {
	BOOKING_EMAIL_DOMAIN_INVALID: bookingPageErrorMessages.BOOKING_EMAIL_DOMAIN_INVALID,
	BOOKING_INVALID_DURATION: bookingConvexErrorMessages.BOOKING_INVALID_DURATION,
	BOOKING_INVALID_INPUT: bookingConvexErrorMessages.BOOKING_INVALID_INPUT,
	BOOKING_RATE_LIMITED: bookingPageErrorMessages.BOOKING_RATE_LIMITED,
	STRIPE_CHECKOUT_CREATE_FAILED: bookingPageErrorMessages.STRIPE_CHECKOUT_CREATE_FAILED,
	UNEXPECTED_ERROR: bookingPageErrorMessages.START_CHECKOUT_FAILED
} satisfies Record<CreatePackageToastError["reason"], string>;

export const closeCheckoutToastMessages = {
	PACKAGE_NOT_FOUND: bookingPageErrorMessages.CLOSE_CHECKOUT_FAILED,
	STRIPE_CHECKOUT_CLOSE_FAILED: bookingPageErrorMessages.STRIPE_CHECKOUT_CLOSE_FAILED,
	STRIPE_SESSION_MISMATCH: bookingPageErrorMessages.STRIPE_SESSION_MISMATCH,
	UNEXPECTED_ERROR: bookingPageErrorMessages.CLOSE_CHECKOUT_FAILED
} satisfies Record<CloseCheckoutToastError["reason"], string>;

export const availabilityErrorMessages = {
	BOOKING_INVALID_DATE: bookingConvexErrorMessages.BOOKING_INVALID_DATE,
	BOOKING_INVALID_TIME: bookingConvexErrorMessages.BOOKING_INVALID_TIME,
	GOOGLE_CALENDAR_AUTH_FAILED: bookingConvexErrorMessages.GOOGLE_CALENDAR_AUTH_FAILED,
	GOOGLE_CALENDAR_AVAILABILITY_FAILED:
		bookingConvexErrorMessages.GOOGLE_CALENDAR_AVAILABILITY_FAILED,
	GOOGLE_CALENDAR_RATE_LIMITED: bookingConvexErrorMessages.GOOGLE_CALENDAR_RATE_LIMITED,
	INVALID_ZONED_TIME: bookingConvexErrorMessages.INVALID_ZONED_TIME,
	UNEXPECTED_ERROR: bookingPageErrorMessages.LOAD_AVAILABILITY_FAILED
} satisfies Record<AvailabilityToastError["reason"], string>;
