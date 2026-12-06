import { okAsync, type ResultAsync } from "neverthrow";
import { internal } from "#convex/_generated/api";
import type { Id } from "#convex/_generated/dataModel";
import type { ActionCtx } from "#convex/_generated/server";
import type { SessionCalendarEventRecord } from "#convex/sessions/lib/calendarEventPayload";
import { fromConvexTuple } from "#convex/shared/lib/result";
import type {
	PackageRescheduleRequestDetails,
	PackageSessionRequestDetails,
	PackageUnscheduleRequestDetails,
	SaveCreatedPackageSessionArgs
} from "#convex/packages/lib/sessionMutationsSteps";
import type {
	CreatePackageSessionError,
	ReschedulePackageSessionError,
	UnschedulePackageSessionError
} from "#convex/packages/lib/scheduling";
import type { ValidPackageByTokenError } from "#convex/packages/lib/lookup";
import type {
	PackageCalendarDetails,
	PackageCalendarWriteError
} from "#convex/googleCalendar/lib/packageScheduling";
import type { GoogleCalendarWriteError } from "#convex/googleCalendar/lib/googleCalendarErrors";

export function loadPackageSessionRequest(
	ctx: ActionCtx,
	args: { token: string; date: string; time: string; now: number }
): ResultAsync<PackageSessionRequestDetails, CreatePackageSessionError> {
	return fromConvexTuple(
		ctx.runQuery(internal.packages.scheduling.validatePackageSessionRequest, args)
	);
}

export function checkPackageIdSubmitRateLimit(
	ctx: ActionCtx,
	packageId: Id<"packages">
): ResultAsync<null, CreatePackageSessionError> {
	return fromConvexTuple(
		ctx.runMutation(internal.packages.admin.checkPackageSubmitRateLimit, {
			submitRateLimitKey: `package:${packageId}`
		})
	);
}

export function syncPackageSessionCalendarEvent(
	ctx: ActionCtx,
	args: { session: SessionCalendarEventRecord | null; details: PackageCalendarDetails }
): ResultAsync<{ googleCalendarId?: string; googleEventId?: string }, PackageCalendarWriteError> {
	return fromConvexTuple(
		ctx.runAction(internal.packages.schedulingCalendar.syncPackageSessionCalendarEvent, args)
	);
}

export function deletePackageSessionCalendarEvent(
	ctx: ActionCtx,
	session: SessionCalendarEventRecord
): ResultAsync<null, GoogleCalendarWriteError> {
	return fromConvexTuple(
		ctx.runAction(internal.packages.schedulingCalendar.deletePackageSessionCalendarEvent, {
			session
		})
	).map(() => null);
}

export function saveCreatedPackageSession(
	ctx: ActionCtx,
	args: SaveCreatedPackageSessionArgs
): ResultAsync<{ bookingId: Id<"bookings"> }, CreatePackageSessionError> {
	return fromConvexTuple(
		ctx.runMutation(internal.packages.scheduling.saveCreatedPackageSession, args)
	);
}

export function loadPackageRescheduleRequest(
	ctx: ActionCtx,
	args: { token: string; bookingId: Id<"bookings">; date: string; time: string; now: number }
): ResultAsync<PackageRescheduleRequestDetails, ReschedulePackageSessionError> {
	return fromConvexTuple(
		ctx.runQuery(internal.packages.scheduling.validatePackageRescheduleRequest, args)
	);
}

export function loadPackageUnscheduleRequest(
	ctx: ActionCtx,
	args: { token: string; bookingId: Id<"bookings">; now: number }
): ResultAsync<
	PackageUnscheduleRequestDetails,
	ValidPackageByTokenError | UnschedulePackageSessionError
> {
	return fromConvexTuple(
		ctx.runQuery(internal.packages.scheduling.validatePackageUnscheduleRequest, args)
	);
}

export function cancelPackageSessionBooking(
	ctx: ActionCtx,
	args: { bookingId: Id<"bookings">; token: string; now: number }
): ResultAsync<{ cancelled: true; bookingId: Id<"bookings"> }, UnschedulePackageSessionError> {
	return fromConvexTuple(ctx.runMutation(internal.packages.scheduling.cancelPackageSession, args));
}

export function cleanupCancelledPackageSessionDrive(
	ctx: ActionCtx,
	bookingId: Id<"bookings">
): ResultAsync<null, UnschedulePackageSessionError> {
	return fromConvexTuple(
		ctx.runAction(internal.googleCalendar.calendar.cleanupCancelledSessionDrive, { bookingId })
	);
}

export function deleteOrphanPackageSessionCalendarEvent(
	ctx: ActionCtx,
	session: SessionCalendarEventRecord
) {
	if (!session.googleEventId || !session.googleCalendarId) {
		return okAsync(null);
	}

	return deletePackageSessionCalendarEvent(ctx, session).map(() => null);
}
