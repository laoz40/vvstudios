import type { FunctionReturnType } from "convex/server";
import type { BookingAddonQuantities } from "#/domain/booking/addon-quantities";
import type { Doc } from "#convex/_generated/dataModel";
import type { api } from "#convex/_generated/api";
import {
	getEditRevisionState,
	getRevisionAddonRule,
	getRevisionWindowEndsAt,
	isEditRevisionEligible
} from "#/domain/revisions/rules";
import { exhaustiveCheck } from "#/lib/result";

export type SessionEditWithRevisions = NonNullable<
	FunctionReturnType<typeof api.sessions.admin.listEditorSessions>["page"][number]["edits"]
>[number];

export interface SessionRevisionContext extends BookingAddonQuantities {
	addons: Doc<"bookings">["addons"];
	editDeliveryMode?: Doc<"bookings">["editDeliveryMode"];
}

export type RevisionRoundDot =
	| { kind: "not_requested"; roundNumber: number }
	| { kind: "requested"; roundNumber: number; dueAt: number; inAdminReview: boolean }
	| { kind: "delivered"; roundNumber: number; deliveredAt: number | null };

export interface DeliverableRevisionRound<
	RoundId extends string = SessionEditWithRevisions["revisionRounds"][number]["_id"]
> {
	_id: RoundId;
	roundNumber: number;
	feedbackCount: number;
	dueAt: number;
	inAdminReview: boolean;
}

export interface EditRevisionSummary {
	dueAt: number | null;
	openRoundsCount: number;
	handedOffRoundsCount: number;
	openRevisionWindowEndsAt: number | null;
	sentOpenRevisionWindowEndsAt: number | null;
	roundDots: RevisionRoundDot[] | null;
	requiresClipNumber: boolean;
}

function getRoundDueAt(round: SessionEditWithRevisions["revisionRounds"][number]) {
	return round.dueAt ?? getRevisionWindowEndsAt(round.requestedAt);
}

export function getDeliverableRevisionRounds(
	edit: SessionEditWithRevisions,
	includeHandedOff: boolean | undefined
): DeliverableRevisionRound[] {
	if (includeHandedOff === undefined) return [];

	return edit.revisionRounds
		.filter(
			(round) =>
				round.status === "requested" && (includeHandedOff || round.studioReviewRequestedAt === null)
		)
		.map((round) => ({
			_id: round._id,
			roundNumber: round.roundNumber,
			feedbackCount: round.feedbackRows.length,
			dueAt: getRoundDueAt(round),
			inAdminReview: round.studioReviewRequestedAt !== null
		}));
}

export function getInitialSelectedRevisionRoundIds(
	rounds: ReadonlyArray<DeliverableRevisionRound>
): DeliverableRevisionRound["_id"][] {
	const handedOff = rounds.filter((round) => round.inAdminReview);

	return (handedOff.length > 0 ? handedOff : rounds).map((round) => round._id);
}

export function toggleSelectedRoundId(
	current: ReadonlyArray<DeliverableRevisionRound["_id"]>,
	roundId: DeliverableRevisionRound["_id"],
	checked: boolean
): DeliverableRevisionRound["_id"][] {
	if (!checked) {
		return current.filter((id) => id !== roundId);
	}

	return current.includes(roundId) ? [...current] : [...current, roundId];
}

export function getActiveSelectedRoundIds(
	deliverableRounds: ReadonlyArray<DeliverableRevisionRound>,
	selectedRoundIds: ReadonlyArray<DeliverableRevisionRound["_id"]>
): DeliverableRevisionRound["_id"][] {
	return deliverableRounds.flatMap((round) =>
		selectedRoundIds.includes(round._id) ? [round._id] : []
	);
}

export function shouldShowRevisionRoundSelection(
	deliverableRounds: ReadonlyArray<DeliverableRevisionRound> | undefined,
	activeSelectedRoundIds: ReadonlyArray<DeliverableRevisionRound["_id"]> | undefined
) {
	if (deliverableRounds === undefined || activeSelectedRoundIds === undefined) return false;

	return (
		deliverableRounds.length > 1 ||
		(deliverableRounds.length === 1 && activeSelectedRoundIds.length === 0)
	);
}

