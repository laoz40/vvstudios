"use node";

import { ok, ResultAsync, safeTry } from "neverthrow";
import type { ActionCtx } from "#convex/_generated/server";
import {
	groupedPackageBusyWindows,
	loadActiveReservationBusyWindows,
	loadPackageByToken,
	packageAvailabilityDates,
	type PackageAvailabilityContext
} from "#convex/googleCalendar/lib/packageAvailability";
import { getBusyWindowsInRange } from "#convex/googleCalendar/lib/googleCalendarAvailability";
import { loadGoogleCalendarClient } from "#convex/googleCalendar/lib/googleCalendarClient";
import { tryGoogleCalendarAvailability } from "#convex/googleCalendar/lib/googleCalendarErrors";
import { checkGoogleCalendarAvailabilityRateLimit } from "#convex/shared/services/rateLimits";
import type { ValidPackageByTokenError } from "#convex/packages/lib/scheduling";
import { getDateAvailabilityRange } from "#convex/googleCalendar/services/calendarTime";
import { groupBusyWindowsByDay } from "#convex/sessions/lib/calendarTime";

export type PackageAvailabilityError =
	| ValidPackageByTokenError
	| {
			reason:
				| "BOOKING_INVALID_DATE"
				| "BOOKING_INVALID_TIME"
				| "GOOGLE_CALENDAR_AVAILABILITY_FAILED"
				| "GOOGLE_CALENDAR_AUTH_FAILED"
				| "GOOGLE_CALENDAR_RATE_LIMITED"
				| "INVALID_ZONED_TIME";
	  };

export function loadValidPackageForCalendarAvailability(
	ctx: ActionCtx,
	args: { rateLimitKey: string; token: string }
): ResultAsync<PackageAvailabilityContext, PackageAvailabilityError> {
	return safeTry(async function* () {
		const packageFromDb = yield* loadPackageByToken(ctx, args.token);
		yield* checkGoogleCalendarAvailabilityRateLimit(ctx, args.rateLimitKey);
		const client = yield* loadGoogleCalendarClient("GOOGLE_CALENDAR_AVAILABILITY_FAILED");
		const { startDate, endDate } = packageAvailabilityDates(packageFromDb);
		const availabilityRange = yield* getDateAvailabilityRange(startDate, endDate, client.timeZone);

		return ok({ availabilityRange, client, packageFromDb });
	});
}

interface PackageAvailabilityWithBusyWindows extends PackageAvailabilityContext {
	busyWindows: Awaited<ReturnType<typeof getBusyWindowsInRange>>;
}

export function loadPackageBookableRangeBusyWindows(
	ctx: ActionCtx,
	context: PackageAvailabilityContext
): ResultAsync<PackageAvailabilityWithBusyWindows, PackageAvailabilityError> {
	return safeTry(async function* () {
		const [calendarBusyWindows, reservationBusyWindows] = yield* ResultAsync.combine([
			tryGoogleCalendarAvailability(() =>
				getBusyWindowsInRange({
					calendar: context.client.calendar,
					calendarIds: context.client.calendarIds,
					timeMax: context.availabilityRange.timeMax,
					timeMin: context.availabilityRange.timeMin,
					timeZone: context.client.timeZone
				})
			),
			loadActiveReservationBusyWindows(ctx, {
				now: Date.now(),
				timeMax: context.availabilityRange.timeMax,
				timeMin: context.availabilityRange.timeMin
			})
		]);

		return ok({ ...context, busyWindows: [...calendarBusyWindows, ...reservationBusyWindows] });
	});
}

export function groupPackageBusyWindowsByMonth(context: {
	busyWindows: Awaited<ReturnType<typeof getBusyWindowsInRange>>;
	client: { timeZone: string };
	packageFromDb: { expiresAt: number };
}) {
	return safeTry(function* () {
		const busyDays = yield* groupBusyWindowsByDay(context.busyWindows, context.client.timeZone);

		return ok(groupedPackageBusyWindows(context, busyDays));
	});
}
