import { errAsync, okAsync } from "neverthrow";
import type { ActionCtx } from "#convex/_generated/server";
import { internal } from "#convex/_generated/api";
import { fromConvexTuple } from "#convex/shared/lib/result";
import type { DeliverablesCustomerType } from "#convex/editor/lib/editorSessions";
import type { Result as ConvexResult } from "#/lib/result";
import type { Doc, Id } from "#convex/_generated/dataModel";
import type { DriveError, ListedDriveChild } from "#convex/drive/lib/googleDrive";
import type { DriveSetupInfo } from "#convex/drive/lib/sessionFolders/driveSetupInfo";
import type {
	EditActionError,
	DeliverablesEmailRecipient,
	DeliverablesEmailOutcome
} from "#convex/editor/lib/editDelivery";

export type SendDeliverablesError =
	| EditActionError
	| { reason: "NOT_AUTHENTICATED" }
	| { reason: "NOT_AUTHORIZED" }
	| { reason: "BOOKING_NOT_FOUND" }
	| { reason: "SESSION_NOT_ASSIGNED_TO_EDITOR" }
	| { reason: "SESSION_NOT_CONFIRMED" }
	| { reason: "SESSION_NOT_IN_PAST" }
	| { reason: "DELIVERABLES_FOLDER_EMPTY" }
	| { reason: "EMAIL_RENDER_FAILED" }
	| { reason: "EMAIL_REQUEST_FAILED" }
	| { reason: "EMAIL_RESPONSE_FAILED" }
	| DriveError;

type DeliverablesFolder = { id: string; url: string };

export function parseSavedDeliverablesFolderFromSetup(setupInfo: DriveSetupInfo | null) {
	const deliverablesFolder = setupInfo?.driveSession?.deliverablesFolder;

	if (deliverablesFolder === undefined) {
		return errAsync({ reason: "GOOGLE_DRIVE_FOLDER_MISSING" as const });
	}

	return okAsync(deliverablesFolder);
}

export function requireNonEmptyDeliverablesFolder(
	folder: DeliverablesFolder,
	children: ListedDriveChild[]
) {
	if (children.length === 0) {
		return errAsync({ reason: "DELIVERABLES_FOLDER_EMPTY" as const });
	}

	return okAsync(folder);
}

export function queryDeliverablesSetup(ctx: ActionCtx, bookingId: Id<"bookings">) {
	return fromConvexTuple(ctx.runQuery(internal.sessions.drive.getDriveSetup, { bookingId }));
}

export function queryDeliverablesCustomerType(ctx: ActionCtx, session: Doc<"bookings">) {
	return fromConvexTuple<Promise<ConvexResult<DeliverablesCustomerType, SendDeliverablesError>>>(
		ctx.runQuery(internal.sessions.admin.detectDeliverablesCustomerType, { bookingId: session._id })
	);
}

export type DeliverablesEmailLock = {
	bookingId: Id<"bookings">;
	editId: Id<"edits">;
	recipient: DeliverablesEmailRecipient;
	lockId: string;
	revisionRoundIds?: Id<"revisionRounds">[];
};

export function buildDeliverablesIdempotencyKey(
	edit: Pick<DeliverablesEmailLock, "editId">,
	recipient: DeliverablesEmailLock["recipient"],
	selectedRoundNumbers: readonly number[],
	previousDeliveryAt?: number
) {
	const scope = recipient === "client" ? "client" : "studio";

	if (selectedRoundNumbers.length > 0) {
		return `revision-edit:${scope}:${edit.editId}:${selectedRoundNumbers.join(",")}`;
	}

	const baseKey = `initial-edit:${scope}:${edit.editId}`;

	return previousDeliveryAt === undefined ? baseKey : `${baseKey}:${previousDeliveryAt}`;
}

export function requestDeliverablesEmailLock(ctx: ActionCtx, lock: DeliverablesEmailLock) {
	return fromConvexTuple(
		ctx.runMutation(internal.editor.editStatus.lockEditForDeliverablesEmail, lock)
	);
}

export function submitDeliverablesEmailResult(
	ctx: ActionCtx,
	lock: DeliverablesEmailLock,
	outcome: DeliverablesEmailOutcome
) {
	return fromConvexTuple(
		ctx.runMutation(internal.editor.editStatus.recordDeliverablesEmailResult, { ...lock, outcome })
	);
}