export function formatRevisionDeliveryTarget(
	editLabel: string,
	deliverableRounds: ReadonlyArray<DeliverableRevisionRound>,
	selectedRoundIds: ReadonlyArray<DeliverableRevisionRound["_id"]>
) {
	const selectedRounds = deliverableRounds.filter((round) => selectedRoundIds.includes(round._id));

	if (selectedRounds.length === 1 && selectedRounds[0] !== undefined) {
		return `Revision ${selectedRounds[0].roundNumber} for ${editLabel}`;
	}

	return `${selectedRoundIds.length} revisions for ${editLabel}`;
}

function summarizeOpenEditRounds(
	rounds: SessionEditWithRevisions["revisionRounds"],
	showAdminReview: boolean
) {
	let openRoundsCount = 0;
	let handedOffRoundsCount = 0;
	let earliestOpenRoundDueAt: number | null = null;

	for (const round of rounds) {
		if (round.status !== "requested") continue;

		const isHandedOff = round.studioReviewRequestedAt !== null;

		if (isHandedOff && !showAdminReview) continue;

		openRoundsCount += 1;

		if (isHandedOff) {
			handedOffRoundsCount += 1;
		}

		const roundDueAt = getRoundDueAt(round);

		if (earliestOpenRoundDueAt === null || roundDueAt < earliestOpenRoundDueAt) {
			earliestOpenRoundDueAt = roundDueAt;
		}
	}

	return { openRoundsCount, handedOffRoundsCount, earliestOpenRoundDueAt };
}

function buildRoundDots(
	rounds: SessionEditWithRevisions["revisionRounds"],
	freeRounds: number,
	showAdminReview: boolean
): RevisionRoundDot[] {
	const totalSlots = Math.max(freeRounds, rounds.length);

	return Array.from({ length: totalSlots }, (_, index): RevisionRoundDot => {
		const round = rounds[index];

		if (round === undefined) {
			return { kind: "not_requested", roundNumber: index + 1 };
		}

		switch (round.status) {
			case "requested":
				if (!showAdminReview && round.studioReviewRequestedAt !== null) {
					return {
						kind: "delivered",
						roundNumber: round.roundNumber,
						deliveredAt: round.studioReviewRequestedAt
					};
				}

				return {
					kind: "requested",
					roundNumber: round.roundNumber,
					dueAt: getRoundDueAt(round),
					inAdminReview: round.studioReviewRequestedAt !== null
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
	status: SessionEditWithRevisions["status"],
	earliestOpenRoundDueAt: number | null,
	originalDueAt: number,
	showAdminReview: boolean
) {
	if (status === "sent" || (!showAdminReview && status === "review")) {
		return null;
	}

	if (earliestOpenRoundDueAt !== null) {
		return earliestOpenRoundDueAt;
	}

	return originalDueAt;
}

function buildEditRevisionSummary(
	session: SessionRevisionContext,
	edit: SessionEditWithRevisions,
	originalDueAt: number,
	nowMs: number,
	showAdminReview: boolean
): EditRevisionSummary {
	const rule = getRevisionAddonRule(edit.addOn);
	// `session.edits` is only populated when `editStatusScope === "edit"`.
	const isEligible = isEditRevisionEligible({ ...session, editStatusScope: "edit" }, edit);

	const { openRoundsCount, handedOffRoundsCount, earliestOpenRoundDueAt } = summarizeOpenEditRounds(
		edit.revisionRounds,
		showAdminReview
	);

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
		dueAt: resolveEditDueAt(edit.status, earliestOpenRoundDueAt, originalDueAt, showAdminReview),
		openRoundsCount,
		handedOffRoundsCount,
		openRevisionWindowEndsAt,
		sentOpenRevisionWindowEndsAt,
		roundDots: isEligible
			? buildRoundDots(edit.revisionRounds, rule.freeRounds, showAdminReview)
			: null,
		requiresClipNumber: rule.requiresClipNumber
	};
}

export function buildSessionEditRevisionSummaries(
	session: SessionRevisionContext,
	edits: ReadonlyArray<SessionEditWithRevisions>,
	originalDueAt: number,
	nowMs: number,
	showAdminReview: boolean
) {
	return edits.map((edit) => ({
		edit,
		summary: buildEditRevisionSummary(session, edit, originalDueAt, nowMs, showAdminReview)
	}));
}
