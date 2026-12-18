import { ok, safeTry } from "neverthrow";
import type { Doc, Id } from "#convex/_generated/dataModel";
import type { MutationCtx, QueryCtx } from "#convex/_generated/server";

import { env } from "#convex/env";
import { getBookingAvailabilitySettings } from "#convex/booking/lib/settings";
import { scheduleDriveSetup } from "#convex/drive/lib/driveScheduling";
import { getOrCreateDriveClientId } from "#convex/drive/services/setup";
import { getSessionStartAt } from "#convex/sessions/lib/adminEdit";
import { insertBookingWithClientNotes } from "#convex/sessions/lib/insertBooking";

import { schedulePackageAdjustmentWhenSessionsComplete } from "#convex/packages/lib/adjustmentJobs";
import {
	getCapacityConsumingPackageSessions,
	rejectLockedEditablePackageSession,
	requireRemainingPackageCapacity
} from "#convex/packages/lib/scheduling";
import { type ValidPackage } from "#convex/packages/lib/lookup";
import { getValidPackageByToken } from "#convex/packages/services/tokenScheduling";
import type { BookingAvailabilitySettings } from "#/domain/booking/availability";
import { checkSessionMeetsAvailabilitySettings } from "#convex/sessions/services/calendarTime";

import {
	type PackageSessionRequestDetails as LibPackageSessionRequestDetails,
	type PackageRescheduleRequestDetails as LibPackageRescheduleRequestDetails,
	type PackageUnscheduleRequestDetails as LibPackageUnscheduleRequestDetails,
	type SaveCreatedPackageSessionArgs as LibSaveCreatedPackageSessionArgs,
	packageSessionAvailabilityArgs,
	packageDriveClientArgs,
	buildPackageBookingFields,
	clearPendingPackageReminder,
	attachPackageSessionForToken,
	loadSettingsForEditableSession,
	parseRescheduleStartTimeForSession
} from "#convex/packages/lib/sessionMutationsSteps";

function checkPackageSessionAvailability(
	args: { date: string; time: string },
	packageRecord: ValidPackage,
	settings: BookingAvailabilitySettings,
	now: number
) {
	return checkSessionMeetsAvailabilitySettings(
		packageSessionAvailabilityArgs(args, packageRecord, settings, now)
	);
}

interface EditablePackageSessionDetails {
	packageRecord: ValidPackage;
	session: Doc<"bookings">;
	settings: BookingAvailabilitySettings;
}

function getEditablePackageSession(
	ctx: QueryCtx,
	args: { token: string; bookingId: Id<"bookings">; now: number }
) {
	return safeTry(async function* () {
		const packageRecord = yield* getValidPackageByToken(ctx, args.token, args.now);
		const attachedSession = yield* attachPackageSessionForToken(ctx, args.bookingId, packageRecord);
		const details = yield* loadSettingsForEditableSession(ctx, attachedSession);
		const editableDetails = yield* rejectLockedEditablePackageSession(args.now, details);

		return ok(editableDetails);
	});
}

interface PackageSessionRequestArgs {
	token: string;
	date: string;
	time: string;
	now: number;
}

interface PackageRescheduleRequestArgs extends PackageSessionRequestArgs {
	bookingId: Id<"bookings">;
}

interface PackageUnscheduleRequestArgs {
	bookingId: Id<"bookings">;
	token: string;
	now: number;
}

export type PackageSessionRequestDetails = LibPackageSessionRequestDetails;

export type PackageRescheduleRequestDetails = LibPackageRescheduleRequestDetails;

export type PackageUnscheduleRequestDetails = LibPackageUnscheduleRequestDetails;

export type SaveCreatedPackageSessionArgs = LibSaveCreatedPackageSessionArgs;

export function loadValidPackageAndBookingSettings(
	ctx: QueryCtx,
	args: { token: string; now: number }
) {
	return safeTry(async function* () {
		const packageRecord = yield* getValidPackageByToken(ctx, args.token, args.now);
		const settings = yield* getBookingAvailabilitySettings(ctx);

		return ok({ packageRecord, settings });
	});
}

