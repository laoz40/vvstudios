import type { UserIdentity } from "convex/server";
import { ok, safeTry, type ResultAsync } from "neverthrow";
import type { Doc } from "#convex/_generated/dataModel";
import type { ActionCtx, QueryCtx } from "#convex/_generated/server";
import {
	accessForIdentity,
	getUserIdentity,
	requireAdminIdentity,
	requireAuthenticatedIdentity,
	verifyUserPermission
} from "#convex/shared/lib/auth";
import { loadActionEditor } from "#convex/shared/lib/authActions";
import { lookupEditorProfileByToken } from "#convex/shared/lib/editorProfiles";
import type { Permission } from "#/lib/permissions";

export interface PermissionActionError {
	reason: "NOT_AUTHENTICATED" | "NOT_AUTHORIZED";
}

export function requireUser(ctx: { auth: QueryCtx["auth"] }) {
	return safeTry(async function* () {
		const identity = yield* getUserIdentity(ctx);
		const authenticatedIdentity = yield* requireAuthenticatedIdentity(identity);

		return ok(authenticatedIdentity);
	});
}

export function requireAdminUser(ctx: { auth: QueryCtx["auth"] }) {
	return safeTry(async function* () {
		const user = yield* requireUser(ctx);
		const identity = yield* requireAdminIdentity(user);

		return ok(identity);
	});
}

function authorizeIdentityForPermission(
	loadEditor: (
		token: UserIdentity["tokenIdentifier"]
	) => ResultAsync<Doc<"editorProfiles"> | null, never>,
	permission: Permission,

	identity: UserIdentity
) {
	return safeTry(async function* () {
		const access = yield* getUserRoleAndPermissions(identity, loadEditor);
		yield* verifyUserPermission(permission, access);

		return ok(identity);
	});
}

function getUserRoleAndPermissions(
	identity: UserIdentity,
	loadEditor: (
		token: UserIdentity["tokenIdentifier"]
	) => ResultAsync<Doc<"editorProfiles"> | null, never>
) {
	return safeTry(async function* () {
		const editor = yield* loadEditor(identity.tokenIdentifier);
		const access = yield* accessForIdentity(identity, editor);

		return ok(access);
	});
}

export function requireUserPermission(
	auth: QueryCtx["auth"],
	loadEditor: (
		token: UserIdentity["tokenIdentifier"]
	) => ResultAsync<Doc<"editorProfiles"> | null, never>,
	permission: Permission
) {
	return safeTry(async function* () {
		const identity = yield* requireUser({ auth });

		const authorizedIdentity = yield* authorizeIdentityForPermission(
			loadEditor,
			permission,
			identity
		);

		return ok(authorizedIdentity);
	});
}

export function requirePermissionActions(
	ctx: ActionCtx,
	permission: Permission
): ResultAsync<UserIdentity, PermissionActionError> {
	return requireUserPermission(ctx.auth, (token) => loadActionEditor(ctx, token), permission);
}

export function loadUserAccessForIdentity(ctx: QueryCtx, identity: UserIdentity) {
	return getUserRoleAndPermissions(identity, (token) => lookupEditorProfileByToken(ctx, token));
}
