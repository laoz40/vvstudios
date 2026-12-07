import type { UserIdentity } from "convex/server";
import { ok, safeTry } from "neverthrow";
import type { Permission } from "#/lib/permissions";
import type { Doc } from "#convex/_generated/dataModel";
import type { MutationCtx, QueryCtx } from "#convex/_generated/server";
import { updateBookingsAssignedEditorDisplayName } from "#convex/editor/services/editorAssignments";
import { requireEnrollableEditorProfile } from "#convex/shared/lib/auth";
import {
	assignedEditorNameForIdentity,
	listBookingsForChangedEditorName,
	loadSignedInEditor,
	saveEditorDetailsForIdentity
} from "#convex/shared/lib/authProfile";
import { lookupEditorProfileByToken } from "#convex/shared/lib/editorProfiles";
import { requireUserPermission } from "#convex/shared/services/authPermissions";

function persistEditorForIdentity(
	ctx: MutationCtx,
	identity: UserIdentity,
	editor: Doc<"editorProfiles"> | null,
	options: { skipAdmin: boolean }
) {
	return safeTry(async function* () {
		yield* saveEditorDetailsForIdentity(ctx, identity, editor, options);
		const updated = yield* updateAssignedEditorName(ctx, identity, editor);

		return ok(updated);
	});
}

export function requirePermission(ctx: QueryCtx | MutationCtx, permission: Permission) {
	return requireUserPermission(
		ctx.auth,
		(token) => lookupEditorProfileByToken(ctx, token),
		permission
	);
}

export function saveSignedInEditorProfile(ctx: MutationCtx, identity: UserIdentity) {
	return safeTry(async function* () {
		const editor = yield* loadSignedInEditor(ctx, identity);
		const saved = yield* persistEditorForIdentity(ctx, identity, editor, { skipAdmin: true });

		return ok(saved);
	});
}

export function saveAdminEditorEnrollment(ctx: MutationCtx, identity: UserIdentity) {
	return safeTry(async function* () {
		const editor = yield* lookupEditorProfileByToken(ctx, identity.tokenIdentifier);
		const enrollableEditor = yield* requireEnrollableEditorProfile(editor);

		const saved = yield* persistEditorForIdentity(ctx, identity, enrollableEditor, {
			skipAdmin: false
		});

		return ok(saved);
	});
}

export function getEditorByToken(ctx: QueryCtx | MutationCtx, token: string) {
	return lookupEditorProfileByToken(ctx, token);
}

function updateAssignedEditorName(
	ctx: MutationCtx,
	identity: UserIdentity,
	editor: Doc<"editorProfiles"> | null
) {
	return safeTry(async function* () {
		const bookings = yield* listBookingsForChangedEditorName(ctx, identity, editor);

		const updated = yield* updateBookingsAssignedEditorDisplayName(
			ctx,
			bookings,
			assignedEditorNameForIdentity(identity)
		);

		return ok(updated);
	});
}
