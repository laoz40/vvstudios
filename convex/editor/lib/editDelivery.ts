import type { UserIdentity } from "convex/server";
import { err, errAsync, ok, ResultAsync, type Result } from "neverthrow";
import {
	getRevisionWindowEndsAt,
	hasRemainingRevisions,
	isEditRevisionEligible
} from "#/domain/revisions/rules";
import type { Doc, Id } from "#convex/_generated/dataModel";
import type { MutationCtx, QueryCtx } from "#convex/_generated/server";
import { isAdminIdentity } from "#convex/shared/lib/auth";
import { groupSubmittedRoundsByEdit } from "#convex/revisions/lib/feedbackSessionView";
import { okOrThrow } from "#convex/shared/lib/result";

export type DeliverablesEmailRecipient = "client" | "admin_review";

export type DeliverablesEmailOutcome =
	| { kind: "sent"; sentAt: number; revisionWindowEndsAt?: number }
	| { kind: "failed" };

export function buildDeliverablesEmailOutcome(
	sendResult: Result<null, unknown>,
	feedbackToken?: string
): DeliverablesEmailOutcome {
	if (sendResult.isErr()) {
		return { kind: "failed" };
	}

	const sentAt = Date.now();

	return {
		kind: "sent",
		sentAt,
		revisionWindowEndsAt: feedbackToken !== undefined ? getRevisionWindowEndsAt(sentAt) : undefined
	};
}

export type EditActionError =
	| { reason: "EDIT_NOT_FOUND" }
	| { reason: "INVALID_EDIT_STATUS" }
	| { reason: "INVALID_REVISION_ROUNDS" }
	| { reason: "EDIT_EMAIL_IN_PROGRESS" }
	| { reason: "EDIT_REQUIRED" };

const EMAIL_LOCK_DURATION_MS = 15 * 60 * 1000;

export function requireSessionLevelEditing(session: Doc<"bookings">) {
	return session.editStatusScope === "edit"
		? err({ reason: "EDIT_REQUIRED" as const })
		: ok(session);
}

export function loadEdit(ctx: QueryCtx, editId: Id<"edits">) {
	return okOrThrow(ctx.db.get("edits", editId));
}

export function requireSessionEdit(session: Doc<"bookings">, edit: Doc<"edits"> | null) {
	return edit !== null && edit.bookingId === session._id && session.editStatusScope === "edit"
		? ok(edit)
		: err({ reason: "EDIT_NOT_FOUND" as const });
}

export function requireEditorIdentity(identity: UserIdentity) {
	return isAdminIdentity(identity) ? err({ reason: "NOT_AUTHORIZED" as const }) : ok(identity);
}

function getAllowedEditorDeliveryStatuses(
	recipient: DeliverablesEmailRecipient,
	isRevisionDelivery: boolean
): Doc<"edits">["status"][] {
	if (isRevisionDelivery) {
		return recipient === "client" ? ["revision_requested", "review"] : ["revision_requested"];
	}

	return recipient === "client" ? ["uploading", "review"] : ["uploading"];
}

export function authorizeEditDelivery(
	editor: Doc<"editorProfiles"> | null,
	access: { identity: UserIdentity; session: Doc<"bookings">; edit: Doc<"edits"> },
	recipient: DeliverablesEmailRecipient,
	isRevisionDelivery: boolean
) {
	if (isAdminIdentity(access.identity)) {
		return recipient === "client"
			? ok({
					editorName: "",
					previousDeliveryAt: access.edit.deliveredAt,
					allowedStatuses: (isRevisionDelivery
						? ["revision_requested", "review"]
						: [
								"not_started",
								"downloading",
								"editing",
								"uploading",
								"review",
								"sent"
							]) satisfies Doc<"edits">["status"][]
				})
			: err({ reason: "NOT_AUTHORIZED" as const });
	}

	const canSendToClient =
		editor?.canSendDeliverables === true &&
		access.session.editDeliveryMode !== "studio_review_only";

	if (editor === null || canSendToClient !== (recipient === "client")) {
		return err({ reason: "NOT_AUTHORIZED" as const });
	}

	return ok({
		editorName: editor.displayName,
		previousDeliveryAt: undefined,
		allowedStatuses: getAllowedEditorDeliveryStatuses(recipient, isRevisionDelivery)
	});
}

function editHasRemainingRevisions(
	edit: { _id: Id<"edits">; addOn: Doc<"edits">["addOn"] },
	rounds: ReadonlyArray<Doc<"revisionRounds">>
) {
	const consumed = groupSubmittedRoundsByEdit(rounds).counts.get(edit._id) ?? { free: 0, paid: 0 };

	return hasRemainingRevisions(edit.addOn, consumed.free, consumed.paid);
}

