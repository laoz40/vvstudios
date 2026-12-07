"use node";

import { ok, okAsync, safeTry } from "neverthrow";
import { v } from "convex/values";
import { tupleErr, tupleOk, type Result } from "#/lib/result";
import { action, internalAction } from "#convex/_generated/server";
import { requirePermissionActions } from "#convex/shared/services/authPermissions";
import {
	retryFailedPreviousEditorRemoval,
	runEditorDriveAccessUpdate,
	type DriveEditorPermissionsError
} from "#convex/drive/services/driveEditorPermissions";
import {
	sendEditorAssignmentEmailForReadyAccess,
	setupEditorAccess as setupEditorAccessStep
} from "#convex/drive/services/editorDrivePermissions";
import { retireEditorDriveAccess as retireEditorDriveAccessStep } from "#convex/drive/services/editorRetirement";

type RetryEditorAccessError =
	| DriveEditorPermissionsError
	| { reason: "NOT_AUTHENTICATED" | "NOT_AUTHORIZED" };

export const retryEditorAccess = action({
	args: { bookingId: v.id("bookings") },
	handler: (ctx, args): Promise<Result<null, RetryEditorAccessError>> =>
		safeTry(async function* () {
			yield* requirePermissionActions(ctx, "edit:sessions");
			const result = yield* setupEditorAccessStep(ctx, args);

			return ok(result);
		}).match(tupleOk, tupleErr)
});

export const retryEditorAssignmentEmail = action({
	args: { bookingId: v.id("bookings") },
	handler: (ctx, args): Promise<Result<null, RetryEditorAccessError>> =>
		safeTry(async function* () {
			yield* requirePermissionActions(ctx, "edit:sessions");
			const result = yield* sendEditorAssignmentEmailForReadyAccess(ctx, args);

			return ok(result);
		}).match(tupleOk, tupleErr)
});

export const setupEditorAccess = internalAction({
	args: { bookingId: v.id("bookings") },
	handler: (ctx, args): Promise<Result<null, never>> =>
		setupEditorAccessStep(ctx, args)
			.orElse(() => okAsync(null))
			.match(tupleOk, tupleErr)
});

export const updateEditorDriveAccess = internalAction({
	args: { bookingId: v.id("bookings"), previousEditorTokenIdentifier: v.string() },
	handler: (ctx, args): Promise<Result<null, DriveEditorPermissionsError>> =>
		runEditorDriveAccessUpdate(ctx, args).match(tupleOk, tupleErr)
});

export const retireEditorDriveAccess = internalAction({
	args: { editorTokenIdentifier: v.string() },
	handler: (ctx, args): Promise<Result<null, DriveEditorPermissionsError>> =>
		retireEditorDriveAccessStep(ctx, args).match(tupleOk, tupleErr)
});

export const retryPreviousEditorRemoval = action({
	args: { bookingId: v.id("bookings") },
	handler: (ctx, args): Promise<Result<null, RetryEditorAccessError>> =>
		safeTry(async function* () {
			yield* requirePermissionActions(ctx, "edit:sessions");
			const result = yield* retryFailedPreviousEditorRemoval(ctx, args);

			return ok(result);
		}).match(tupleOk, tupleErr)
});
