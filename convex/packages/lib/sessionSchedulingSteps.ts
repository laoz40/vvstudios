import type { ActionCtx } from "#convex/_generated/server";
import { checkPackageIdSubmitRateLimit } from "#convex/packages/lib/schedulingActionBoundaries";

import type {
	PackageSessionRequestDetails,
	SaveCreatedPackageSessionArgs
} from "#convex/packages/lib/sessionMutationsSteps";

import type { BookingService } from "#/domain/booking/catalog";

type RecordingSpace = BookingService;

export interface PackageSessionArgs {
	token: string;
	date: string;
	time: string;
	service: RecordingSpace;
	notes?: string;
	remotePodcast: boolean;
}

export function checkRateLimitForPackageSession(
	ctx: ActionCtx,
	details: PackageSessionRequestDetails
) {
	return checkPackageIdSubmitRateLimit(ctx, details.packageRecord._id).map(() => details);
}

export function createdPackageSessionSaveArgs(
	args: PackageSessionArgs,
	now: number,
	calendar: { googleCalendarId?: string; googleEventId?: string }
): SaveCreatedPackageSessionArgs {
	const saveArgs: SaveCreatedPackageSessionArgs = { ...args, now };

	if (calendar.googleCalendarId) saveArgs.googleCalendarId = calendar.googleCalendarId;

	if (calendar.googleEventId) saveArgs.googleEventId = calendar.googleEventId;

	return saveArgs;
}
