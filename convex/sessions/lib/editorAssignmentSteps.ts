import { parseCalendarDate, getTimeZoneDateKey, STUDIO_TIME_ZONE } from "#/domain/time/studio-time";
import { getEditorEditDueAt } from "#/domain/booking/editor-due";
import { err, errAsync, ok, okAsync, type ResultAsync, type Result } from "neverthrow";
import type { Doc } from "#convex/_generated/dataModel";
import type { MutationCtx } from "#convex/_generated/server";

import {
	requireActiveEditor,
	patchBookingEditorAssignment,
	patchEditorProfileLastAssignedAt,
	scheduleEditorDriveAccessSetup,
	scheduleEditorDriveAccessUpdate
} from "#convex/editor/lib/editorAssignments";
import { type BookingSearchBlobPatch } from "#convex/shared/lib/adminSearch/adminSearchBlob";
import {
	getEditorDisplayName,
	lookupEditorProfileByToken
} from "#convex/shared/lib/editorProfiles";
import { isConfirmedSessionStatus } from "#convex/shared/lib/status";

export function validateEditorDueDate(editorDueDate: string | undefined) {
	if (editorDueDate !== undefined && parseCalendarDate(editorDueDate) === null) {
		return err({ reason: "INVALID_EDITOR_DUE_DATE" as const });
	}

	return ok(null);
}

export function isEditorAssignableSession(session: Doc<"bookings">): boolean {
	return isConfirmedSessionStatus(session.status);
}

export function requireEditorAssignableSession(
	session: Doc<"bookings">
): Result<Doc<"bookings">, { reason: "SESSION_NOT_ASSIGNABLE" }> {
	if (!isEditorAssignableSession(session)) {
		return err({ reason: "SESSION_NOT_ASSIGNABLE" as const });
	}

	return ok(session);
}

export function saveEditorAssignment(
	ctx: MutationCtx,
	session: Doc<"bookings">,
	editor: Doc<"editorProfiles"> | undefined,
	adminNotes: string,
	editorDueDate: string | undefined,
	searchBlobPatch: BookingSearchBlobPatch,
	editing: {
		editStatusScope: Doc<"bookings">["editStatusScope"];
		editDeliveryMode?: Doc<"bookings">["editDeliveryMode"];
	}
) {
	const hasIndividualEdits = editing.editStatusScope === "edit";
	let dueDate = editorDueDate;

	if (hasIndividualEdits) {
		dueDate ??= session.editorDueDate;
		dueDate ??= getTimeZoneDateKey(getEditorEditDueAt(session.sessionStartAt), STUDIO_TIME_ZONE);
	}

	return patchBookingEditorAssignment(ctx, session, {
		adminNotes: adminNotes.trim() || undefined,
		editorDueDate: editor === undefined && !hasIndividualEdits ? undefined : dueDate,
		assignedEditorTokenIdentifier: editor?.tokenIdentifier,
		editStatusScope: editing.editStatusScope,
		editDeliveryMode: editing.editDeliveryMode,
		editStatus: hasIndividualEdits && session.editStatusScope !== "edit" ? "to_edit" : undefined,
		searchBlobPatch
	});
}

export function patchLastAssignedIfEditor(
	ctx: MutationCtx,
	editor: Doc<"editorProfiles"> | undefined
) {
	if (editor === undefined) {
		return okAsync(null);
	}

	return patchEditorProfileLastAssignedAt(ctx, editor._id);
}

export function scheduleDriveAccessRemovalIfNeeded(
	ctx: MutationCtx,
	sessionId: Doc<"bookings">["_id"],
	previousEditorNeedsAccessRemoved: boolean,
	previousEditorTokenIdentifier: string | undefined
) {
	if (!previousEditorNeedsAccessRemoved || previousEditorTokenIdentifier === undefined) {
		return okAsync(null);
	}

	return scheduleEditorDriveAccessUpdate(ctx, sessionId, previousEditorTokenIdentifier);
}

export function scheduleFirstAssignmentDriveSetup(
	ctx: MutationCtx,
	sessionId: Doc<"bookings">["_id"],
	isFirstAssignment: boolean
) {
	if (!isFirstAssignment) {
		return okAsync(null);
	}

	return scheduleEditorDriveAccessSetup(ctx, sessionId);
}

export function editorAssignmentAccessState(
	session: Doc<"bookings">,
	editor: Doc<"editorProfiles"> | undefined,
	driveSession: Doc<"driveSessions"> | null
) {
	// Retirement clears the booking before asynchronous Drive cleanup finishes.
	const previousEditorTokenIdentifier =
		session.assignedEditorTokenIdentifier ?? driveSession?.editorDrivePermissionsTokenIdentifier;

	const assignedEditorDisplayName = editor !== undefined ? getEditorDisplayName(editor) : undefined;

	const editorChanged = previousEditorTokenIdentifier !== editor?.tokenIdentifier;

	const previousEditorNeedsAccessRemoved =
		previousEditorTokenIdentifier !== undefined && editorChanged;

	const isFirstAssignment =
		!previousEditorNeedsAccessRemoved &&
		session.assignedEditorTokenIdentifier === undefined &&
		editor !== undefined;

	return {
		previousEditorTokenIdentifier,
		assignedEditorDisplayName,
		previousEditorNeedsAccessRemoved,
		isFirstAssignment
	};
}

export function editorAssignmentSearchInput(
	session: Doc<"bookings">,
	editor: Doc<"editorProfiles"> | undefined,
	assignedEditorDisplayName: string | undefined
) {
	return {
		...session,
		assignedEditorTokenIdentifier: editor?.tokenIdentifier,
		assignedEditorDisplayName
	};
}

export function loadEditorForSessionAssignment(
	ctx: MutationCtx,
	session: Doc<"bookings">,
	editorTokenIdentifier: string | null
): ResultAsync<Doc<"editorProfiles"> | null | undefined, { reason: "SESSION_NOT_ASSIGNABLE" }> {
	if (editorTokenIdentifier === null) return okAsync(undefined);
	const assignable = requireEditorAssignableSession(session);

	if (assignable.isErr()) return errAsync(assignable.error);

	return lookupEditorProfileByToken(ctx, editorTokenIdentifier);
}

export function requireSelectedAssignmentEditor(editor: Doc<"editorProfiles"> | null | undefined) {
	if (editor === undefined) return ok(undefined);

	return requireActiveEditor(editor);
}
