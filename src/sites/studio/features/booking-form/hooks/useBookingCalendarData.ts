import { useQuery } from "@tanstack/react-query";
import { useAction, useQuery as useConvexQuery } from "convex/react";
import { toast } from "sonner";
import { api } from "#convex/_generated/api";
import { tryCatch } from "#/lib/result";
import { getBookableDateRange } from "#studio/features/booking-form/lib/availability-picker-machine";
import {
	getBookingCalendarErrorMessage,
	getCalendarAvailability,
	getAvailabilityRateLimitKey,
	type BookingCalendarSource
} from "#studio/features/booking-form/lib/booking-calendar-source";
import {
	getBookableMonthKeys,
	mergeBookableRangeBusyWindows
} from "#studio/features/booking-form/lib/monthly-availability";
import { DEFAULT_BOOKING_AVAILABILITY_SETTINGS } from "#/domain/booking/availability";

export function useBookingCalendarData({
	source,
	currentTimestamp
}: {
	source: BookingCalendarSource;
	currentTimestamp: number;
}) {
	const settings = useConvexQuery(api.booking.settings.get, {});
	const fetchBookingWindows = useAction(api.googleCalendar.calendar.getBookableRangeBusyWindows);

	const fetchRescheduleWindows = useAction(
		api.googleCalendar.calendar.getRescheduleBookableRangeBusyWindows
	);

	const dateRange = getBookableDateRange({
		currentTimestamp,
		settings: settings ?? DEFAULT_BOOKING_AVAILABILITY_SETTINGS
	});

	const bookableMonthKeys = getBookableMonthKeys(dateRange.today, dateRange.lastBookableDate);
	const rescheduleToken = source.kind === "reschedule" ? source.token : null;

	function fetchCalendarWindows() {
		// This browser identifier controls quota, not the contents of the cached calendar.
		const rateLimitKey = getAvailabilityRateLimitKey();

		if (source.kind === "booking") {
			return fetchBookingWindows({ rateLimitKey });
		}

		return fetchRescheduleWindows({ rateLimitKey, token: source.token });
	}

	const query = useQuery({
		enabled: typeof window !== "undefined",
		queryKey: ["booking-calendar", source.kind, rescheduleToken, bookableMonthKeys],
		queryFn: async () => {
			const [error, result] = await tryCatch(fetchCalendarWindows());

			if (error === null) {
				return mergeBookableRangeBusyWindows({ bookableMonthKeys, result });
			}

			if (source.kind === "booking") {
				toast.error(getBookingCalendarErrorMessage(error.reason));
			}

			throw error;
		},
		staleTime: source.kind === "booking" ? 60_000 : 0
	});

	const availability = getCalendarAvailability({ source, query });

	return { availability, dateRange };
}
