import { ok, type ResultAsync, safeTry } from "neverthrow";
import type { Doc } from "#convex/_generated/dataModel";
import type { QueryCtx } from "#convex/_generated/server";
import { loadDriveClientRow } from "#convex/drive/lib/driveBookingDriveClient";
import {
	editorDriveFoldersForRows,
	loadAssignedEditorDriveSession
} from "#convex/drive/lib/editorDriveFolders";
import type { EditorSessionDriveFolders } from "#convex/drive/lib/driveStatus";
import { resolveSessionFolderDisplayName } from "#convex/drive/services/sessionFolderNames";

export function loadEditorSessionDriveFolders(
	ctx: QueryCtx,
	booking: Doc<"bookings">
): ResultAsync<EditorSessionDriveFolders | null, never> {
	return safeTry(async function* () {
		const session = yield* loadAssignedEditorDriveSession(ctx, booking);

		if (session === null) return ok(null);

		const client = yield* loadDriveClientRow(ctx, session.driveClientId);
		const folders = editorDriveFoldersForRows(session, client);

		if (folders === null) return ok(null);

		const sessionFolderName = yield* resolveSessionFolderDisplayName(ctx, booking, session);

		return ok({ ...folders, sessionFolderName });
	});
}