export function requireEligibleRevisionRounds(input: {
	session: Doc<"bookings">;
	edit: Doc<"edits">;
	allEditRounds: ReadonlyArray<Doc<"revisionRounds">>;
	revisionRoundIds: ReadonlyArray<Id<"revisionRounds">> | undefined;
	recipient: DeliverablesEmailRecipient;
}) {
	const hasRemaining = editHasRemainingRevisions(input.edit, input.allEditRounds);

	if (input.revisionRoundIds === undefined) {
		if (input.allEditRounds.some((round) => round.status === "requested")) {
			return err({ reason: "INVALID_EDIT_STATUS" as const });
		}

		const selectedRoundNumbers: number[] = [];

		return ok({ selectedRoundNumbers, hasRemainingRevisions: hasRemaining });
	}

	if (
		!isEditRevisionEligible(input.session, input.edit) ||
		input.revisionRoundIds.length === 0 ||
		new Set(input.revisionRoundIds).size !== input.revisionRoundIds.length
	) {
		return err({ reason: "INVALID_REVISION_ROUNDS" as const });
	}

	const roundsById = new Map(input.allEditRounds.map((round) => [round._id, round] as const));
	const selectedRounds: Doc<"revisionRounds">[] = [];

	for (const roundId of input.revisionRoundIds) {
		const round = roundsById.get(roundId);

		if (
			round === undefined ||
			round.editId !== input.edit._id ||
			round.bookingId !== input.edit.bookingId ||
			round.status !== "requested"
		) {
			return err({ reason: "INVALID_REVISION_ROUNDS" as const });
		}

		if (input.recipient === "admin_review" && round.studioReviewRequestedAt !== undefined) {
			return err({ reason: "INVALID_REVISION_ROUNDS" as const });
		}

		selectedRounds.push(round);
	}

	selectedRounds.sort((a, b) => a.roundNumber - b.roundNumber);

	return ok({
		selectedRoundNumbers: selectedRounds.map((round) => round.roundNumber),
		hasRemainingRevisions: hasRemaining
	});
}

export function requireEditStatus(
	edit: Doc<"edits">,
	allowedStatuses: readonly Doc<"edits">["status"][] | undefined
) {
	if (edit.pendingEmail !== undefined && edit.pendingEmail.expiresAt > Date.now()) {
		return err({ reason: "EDIT_EMAIL_IN_PROGRESS" as const });
	}

	return allowedStatuses === undefined || allowedStatuses.includes(edit.status)
		? ok(edit)
		: err({ reason: "INVALID_EDIT_STATUS" as const });
}

export function saveDeliverablesEmailLock(ctx: MutationCtx, edit: Doc<"edits">, lockId: string) {
	return okOrThrow(
		ctx.db.patch("edits", edit._id, {
			pendingEmail: { id: lockId, expiresAt: Date.now() + EMAIL_LOCK_DURATION_MS }
		})
	);
}

export function patchEditStatus(
	ctx: MutationCtx,
	edit: Doc<"edits">,
	updates: {
		status: Doc<"edits">["status"];
		deliveredAt?: Doc<"edits">["deliveredAt"];
		revisionWindowEndsAt?: Doc<"edits">["revisionWindowEndsAt"];
	}
) {
	return okOrThrow(ctx.db.patch("edits", edit._id, { ...updates, pendingEmail: undefined }));
}

function getNextEditStatusAfterClientRevisionDelivery(
	remainingOpen: ReadonlyArray<Doc<"revisionRounds">>
): Doc<"edits">["status"] {
	if (remainingOpen.length === 0) return "sent";

	return remainingOpen.every((round) => round.studioReviewRequestedAt !== undefined)
		? "review"
		: "revision_requested";
}

export function saveDeliverablesEmailResult(
	ctx: MutationCtx,
	edit: Doc<"edits">,
	allEditRounds: ReadonlyArray<Doc<"revisionRounds">>,
	args: {
		lockId: string;
		recipient: DeliverablesEmailRecipient;
		revisionRoundIds?: ReadonlyArray<Id<"revisionRounds">>;
		outcome: DeliverablesEmailOutcome;
	}
) {
	// A send that outlasts its lock cannot overwrite a newer attempt's result.
	if (edit.pendingEmail?.id !== args.lockId) {
		return errAsync({ reason: "INVALID_EDIT_STATUS" as const });
	}

	if (args.outcome.kind === "failed") {
		return okOrThrow(ctx.db.patch("edits", edit._id, { pendingEmail: undefined }));
	}

	const { sentAt, revisionWindowEndsAt } = args.outcome;

	if (args.revisionRoundIds !== undefined && args.revisionRoundIds.length > 0) {
		const selectedIdSet = new Set(args.revisionRoundIds);

		const roundsToPatch = allEditRounds.filter(
			(round) => selectedIdSet.has(round._id) && round.status === "requested"
		);

		if (args.recipient === "client") {
			const remainingOpen = allEditRounds.filter(
				(round) => round.status === "requested" && !selectedIdSet.has(round._id)
			);

			const nextStatus = getNextEditStatusAfterClientRevisionDelivery(remainingOpen);

			return ResultAsync.combine([
				...roundsToPatch.map((round) =>
					okOrThrow(
						ctx.db.patch("revisionRounds", round._id, { status: "delivered", deliveredAt: sentAt })
					)
				),
				patchEditStatus(ctx, edit, {
					status: nextStatus,
					deliveredAt: sentAt,
					revisionWindowEndsAt: revisionWindowEndsAt ?? edit.revisionWindowEndsAt
				})
			]).map(() => undefined);
		}

		const remainingUnhandedOff = allEditRounds.filter(
			(round) =>
				round.status === "requested" &&
				!selectedIdSet.has(round._id) &&
				round.studioReviewRequestedAt === undefined
		);

		const nextStatus: Doc<"edits">["status"] =
			remainingUnhandedOff.length > 0 ? "revision_requested" : "review";

		return ResultAsync.combine([
			...roundsToPatch.map((round) =>
				okOrThrow(ctx.db.patch("revisionRounds", round._id, { studioReviewRequestedAt: sentAt }))
			),
			patchEditStatus(ctx, edit, { status: nextStatus })
		]).map(() => undefined);
	}

	if (edit.status === "revision_requested") {
		return okOrThrow(ctx.db.patch("edits", edit._id, { pendingEmail: undefined }));
	}

	return patchEditStatus(
		ctx,
		edit,
		args.recipient === "client"
			? {
					status: "sent",
					deliveredAt: sentAt,
					revisionWindowEndsAt: revisionWindowEndsAt ?? edit.revisionWindowEndsAt
				}
			: { status: "review" }
	);
}
