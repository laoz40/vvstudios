import { loadActiveJobRows } from "#convex/editor/lib/activeJobs";
import type { PaginationOptions } from "convex/server";
import { ok, ResultAsync, safeTry } from "neverthrow";
import type { Doc } from "#convex/_generated/dataModel";
import type { MutationCtx, QueryCtx } from "#convex/_generated/server";

import {
	assertEditorProfileFound,
	listEditorProfiles,
	getEditorWorkload,
	patchEditorAccess,
	patchEditorDeliveryPermission,
	patchEditorNotes
} from "#convex/editor/lib/editorAccess";
import { lookupEditorProfileByToken } from "#convex/shared/lib/editorProfiles";
import { patchBookingEditorAssignment } from "#convex/editor/lib/editorAssignments";
import {
	buildUnassignedBookingSearchPatch,
	loadBookingsForContractorAccessChange,
	selectIncompleteBookings,
	scheduleEditorDriveRetirement
} from "#convex/contractors/lib/contractorManagementSteps";

function combineEditorWorkStatuses(ctx: QueryCtx, editors: Doc<"editorProfiles">[]) {
	return ResultAsync.combine(
		editors.map((editor) =>
			getEditorWorkload(ctx, editor.tokenIdentifier).map(({ workStatus, activeJobs }) => ({
				tokenIdentifier: editor.tokenIdentifier,
				displayName: editor.displayName,
				email: editor.email,
				isActive: editor.isActive,
				canSendDeliverables: editor.canSendDeliverables ?? false,
				lastAssignedAt: editor.lastAssignedAt,
				notes: editor.notes,
				totalEdits: editor.totalEdits,
				workStatus,
				activeJobs: activeJobs.length
			}))
		)
	);
}

export function loadEditorActiveJobs(ctx: QueryCtx, tokenIdentifier: string, viewerToken: string) {
	return getEditorWorkload(ctx, tokenIdentifier).map(({ activeJobs }) =>
		loadActiveJobRows(ctx, activeJobs, viewerToken)
	);
}

export function loadContractorRoster(
	ctx: QueryCtx,
	args: { isActive: boolean; paginationOpts: PaginationOptions }
) {
	return safeTry(async function* () {
		const editors = yield* listEditorProfiles(ctx, args);
		const roster = yield* combineEditorWorkStatuses(ctx, editors.page);

		return ok({ ...editors, page: roster });
	});
}

function requireEditorProfileByToken(ctx: MutationCtx, tokenIdentifier: string) {
	return safeTry(async function* () {
		const editor = yield* lookupEditorProfileByToken(ctx, tokenIdentifier);
		const foundEditor = yield* assertEditorProfileFound(editor);

		return ok(foundEditor);
	});
}

function clearIncompleteBookingAssignment(ctx: MutationCtx, booking: Doc<"bookings">) {
	return safeTry(async function* () {
		const searchBlobPatch = yield* buildUnassignedBookingSearchPatch(ctx, booking);

		const updatedBooking = yield* patchBookingEditorAssignment(ctx, booking, {
			assignedEditorTokenIdentifier: undefined,
			searchBlobPatch
		});

		return ok(updatedBooking);
	});
}

function unassignIncompleteBookingRows(ctx: MutationCtx, bookings: Doc<"bookings">[]) {
	return safeTry(async function* () {
		yield* ResultAsync.combine(
			selectIncompleteBookings(bookings).map((booking) =>
				clearIncompleteBookingAssignment(ctx, booking)
			)
		);

		return ok(null);
	});
}

export function saveContractorAccess(
	ctx: MutationCtx,
	tokenIdentifier: string,
	isActive: boolean
): ResultAsync<null, { reason: "EDITOR_NOT_FOUND" }> {
	return safeTry(async function* () {
		const editor = yield* requireEditorProfileByToken(ctx, tokenIdentifier);
		yield* patchEditorAccess(ctx, editor._id, isActive);
		const result = yield* finishContractorAccessChange(ctx, tokenIdentifier, isActive);

		return ok(result);
	});
}

function finishContractorAccessChange(
	ctx: MutationCtx,
	tokenIdentifier: string,
	isActive: boolean
) {
	return safeTry(async function* () {
		const retiredBookings = yield* loadBookingsForContractorAccessChange(
			ctx,
			tokenIdentifier,
			isActive
		);

		yield* unassignIncompleteBookingRows(ctx, retiredBookings);
		const result = yield* scheduleEditorDriveRetirement(ctx, isActive ? null : tokenIdentifier);

		return ok(result);
	});
}

export function saveContractorNotes(ctx: MutationCtx, tokenIdentifier: string, notes: string) {
	return safeTry(async function* () {
		const editor = yield* requireEditorProfileByToken(ctx, tokenIdentifier);
		const result = yield* patchEditorNotes(ctx, editor._id, notes);

		return ok(result);
	});
}

export function saveContractorDeliveryPermission(
	ctx: MutationCtx,
	tokenIdentifier: string,
	canSendDeliverables: boolean
) {
	return safeTry(async function* () {
		const editor = yield* requireEditorProfileByToken(ctx, tokenIdentifier);

		return ok(yield* patchEditorDeliveryPermission(ctx, editor._id, canSendDeliverables));
	});
}
