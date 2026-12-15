import { appendClientNotes } from "#convex/sessions/lib/messages";
import { ok, safeTry, ResultAsync } from "neverthrow";
import type { Doc } from "#convex/_generated/dataModel";
import type { MutationCtx } from "#convex/_generated/server";
import { searchBlobPatchForBookingAsync } from "#convex/shared/lib/adminSearch/adminSearchBlob";

import { type AdminSessionTimingPatch } from "#convex/sessions/lib/adminEdit";

import type {
	SaveAdminSessionUpdateArgs,
	SaveClientSessionRescheduleArgs
} from "#convex/sessions/lib/schedulingArgs";
import { patchBookingFields } from "#convex/sessions/lib/archive";
import {
	requirePackageSessionForReschedule,
	scheduleDriveSetupWhenConfirmed,
	type SessionDriveSetupArgs
} from "#convex/sessions/lib/schedulingSave";
import { getSessionFromDb } from "#convex/sessions/services/lookup";
import {
	buildAdminSessionWriteArgs,
	buildClientSessionWriteArgs,
	deferPackageAdjustmentAfterReschedule,
	adminUpdatePatchForSession,
	requireAdminReservation,
	resolvedAdminSessionUpdate,
	requireClientRescheduleReservation
} from "#convex/sessions/lib/schedulingSaveSteps";

/** Loaded booking + computed patch + flags, before any write. */
export interface ResolvedAdminSessionUpdate {
	session: Doc<"bookings">;
	updatePatch: AdminSessionTimingPatch;
	timingChanged: boolean;
}

function writeSessionBookingPatchWithDriveSetup(args: {
	ctx: MutationCtx;
	bookingId: Doc<"bookings">["_id"];
	booking: Doc<"bookings">;
	patch: Partial<Doc<"bookings">>;
	clientNotes: string | undefined;
	driveSetup: SessionDriveSetupArgs;
}) {
	return safeTry(async function* () {
		yield* ResultAsync.fromSafePromise(
			appendClientNotes(args.ctx, args.bookingId, args.clientNotes)
		);

		const searchBlobPatch = yield* searchBlobPatchForBookingAsync(
			args.ctx,
			args.booking,
			args.patch
		);

		yield* patchBookingFields(args.ctx, args.bookingId, { ...args.patch, ...searchBlobPatch });

		return ok(yield* scheduleDriveSetupWhenConfirmed(args.ctx, args.driveSetup));
	});
}

export function resolveAdminSessionUpdate(ctx: MutationCtx, args: SaveAdminSessionUpdateArgs) {
	const now = Date.now();

	return safeTry(async function* () {
		const session = yield* getSessionFromDb(ctx, args.bookingId);
		const updatePatch = yield* adminUpdatePatchForSession(args, session);
		const reservedSession = yield* requireAdminReservation(args, now, updatePatch);

		return ok(resolvedAdminSessionUpdate(args, reservedSession));
	});
}

export function writeAdminSessionUpdateWithDriveSetup(
	ctx: MutationCtx,
	args: SaveAdminSessionUpdateArgs,
	resolved: ResolvedAdminSessionUpdate
) {
	return writeSessionBookingPatchWithDriveSetup(buildAdminSessionWriteArgs(ctx, args, resolved));
}

export function validateClientSessionReschedule(
	ctx: MutationCtx,
	args: SaveClientSessionRescheduleArgs
) {
	const now = Date.now();

	return safeTry(async function* () {
		const session = yield* getSessionFromDb(ctx, args.bookingId);
		const packageSession = yield* requirePackageSessionForReschedule(session, args.packageId);
		const reservedSession = yield* requireClientRescheduleReservation(args, now, packageSession);

		return ok(reservedSession);
	});
}

export function patchClientSessionReschedule(
	ctx: MutationCtx,
	args: SaveClientSessionRescheduleArgs,
	session: Doc<"bookings">
) {
	return writeSessionBookingPatchWithDriveSetup(buildClientSessionWriteArgs(ctx, args, session));
}

export function schedulePackageAdjustmentAfterReschedule(
	ctx: MutationCtx,
	args: SaveClientSessionRescheduleArgs
) {
	return deferPackageAdjustmentAfterReschedule(ctx, args);
}
