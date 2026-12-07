import { okAsync, type ResultAsync } from "neverthrow";
import type { UserIdentity } from "convex/server";
import type { Doc } from "#convex/_generated/dataModel";
import type { MutationCtx } from "#convex/_generated/server";
import {
	getEditorDetailsForIdentity,
	isAdminIdentity,
	saveEditorDetails
} from "#convex/shared/lib/auth";
import { listBookingsAssignedToEditor } from "#convex/editor/lib/editorAssignments";
import {
	getEditorDisplayName,
	lookupEditorProfileByToken
} from "#convex/shared/lib/editorProfiles";

export function loadSignedInEditor(
	ctx: MutationCtx,
	identity: UserIdentity
): ResultAsync<Doc<"editorProfiles"> | null, never> {
	if (isAdminIdentity(identity)) return okAsync(null);

	return lookupEditorProfileByToken(ctx, identity.tokenIdentifier);
}

export function saveEditorDetailsForIdentity(
	ctx: MutationCtx,
	identity: UserIdentity,
	editor: Doc<"editorProfiles"> | null,
	options: { skipAdmin: boolean }
) {
	if (options.skipAdmin && isAdminIdentity(identity)) return okAsync(null);

	return saveEditorDetails(ctx, identity, editor);
}

export function assignedEditorNameForIdentity(identity: UserIdentity) {
	return getEditorDisplayName(getEditorDetailsForIdentity(identity));
}

export function listBookingsForChangedEditorName(
	ctx: MutationCtx,
	identity: UserIdentity,
	editor: Doc<"editorProfiles"> | null
): ResultAsync<Doc<"bookings">[], never> {
	if (editor === null || assignedEditorNameForIdentity(identity) === getEditorDisplayName(editor))
		return okAsync([]);

	return listBookingsAssignedToEditor(ctx, editor.tokenIdentifier);
}
