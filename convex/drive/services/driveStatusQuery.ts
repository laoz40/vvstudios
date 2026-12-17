import { ok, safeTry } from "neverthrow";
import type { Id } from "#convex/_generated/dataModel";
import type { QueryCtx } from "#convex/_generated/server";
import { buildDriveStatusFromSetup } from "#convex/drive/lib/driveStatus";
import { resolveSessionFolderDisplayName } from "#convex/drive/services/sessionFolderNames";
import { getDriveSetup } from "#convex/drive/services/driveSetupQuery";

export function getDriveStatus(ctx: QueryCtx, bookingId: Id<"bookings">) {
	return safeTry(async function* () {
		const setupInfo = yield* getDriveSetup(ctx, bookingId);

		if (setupInfo === null) return ok(buildDriveStatusFromSetup(null));

		const folderName = yield* resolveSessionFolderDisplayName(
			ctx,
			setupInfo.booking,
			setupInfo.driveSession
		);

		return ok(buildDriveStatusFromSetup(setupInfo, folderName));
	});
}
