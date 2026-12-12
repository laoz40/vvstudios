import type { UseQueryResult } from "@tanstack/react-query";
import { z } from "zod";
import { exhaustiveCheck } from "#/lib/result";
import type { AvailabilityState } from "#studio/features/booking-form/lib/availability-picker-machine";
import { availabilityErrorMessages } from "#studio/features/booking-form/lib/booking-page-errors";
import type { BusyWindowsByMonth } from "#studio/features/booking-form/lib/monthly-availability";
import {
	isRescheduleBusyWindowsLoadError,
	resolveRescheduleBusyWindowsLoadError
} from "#studio/features/booking-form/lib/reschedule-errors";

export type BookingCalendarSource = { kind: "booking" } | { kind: "reschedule"; token: string };

const bookingLoadErrorSchema = z.object({
	reason: z.enum([
		"GOOGLE_CALENDAR_AUTH_FAILED",
		"GOOGLE_CALENDAR_AVAILABILITY_FAILED",
		"GOOGLE_CALENDAR_RATE_LIMITED",
		"UNEXPECTED_ERROR"
	])
});

export function getBookingCalendarErrorMessage(reason: string): string {
	const parsedReason = bookingLoadErrorSchema.shape.reason.safeParse(reason);

	return availabilityErrorMessages[parsedReason.success ? parsedReason.data : "UNEXPECTED_ERROR"];
}

function resolveCalendarLoadError({
	source,
	error,
	cachedWindows
}: {
	source: BookingCalendarSource;
	error: unknown;
	cachedWindows: BusyWindowsByMonth;
}): AvailabilityState {
	switch (source.kind) {
		case "booking": {
			const parsedError = bookingLoadErrorSchema.safeParse(error);
			const reason = parsedError.success ? parsedError.data.reason : "UNEXPECTED_ERROR";

			return {
				kind: "error",
				error: {
					reason: reason === "GOOGLE_CALENDAR_RATE_LIMITED" ? "rateLimited" : "unavailable",
					message: availabilityErrorMessages[reason]
				},
				cachedWindows
			};
		}

		case "reschedule": {
			const loadError = isRescheduleBusyWindowsLoadError(error)
				? error
				: { reason: "UNEXPECTED_ERROR" as const };

			const outcome = resolveRescheduleBusyWindowsLoadError(loadError);

			if (outcome.kind === "invalidLink") {
				return { kind: "invalidLink", content: outcome.content };
			}

			return {
				kind: "error",
				error: {
					reason:
						loadError.reason === "GOOGLE_CALENDAR_RATE_LIMITED" ? "rateLimited" : "unavailable",
					message: outcome.message
				},
				cachedWindows
			};
		}

		default:
			return exhaustiveCheck(source);
	}
}

export function getCalendarAvailability({
	source,
	query
}: {
	source: BookingCalendarSource;
	query: UseQueryResult<BusyWindowsByMonth>;
}): AvailabilityState {
	const status = query.status;

	switch (status) {
		case "pending":
			return { kind: "loading" };
		case "success":
			return { kind: "ready", windows: query.data };
		case "error":
			return resolveCalendarLoadError({
				source,
				error: query.error,
				cachedWindows: query.data ?? {}
			});
		default:
			return exhaustiveCheck(status);
	}
}

const availabilityRateLimitKeyStorageKey = "vvstudios.availabilityRateLimitKey";

export function getAvailabilityRateLimitKey() {
	if (typeof window === "undefined") {
		return "";
	}

	const nextKey = window.crypto.randomUUID();

	try {
		const existingKey = window.localStorage.getItem(availabilityRateLimitKeyStorageKey);

		if (existingKey) {
			return existingKey;
		}

		window.localStorage.setItem(availabilityRateLimitKeyStorageKey, nextKey);
	} catch {
		// Ignore storage failures so availability can still load without persistence.
	}

	return nextKey;
}
