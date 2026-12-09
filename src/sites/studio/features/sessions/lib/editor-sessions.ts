import type { FunctionReturnType } from "convex/server";
import { EDIT_WORK_STATUSES } from "#/domain/booking/edit-status";
import { api } from "#convex/_generated/api";
import {
	buildSessionEditRevisionSummaries,
	type EditRevisionSummary,
	type SessionEditWithRevisions
} from "#studio/features/sessions/lib/edit-revisions";
import { getBookingDayDifference } from "#studio/lib/bookingdatetime";
import { getBookingStartTimestamp, getEditorEditDueAt } from "#/domain/booking/editor-due";

export type EditorSession = FunctionReturnType<
	typeof api.sessions.admin.listEditorSessions
>["page"][number];

export type Edit = SessionEditWithRevisions;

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
		(status === "uploading" || (status === "revision_requested" && deliverableRoundsCount > 0));

	return {
		nextStatus: canChangeStatus ? EDIT_WORK_STATUSES.at(stepIndex + 1) : undefined,
		undoStatus: canChangeStatus && stepIndex > 0 ? EDIT_WORK_STATUSES.at(stepIndex - 1) : undefined,
		sendToClient: canSend ? canSendToClient : undefined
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
	const summaries = buildSessionEditRevisionSummaries(session, edits, originalDueAt, nowMs, false);
	const editSummaries = new Map(summaries.map(({ edit, summary }) => [edit._id, summary]));

	for (const { edit, summary } of summaries) {
		if (
			edit.status !== "sent" &&
			edit.status !== "review" &&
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

export function getEditorSessionDue(
	session: EditorSession,
	now: Temporal.Instant | number = Temporal.Now.instant()
) {
	const startAt = getBookingStartTimestamp(session.date, session.time);
	const originalDueAt = getEditorEditDueAt(startAt, session.editorDueDate);
	const nowMs = now instanceof Temporal.Instant ? now.epochMilliseconds : now;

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
