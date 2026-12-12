"use node";

import { ok, okAsync, safeTry, type ResultAsync } from "neverthrow";
import type { Id } from "#convex/_generated/dataModel";
import type { ActionCtx } from "#convex/_generated/server";
import {
	cancelledSessionFolderId,
	clearSessionDriveDbIfRequested
} from "#convex/drive/lib/cancelCleanup";
import { queryDriveSetup } from "#convex/drive/lib/driveSetupLoad";
import { loadDriveClientIfNeeded } from "#convex/drive/lib/googleDrive";
import { cleanDriveFolderTreeIfEmpty } from "#convex/drive/services/googleDriveFolderTree";

export function clearCancelledSessionDriveFields(
	ctx: ActionCtx,
	args: { bookingId: Id<"bookings"> }
): ResultAsync<null, never> {
	// Cleanup is best-effort. Keep records on external failure so admins can retry.
	return safeTry(async function* () {
		const setupInfo = yield* queryDriveSetup(ctx, args.bookingId);
		const folderId = cancelledSessionFolderId(setupInfo);
		const drive = yield* loadDriveClientIfNeeded(folderId !== null);
		const shouldClear = yield* cleanDriveFolderTreeIfEmpty(drive, folderId);
		const cleared = yield* clearSessionDriveDbIfRequested(ctx, args.bookingId, shouldClear);

		return ok(cleared);
	}).orElse(() => okAsync(null));
}
