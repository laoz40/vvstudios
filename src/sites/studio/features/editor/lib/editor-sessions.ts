import type { FunctionReturnType } from "convex/server";
import { EDIT_WORK_STATUSES } from "#/domain/booking/edit-status";
import {
	getEditRevisionState,
	getRevisionAddonRule,
	getRevisionWindowEndsAt,
	isEditRevisionEligible
} from "#/domain/revisions/rules";
import { exhaustiveCheck } from "#/lib/result";
import { api } from "#convex/_generated/api";
import {
	getBookingDayDifference,
	getBookingStartTimestamp,
	getEditorEditDueAt
} from "#studio/lib/bookingdatetime";

export type EditorSession = FunctionReturnType<
	typeof api.sessions.admin.listEditorSessions
>["page"][number];

export type Edit = NonNullable<EditorSession["edits"]>[number];

export type RevisionRoundDot =
	| { kind: "not_requested"; roundNumber: number }
	| { kind: "requested"; roundNumber: number; dueAt: number; inStudioReview: boolean }
	| { kind: "delivered"; roundNumber: number; deliveredAt: number | null };

export type DeliverableRevisionRound = {
	_id: Edit["revisionRounds"][number]["_id"];
	roundNumber: number;
	feedbackCount: number;
	dueAt: number;
};

export type EditRevisionSummary = {
	dueAt: number | null;
	openRoundsCount: number;
	openRevisionWindowEndsAt: number | null;
	sentOpenRevisionWindowEndsAt: number | null;
	roundDots: RevisionRoundDot[] | null;
	requiresClipNumber: boolean;
};

export function getDeliverableRevisionRounds(
	edit: Edit,
	canSendToClient: boolean | undefined
): DeliverableRevisionRound[] {
	if (canSendToClient === undefined) return [];

	return edit.revisionRounds
		.filter(
			(round) =>
				round.status === "requested" && (canSendToClient || round.studioReviewRequestedAt === null)
		)
		.map((round) => ({
			_id: round._id,
			roundNumber: round.roundNumber,
			feedbackCount: round.feedbackRows.length,
			dueAt: getRoundDueAt(round)
		}));
}

export function getEditStatusActions({
	status,
	canManageEdits,
	canSendToClient,
	deliverableRoundsCount
}: {
	status: Edit["status"];
	canManageEdits: boolean;
	canSendToClient: boolean | undefined;
	deliverableRoundsCount: number;
}) {
	const stepIndex = EDIT_WORK_STATUSES.findIndex((step) => step === status);

	const canChangeStatus = canManageEdits && stepIndex >= 0;

	const canSend =
		canManageEdits &&
		(status === "uploading" ||
			(status === "review" && canSendToClient === true) ||
			(status === "revision_requested" && deliverableRoundsCount > 0));

	return {
		nextStatus: canChangeStatus ? EDIT_WORK_STATUSES.at(stepIndex + 1) : undefined,
		undoStatus: canChangeStatus && stepIndex > 0 ? EDIT_WORK_STATUSES.at(stepIndex - 1) : undefined,
		sendToClient: canSend ? canSendToClient : undefined
	};
}

function getRoundDueAt(round: Edit["revisionRounds"][number]) {
	return round.dueAt ?? getRevisionWindowEndsAt(round.requestedAt);
}

function summarizeOpenEditRounds(rounds: Edit["revisionRounds"]) {
	let openRoundsCount = 0;
	let earliestOpenRoundDueAt: number | null = null;

	for (const round of rounds) {
		if (round.status === "requested") {
			openRoundsCount += 1;
			const roundDueAt = getRoundDueAt(round);

			if (earliestOpenRoundDueAt === null || roundDueAt < earliestOpenRoundDueAt) {
				earliestOpenRoundDueAt = roundDueAt;
			}
		}
	}

	return { openRoundsCount, earliestOpenRoundDueAt };
}

function buildRoundDots(rounds: Edit["revisionRounds"], freeRounds: number): RevisionRoundDot[] {
	const totalSlots = Math.max(freeRounds, rounds.length);

	return Array.from({ length: totalSlots }, (_, index): RevisionRoundDot => {
		const round = rounds[index];

		if (round === undefined) {
			return { kind: "not_requested", roundNumber: index + 1 };
		}

		switch (round.status) {
			case "requested":
				return {
					kind: "requested",
					roundNumber: round.roundNumber,
					dueAt: getRoundDueAt(round),
					inStudioReview: round.studioReviewRequestedAt !== null
				};
			case "delivered":
				return {
					kind: "delivered",
					roundNumber: round.roundNumber,
					deliveredAt: round.deliveredAt
				};
			default:
				return exhaustiveCheck(round.status);
		}
	});
}

