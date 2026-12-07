import type { PaginationOptions } from "convex/server";
import { err, ok, type ResultAsync } from "neverthrow";
import type { Doc, Id } from "#convex/_generated/dataModel";
import type { MutationCtx, QueryCtx } from "#convex/_generated/server";
import { okOrThrow } from "#convex/shared/lib/result";
import { listActiveEditorJobs } from "#convex/editor/lib/activeJobs";
import { isConfirmedSessionStatus } from "#convex/shared/lib/status";

export function assertEditorProfileFound(editor: Doc<"editorProfiles"> | null) {
	if (editor === null) {
		return err({ reason: "EDITOR_NOT_FOUND" as const });
	}

	return ok(editor);
}

const ASSIGNED_SESSION_LIMIT = 500;

type EditorWorkStatus = "assigned" | "editing" | "unassigned";

export function listEditorProfiles(
	ctx: QueryCtx,
	args: { isActive: boolean; paginationOpts: PaginationOptions }
) {
	return okOrThrow(
		ctx.db
			.query("editorProfiles")
			.withIndex("by_isActive", (query) => query.eq("isActive", args.isActive))
			.paginate(args.paginationOpts)
	);
}

function isCurrentAssignedSession(booking: Doc<"bookings">) {
	if (booking.editStatus === "completed") {
		return false;
	}

	return isConfirmedSessionStatus(booking.status);
}

export function getEditorWorkStatus(
	ctx: QueryCtx,
	tokenIdentifier: string
): ResultAsync<EditorWorkStatus, never> {
	return okOrThrow(
		ctx.db
			.query("bookings")
			.withIndex("by_assignedEditorTokenIdentifier_and_driveClientId", (query) =>
				query.eq("assignedEditorTokenIdentifier", tokenIdentifier)
			)
			.take(ASSIGNED_SESSION_LIMIT)
	).map(getEditorWorkStatusFromBookings);
}

export function getEditorWorkload(ctx: QueryCtx, tokenIdentifier: string) {
	return okOrThrow(
		ctx.db
			.query("bookings")
			.withIndex("by_assignedEditorTokenIdentifier_and_driveClientId", (query) =>
				query.eq("assignedEditorTokenIdentifier", tokenIdentifier)
			)
			.collect()
	).map((assignedBookings) => {
		return {
			workStatus: getEditorWorkStatusFromBookings(
				assignedBookings.slice(0, ASSIGNED_SESSION_LIMIT)
			),
			activeJobs: listActiveEditorJobs(assignedBookings, Date.now())
		};
	});
}

function getEditorWorkStatusFromBookings(bookings: Doc<"bookings">[]): EditorWorkStatus {
	let hasAssignedSession = false;

	for (const booking of bookings) {
		if (!isCurrentAssignedSession(booking)) continue;
		hasAssignedSession = true;

		if (
			booking.editStatus === "downloading" ||
			booking.editStatus === "editing" ||
			booking.editStatus === "uploading"
		)
			return "editing";
	}

	return hasAssignedSession ? "assigned" : "unassigned";
}

export function lookupEditorProfileByToken(ctx: MutationCtx, tokenIdentifier: string) {
	return okOrThrow(
		ctx.db
			.query("editorProfiles")
			.withIndex("by_tokenIdentifier", (query) => query.eq("tokenIdentifier", tokenIdentifier))
			.unique()
	);
}

export function patchEditorAccess(
	ctx: MutationCtx,
	editorId: Id<"editorProfiles">,
	isActive: boolean
) {
	return okOrThrow(ctx.db.patch("editorProfiles", editorId, { isActive }).then(() => null));
}

export function patchEditorNotes(ctx: MutationCtx, editorId: Id<"editorProfiles">, notes: string) {
	return okOrThrow(
		ctx.db.patch("editorProfiles", editorId, { notes: notes.trim() || undefined }).then(() => null)
	);
}

export function patchEditorDeliveryPermission(
	ctx: MutationCtx,
	editorId: Id<"editorProfiles">,
	canSendDeliverables: boolean
) {
	return okOrThrow(
		ctx.db.patch("editorProfiles", editorId, { canSendDeliverables }).then(() => null)
	);
}
