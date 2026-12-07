import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAction } from "convex/react";
import { api } from "#convex/_generated/api";
import { tryCatch } from "#/lib/result";
import { getAvailabilityRateLimitKey } from "#studio/features/booking-form/lib/booking-calendar-source";
import { mergeBookableRangeBusyWindows } from "#studio/features/booking-form/lib/monthly-availability";
import { getPackageAvailabilityErrorMessage } from "#studio/features/booking-form/lib/package-scheduling-errors";

export function usePackageCalendarBusyWindows({
	bookableMonthKeys,
	token
}: {
	bookableMonthKeys: string[];
	token: string;
}) {
	const getPackageBusyWindows = useAction(api.packages.schedulingCalendar.getPackageBusyWindows);
	const queryClient = useQueryClient();
	const queryKey = ["package-calendar", token];

	const query = useQuery({
		queryKey: [...queryKey, bookableMonthKeys],
		enabled: typeof window !== "undefined" && bookableMonthKeys.length > 0,
		staleTime: 60_000,
		retry: false,
		queryFn: async () => {
			const [error, result] = await tryCatch(
				getPackageBusyWindows({ rateLimitKey: getAvailabilityRateLimitKey(), token })
			);

			if (error !== null) {
				throw new Error(getPackageAvailabilityErrorMessage(error));
			}

			return mergeBookableRangeBusyWindows({ bookableMonthKeys, result });
		}
	});

	return {
		busyWindowsByMonth: query.data ?? {},
		calendarLoadError: query.error?.message ?? "",
		isLoadingCalendar: query.isPending && query.isFetching,
		invalidateCalendarCache: () => void queryClient.invalidateQueries({ queryKey })
	};
}
