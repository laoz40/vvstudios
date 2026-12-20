import { internal } from "#convex/_generated/api";
import type { ActionCtx } from "#convex/_generated/server";
import { fromConvexTuple } from "#convex/shared/lib/result";
import { getBusyWindowsInRange } from "#convex/googleCalendar/lib/googleCalendarAvailability";
import { groupBusyDaysByMonth } from "#convex/sessions/lib/calendarTime";
import type { BusyDayWindow } from "#/domain/booking/availability";
import { formatDateValue, startOfToday } from "#/domain/time/studio-time";

export interface PackageAvailabilityContext {
	availabilityRange: { timeMax: string; timeMin: string };
	client: {
		calendar: Parameters<typeof getBusyWindowsInRange>[0]["calendar"];
		calendarIds: string[];
		timeZone: string;
	};
	packageFromDb: { expiresAt: number };
}

export function loadPackageByToken(ctx: ActionCtx, token: string) {
	return fromConvexTuple(
		ctx.runQuery(internal.packages.scheduling.getValidPackageByToken, { now: Date.now(), token })
	);
}

export function loadActiveReservationBusyWindows(
	ctx: ActionCtx,
	args: { now: number; timeMax: string; timeMin: string }
) {
	return fromConvexTuple(
		ctx.runQuery(internal.sessions.scheduling.getActiveReservationBusyWindows, args)
	);
}

export function packageAvailabilityDates(packageFromDb: { expiresAt: number }) {
	return {
		startDate: formatDateValue(startOfToday()),
		endDate: formatDateValue(startOfToday(packageFromDb.expiresAt))
	};
}

export function groupedPackageBusyWindows(
	context: {
		busyWindows: Awaited<ReturnType<typeof getBusyWindowsInRange>>;
		client: { timeZone: string };
		packageFromDb: { expiresAt: number };
	},
	busyDays: BusyDayWindow[]
) {
	return {
		busyWindowsByMonth: groupBusyDaysByMonth(busyDays),
		packageExpiresAt: context.packageFromDb.expiresAt,
		timeZone: context.client.timeZone
	};
}
