import type { UserIdentity } from "convex/server";
import { ok, ResultAsync, safeTry } from "neverthrow";
import { EDIT_WORK_STATUSES, type EditWorkStatus } from "#/domain/booking/edit-status";
import type { Doc, Id } from "#convex/_generated/dataModel";
import type { MutationCtx } from "#convex/_generated/server";
import type { Permission } from "#/lib/permissions";
import {
	saveDeliverablesEmailLock,
	loadEdit,
	patchEditStatus,
	saveDeliverablesEmailResult,
	authorizeEditDelivery,
	requireEditStatus,
	requireEditorIdentity,
	requireEligibleRevisionRounds,
	requireSessionEdit,
	type DeliverablesEmailRecipient,
	type DeliverablesEmailOutcome
} from "#convex/editor/lib/editDelivery";
import {
	getSessionStatusFromEdits,
	listEdits,
	loadSessionForCompletionRecheck,
	scheduleSessionCompletionRecheck
} from "#convex/editor/lib/edits";
import {
	requireDeliverablesEligibility,
	requireDeliverablesOwnership
} from "#convex/editor/lib/editorSessions";
import { saveSessionEditStatus } from "#convex/editor/services/sessionEditStatus";
import { listSessionRevisionRounds } from "#convex/revisions/lib/feedbackLinks";
import { listEditRevisionRounds } from "#convex/revisions/lib/submitRevision";
import { archiveSessionWhenFullyDone } from "#convex/sessions/services/archive";
import { getSessionFromDb } from "#convex/sessions/services/lookup";
import { getEditorByToken, requirePermission } from "#convex/shared/services/auth";

type EditIdentity = { bookingId: Id<"bookings">; editId: Id<"edits"> };

function loadSessionEdit(ctx: MutationCtx, session: Doc<"bookings">, editId: Id<"edits">) {
	return safeTry(async function* () {
		const edit = yield* loadEdit(ctx, editId);

		return ok(yield* requireSessionEdit(session, edit));
	});
}

export function loadEditAccess(ctx: MutationCtx, args: EditIdentity, permission: Permission) {
	return safeTry(async function* () {
		const identity = yield* requirePermission(ctx, permission);
		const session = yield* getSessionFromDb(ctx, args.bookingId);
		const access = yield* requireDeliverablesOwnership({ identity, session });
		yield* requireDeliverablesEligibility(access);

		const edit = yield* loadSessionEdit(ctx, session, args.editId);

		return ok({ identity, session, edit });
	});
}

export function authorizeAndLockDeliverablesEmail(
	ctx: MutationCtx,
	access: { identity: UserIdentity; session: Doc<"bookings">; edit: Doc<"edits"> },
	args: {
		recipient: DeliverablesEmailRecipient;
		lockId: string;
		revisionRoundIds?: ReadonlyArray<Id<"revisionRounds">>;
	}
) {
	return safeTry(async function* () {
		const [editor, allEditRounds] = yield* ResultAsync.combine([
			getEditorByToken(ctx, access.identity.tokenIdentifier),
			listEditRevisionRounds(ctx, access.edit._id)
		]);

		const { editorName, previousDeliveryAt, allowedStatuses } = yield* authorizeEditDelivery(
			editor,
			access,
			args.recipient,
			args.revisionRoundIds !== undefined
		);

		yield* requireEditStatus(access.edit, allowedStatuses);

		const { selectedRoundNumbers, hasRemainingRevisions } = yield* requireEligibleRevisionRounds({
			session: access.session,
			edit: access.edit,
			allEditRounds,
			revisionRoundIds: args.revisionRoundIds,
			recipient: args.recipient
		});

		yield* saveDeliverablesEmailLock(ctx, access.edit, args.lockId);

		return ok({ editorName, previousDeliveryAt, selectedRoundNumbers, hasRemainingRevisions });
	});
}

export function updateSessionStatusFromEdits(
	ctx: MutationCtx,
	session: Doc<"bookings">,
	now = Date.now()
) {
	return safeTry(async function* () {
		const [edits, rounds] = yield* ResultAsync.combine([
			listEdits(ctx, session._id),
			listSessionRevisionRounds(ctx, session._id)
		]);

		const { status, nextRecheckAt } = getSessionStatusFromEdits(session, edits, rounds, now);

		// Completing the session updates the editor's total and lets it leave the Inbox.
		yield* saveSessionEditStatus(ctx, session, status);
		yield* archiveSessionWhenFullyDone(ctx, status === "completed" ? session._id : null, now);
		yield* scheduleSessionCompletionRecheck(ctx, session._id, nextRecheckAt);

		return ok(null);
	});
}

export function getSessionForCompletionRecheck(ctx: MutationCtx, bookingId: Id<"bookings">) {
	return loadSessionForCompletionRecheck(ctx, bookingId);
}

export function saveEditingStatus(
	ctx: MutationCtx,
	access: { identity: UserIdentity; edit: Doc<"edits"> },
	status: EditWorkStatus
) {
	return safeTry(async function* () {
		yield* requireEditorIdentity(access.identity);
		yield* requireEditStatus(access.edit, EDIT_WORK_STATUSES);

		return ok(yield* patchEditStatus(ctx, access.edit, { status }));
	});
}

export function saveEditDeliverablesEmailResult(
	ctx: MutationCtx,
	session: Doc<"bookings">,
	args: {
		editId: Id<"edits">;
		lockId: string;
		recipient: DeliverablesEmailRecipient;
		revisionRoundIds?: ReadonlyArray<Id<"revisionRounds">>;
		outcome: DeliverablesEmailOutcome;
	}
) {
	return safeTry(async function* () {
		const edit = yield* loadSessionEdit(ctx, session, args.editId);
		const allEditRounds = yield* listEditRevisionRounds(ctx, edit._id);

		return ok(yield* saveDeliverablesEmailResult(ctx, edit, allEditRounds, args));
	});
}