function resolveEditDueAt(
	status: Edit["status"],
	earliestOpenRoundDueAt: number | null,
	originalDueAt: number
) {
	if (status === "sent") {
		return null;
	}

	if (earliestOpenRoundDueAt !== null) {
		return earliestOpenRoundDueAt;
	}

	return originalDueAt;
}

function buildEditRevisionSummary(
	session: EditorSession,
	edit: Edit,
	originalDueAt: number,
	nowMs: number
): EditRevisionSummary {
	const rule = getRevisionAddonRule(edit.addOn);
	// `session.edits` is only populated by `listEditorSessions` when `editStatusScope === "edit"`.
	const isEligible = isEditRevisionEligible({ ...session, editStatusScope: "edit" }, edit);

	const { openRoundsCount, earliestOpenRoundDueAt } = summarizeOpenEditRounds(edit.revisionRounds);

	const revisionState = getEditRevisionState({
		addOn: edit.addOn,
		deliveredAt: edit.deliveredAt,
		revisionWindowEndsAt: edit.revisionWindowEndsAt,
		freeRoundsUsed: edit.freeRoundsUsed,
		paidRoundsUsed: edit.paidRoundsUsed,
		now: nowMs
	});

	const openRevisionWindowEndsAt =
		isEligible &&
		(revisionState.state.kind === "open_free" || revisionState.state.kind === "open_paid")
			? revisionState.state.windowEndsAt
			: null;

	const sentOpenRevisionWindowEndsAt =
		edit.status === "sent" && openRoundsCount === 0 ? openRevisionWindowEndsAt : null;

	return {
		dueAt: resolveEditDueAt(edit.status, earliestOpenRoundDueAt, originalDueAt),
		openRoundsCount,
		openRevisionWindowEndsAt,
		sentOpenRevisionWindowEndsAt,
		roundDots: isEligible ? buildRoundDots(edit.revisionRounds, rule.freeRounds) : null,
		requiresClipNumber: rule.requiresClipNumber
	};
}

function summarizePerEditSessionDue(
	session: EditorSession,
	edits: Edit[],
	originalDueAt: number,
	nowMs: number
) {
	let deliverablesDue = 0;
	let revisionsDue = 0;
	let nearestDueAt: number | null = null;
	let latestRevisionWindowEndsAt: number | null = null;
	const editSummaries = new Map<Edit["_id"], EditRevisionSummary>();

	for (const edit of edits) {
		const summary = buildEditRevisionSummary(session, edit, originalDueAt, nowMs);
		editSummaries.set(edit._id, summary);

		if (
			edit.status !== "sent" &&
			edit.status !== "revision_requested" &&
			summary.openRoundsCount === 0
		) {
			deliverablesDue += 1;
		}

		revisionsDue += summary.openRoundsCount;

		if (summary.dueAt !== null) {
			nearestDueAt = nearestDueAt === null ? summary.dueAt : Math.min(nearestDueAt, summary.dueAt);
		}

		if (summary.openRevisionWindowEndsAt !== null) {
			latestRevisionWindowEndsAt =
				latestRevisionWindowEndsAt === null
					? summary.openRevisionWindowEndsAt
					: Math.max(latestRevisionWindowEndsAt, summary.openRevisionWindowEndsAt);
		}
	}

	const hasUnfinishedWork = deliverablesDue > 0 || revisionsDue > 0;

	return {
		dueAt: nearestDueAt ?? originalDueAt,
		editsDue: deliverablesDue,
		revisionsDue,
		latestRevisionWindowEndsAt: hasUnfinishedWork ? null : latestRevisionWindowEndsAt,
		showDue: hasUnfinishedWork,
		editSummaries
	};
}

export function getEditorSessionDue(session: EditorSession, now = new Date()) {
	const startAt = getBookingStartTimestamp(session.date, session.time);
	const originalDueAt = getEditorEditDueAt(startAt, session.editorDueDate);
	const nowMs = now.getTime();

	if (session.edits !== undefined) {
		return summarizePerEditSessionDue(session, session.edits, originalDueAt, nowMs);
	}

	const sessionDay = getBookingDayDifference(session.date, now);

	const showDue =
		sessionDay !== null &&
		sessionDay < 0 &&
		(session.editStatus !== "review" || originalDueAt > nowMs);

	return {
		dueAt: originalDueAt,
		editsDue: undefined,
		revisionsDue: 0,
		latestRevisionWindowEndsAt: null,
		showDue,
		editSummaries: new Map<Edit["_id"], EditRevisionSummary>()
	};
}