export function rejectUnavailableOrFullPackageAndParseStartTime(
	ctx: QueryCtx,
	args: PackageSessionRequestArgs,
	packageRecord: ValidPackage,
	settings: BookingAvailabilitySettings
) {
	return safeTry(async function* () {
		yield* checkPackageSessionAvailability(args, packageRecord, settings, args.now);

		const sessions = yield* getCapacityConsumingPackageSessions(
			ctx,
			packageRecord._id,
			packageRecord.packageSize
		);

		yield* requireRemainingPackageCapacity(packageRecord, sessions);

		const sessionStartAt = yield* getSessionStartAt(
			args.date,
			args.time,
			env.GOOGLE_CALENDAR_TIMEZONE
		);

		return ok(sessionStartAt);
	});
}

export function loadEditablePackageSessionForReschedule(
	ctx: QueryCtx,
	args: PackageRescheduleRequestArgs
) {
	return safeTry(async function* () {
		const details = yield* getEditablePackageSession(ctx, args);
		const validatedDetails = yield* requireRescheduleSlotAvailable(args, details);

		return ok(validatedDetails);
	});
}

function requireRescheduleSlotAvailable(
	args: PackageRescheduleRequestArgs,
	details: EditablePackageSessionDetails
) {
	return safeTry(function* () {
		yield* checkPackageSessionAvailability(args, details.packageRecord, details.settings, args.now);

		return ok(details);
	});
}

export function parsePackageRescheduleStartTime(
	args: PackageRescheduleRequestArgs,
	details: {
		session: Doc<"bookings">;
		packageRecord: ValidPackage;
		settings: { eventBufferMinutes: number };
	}
) {
	return parseRescheduleStartTimeForSession(args, details);
}

export function loadEditablePackageSessionForUnschedule(
	ctx: QueryCtx,
	args: PackageUnscheduleRequestArgs
) {
	return safeTry(async function* () {
		const details = yield* getEditablePackageSession(ctx, args);

		return ok({ session: details.session, packageRecord: details.packageRecord });
	});
}

export function loadValidPackageAndCapacityConsumingSessions(
	ctx: MutationCtx,
	args: { token: string; now: number }
) {
	return safeTry(async function* () {
		const packageFromDb = yield* getValidPackageByToken(ctx, args.token, args.now);

		const packageSessions = yield* getCapacityConsumingPackageSessions(
			ctx,
			packageFromDb._id,
			packageFromDb.packageSize
		);

		return ok({ packageFromDb, packageSessions });
	});
}

export function rejectFullPackageAndParseSessionStartTime(
	args: { date: string; time: string },
	packageFromDb: ValidPackage,
	packageSessions: Doc<"bookings">[]
) {
	return safeTry(function* () {
		yield* requireRemainingPackageCapacity(packageFromDb, packageSessions);

		const sessionStartAt = yield* getSessionStartAt(
			args.date,
			args.time,
			env.GOOGLE_CALENDAR_TIMEZONE
		);

		return ok(sessionStartAt);
	});
}

export function insertPackageSessionBookingRow(
	ctx: MutationCtx,
	args: SaveCreatedPackageSessionArgs,
	packageFromDb: ValidPackage,
	sessionStartAt: number
) {
	return safeTry(async function* () {
		const driveClientId = yield* getOrCreateDriveClientId(
			ctx,
			packageDriveClientArgs(packageFromDb)
		);

		const bookingFields = buildPackageBookingFields(
			args,
			packageFromDb,
			sessionStartAt,
			driveClientId
		);

		const bookingId = yield* insertBookingWithClientNotes(ctx, bookingFields, args.notes);

		yield* scheduleDriveSetup(ctx, { bookingId, sessionStartAt, duration: packageFromDb.duration });

		return ok(bookingId);
	});
}

export function clearReminderAndSchedulePackageAdjustment(
	ctx: MutationCtx,
	packageFromDb: ValidPackage
) {
	return safeTry(async function* () {
		yield* clearPendingPackageReminder(ctx, packageFromDb);
		yield* schedulePackageAdjustmentWhenSessionsComplete(ctx, packageFromDb._id);

		return ok(null);
	});
}
