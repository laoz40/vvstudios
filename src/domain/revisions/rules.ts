import {
	getEditingAddonQuantity,
	type BookingAddonQuantities,
	type QuantityTrackedAddon
} from "#/domain/booking/addon-quantities";
import type { BookingAddon } from "#/domain/booking/catalog";
import { exhaustiveCheck } from "#/lib/result";

import {
	getTimeZoneParts,
	resolveUtcMsForZonedParts,
	STUDIO_TIME_ZONE
} from "#/domain/time/studio-time";

const REVISION_TIME_ZONE = STUDIO_TIME_ZONE;

export const REVISION_WINDOW_BUSINESS_DAYS = 2;

export const PAID_REVISION_PRICE_AUD = 50;

export const MAX_PAID_REVISION_ROUNDS = 5;

const MAX_REVISION_ROWS = 50;

const MAX_REVISION_NOTE_LENGTH = 1000;

const MAX_REVISION_CLIP_NUMBER_LENGTH = 40;

export interface RevisionFeedbackRowInput {
	timestamp: string;
	note: string;
	clipNumber?: string;
}

export interface RevisionFeedbackRowFieldErrors {
	timestamp?: string;
	note?: string;
	clipNumber?: string;
}

const SINGLE_TIMESTAMP_PATTERN = /^(?:(\d{1,2}):([0-5]\d):([0-5]\d)|(\d{1,3}):([0-5]\d))$/;

function parseSingleTimestampSeconds(value: string): number | null {
	const match = SINGLE_TIMESTAMP_PATTERN.exec(value);

	if (match === null) {
		return null;
	}

	if (match[1] !== undefined && match[2] !== undefined && match[3] !== undefined) {
		return Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]);
	}

	if (match[4] !== undefined && match[5] !== undefined) {
		return Number(match[4]) * 60 + Number(match[5]);
	}

	return null;
}

function isValidRevisionTimestamp(raw: string): boolean {
	const trimmed = raw.trim();

	if (trimmed.length === 0) {
		return false;
	}

	const rangeParts = trimmed.split(/\s*[-–]\s*/);

	if (rangeParts.length === 1) {
		return parseSingleTimestampSeconds(trimmed) !== null;
	}

	if (rangeParts.length === 2 && rangeParts[0] !== undefined && rangeParts[1] !== undefined) {
		const start = parseSingleTimestampSeconds(rangeParts[0]);
		const end = parseSingleTimestampSeconds(rangeParts[1]);

		return start !== null && end !== null && end >= start;
	}

	return false;
}

export function validateRevisionFeedbackField(
	field: keyof RevisionFeedbackRowFieldErrors,
	rawValue: string,
	requiresClipNumber: boolean
): string | undefined {
	const value = rawValue.trim();

	switch (field) {
		case "timestamp":
			return isValidRevisionTimestamp(value)
				? undefined
				: "Use MM:SS, H:MM:SS, or a range like 01:23-01:45.";

		case "note":
			if (value.length === 0) {
				return "Describe the change needed.";
			}

			if (value.length > MAX_REVISION_NOTE_LENGTH) {
				return `Keep each note under ${MAX_REVISION_NOTE_LENGTH} characters.`;
			}

			return undefined;

		case "clipNumber":
			if (!requiresClipNumber) {
				return undefined;
			}

			if (value.length === 0) {
				return "Enter a clip number.";
			}

			if (value.length > MAX_REVISION_CLIP_NUMBER_LENGTH) {
				return `Keep clip numbers under ${MAX_REVISION_CLIP_NUMBER_LENGTH} characters.`;
			}

			return undefined;

		default:
			return exhaustiveCheck(field);
	}
}

function validateSingleRevisionRow(row: RevisionFeedbackRowInput, requiresClipNumber: boolean) {
	const errors: RevisionFeedbackRowFieldErrors = {};
	const timestamp = row.timestamp.trim();
	const note = row.note.trim();
	const clipNumber = row.clipNumber?.trim() ?? "";

	const timestampError = validateRevisionFeedbackField("timestamp", timestamp, requiresClipNumber);
	const noteError = validateRevisionFeedbackField("note", note, requiresClipNumber);

	const clipNumberError = validateRevisionFeedbackField(
		"clipNumber",
		clipNumber,
		requiresClipNumber
	);

	if (timestampError !== undefined) {
		errors.timestamp = timestampError;
	}

	if (noteError !== undefined) {
		errors.note = noteError;
	}

	if (clipNumberError !== undefined) {
		errors.clipNumber = clipNumberError;
	}

	const hasError =
		errors.timestamp !== undefined || errors.note !== undefined || errors.clipNumber !== undefined;

	return {
		errors,
		hasError,
		sanitized: requiresClipNumber ? { timestamp, note, clipNumber } : { timestamp, note }
	};
}

export function validateRevisionFeedbackRows(
	rows: ReadonlyArray<RevisionFeedbackRowInput>,
	requiresClipNumber: boolean
):
	| { ok: true; rows: RevisionFeedbackRowInput[] }
	| { ok: false; formError?: string; rowErrors: RevisionFeedbackRowFieldErrors[] } {
	if (rows.length === 0) {
		return { ok: false, formError: "Add at least one timestamped change.", rowErrors: [] };
	}

	if (rows.length > MAX_REVISION_ROWS) {
		return {
			ok: false,
			formError: `You can include up to ${MAX_REVISION_ROWS} notes per revision request.`,
			rowErrors: []
		};
	}

	const checked = rows.map((row) => validateSingleRevisionRow(row, requiresClipNumber));

	if (checked.some((item) => item.hasError)) {
		return { ok: false, rowErrors: checked.map((item) => item.errors) };
	}

	return { ok: true, rows: checked.map((item) => item.sanitized) };
}

export interface DeliverablesRevisionInfo {
	feedbackUrl: string;
	freeRounds: number;
	scopeSummary?: string;
	requiresClipNumber: boolean;
}

type RevisionChangeScope = "corrections_only" | "stylised_allowed";

type RevisionAddonRule = {
	readonly freeRounds: number;
	readonly scope: RevisionChangeScope;
	readonly scopeSummary: string;
	readonly requiresClipNumber: boolean;
};

export const REVISION_RULES_BY_ADDON = {
	"Essential Edit": {
		freeRounds: 1,
		scope: "corrections_only",
		scopeSummary: "Corrections to cuts, timing, and text errors",
		requiresClipNumber: false
	},
	"Clip Volume Pack": {
		freeRounds: 1,
		scope: "corrections_only",
		scopeSummary: "Corrections to cuts, timing, and text errors",
		requiresClipNumber: true
	},
	"Complete Edit": {
		freeRounds: 2,
		scope: "stylised_allowed",
		scopeSummary: "Stylised changes allowed",
		requiresClipNumber: false
	},
	"Handcrafted Clips": {
		freeRounds: 2,
		scope: "stylised_allowed",
		scopeSummary: "Stylised changes allowed",
		requiresClipNumber: true
	}
} as const satisfies Record<QuantityTrackedAddon, RevisionAddonRule>;

export function getRevisionAddonRule(addOn: QuantityTrackedAddon): RevisionAddonRule {
	return REVISION_RULES_BY_ADDON[addOn];
}

export function hasRemainingRevisions(
	addOn: QuantityTrackedAddon,
	freeRoundsUsed: number,
	paidRoundsUsed: number
) {
	const rule = getRevisionAddonRule(addOn);

	return freeRoundsUsed < rule.freeRounds || paidRoundsUsed < MAX_PAID_REVISION_ROUNDS;
}

export function isSessionRevisionEligible(session: {
	editStatusScope?: "session" | "edit";
	editDeliveryMode?: "studio_review_only";
}) {
	return session.editStatusScope === "edit" && session.editDeliveryMode !== "studio_review_only";
}

export function isEditPurchasedForSession(
	session: BookingAddonQuantities & { addons: readonly BookingAddon[] },
	edit: { addOn: QuantityTrackedAddon; addOnItemNumber: number }
) {
	return (
		session.addons.includes(edit.addOn) &&
		edit.addOnItemNumber <= getEditingAddonQuantity(edit.addOn, session, 1)
	);
}

export function isEditRevisionEligible(
	session: BookingAddonQuantities & {
		addons: readonly BookingAddon[];
		editStatusScope?: "session" | "edit";
		editDeliveryMode?: "studio_review_only";
	},
	edit: {
		addOn: QuantityTrackedAddon;
		addOnItemNumber: number;
		deliveredAt?: number;
		revisionWindowEndsAt?: number;
	}
) {
	if (!isSessionRevisionEligible(session) || !isEditPurchasedForSession(session, edit)) {
		return false;
	}

	// Deliveries made before client feedback links went live stay final even on resend.
	return !(edit.deliveredAt !== undefined && edit.revisionWindowEndsAt === undefined);
}

const revisionDeadlineFormatter = new Intl.DateTimeFormat("en-AU", {
	timeZone: REVISION_TIME_ZONE,
	weekday: "short",
	day: "numeric",
	month: "short",
	hour: "numeric",
	minute: "2-digit",
	hour12: true,
	timeZoneName: "short"
});

/**
 * Returns 11:59:59.999 pm Australia/Sydney on the Nth business day (Mon–Fri,
 * ignoring public holidays) after `deliveredAt`.
 */
export function getRevisionWindowEndsAt(
	deliveredAt: number,
	businessDays = REVISION_WINDOW_BUSINESS_DAYS
) {
	const { year, month, day } = getTimeZoneParts(deliveredAt, REVISION_TIME_ZONE);
	const cursor = new Date(Date.UTC(year, month - 1, day));
	let added = 0;

	while (added < businessDays) {
		cursor.setUTCDate(cursor.getUTCDate() + 1);
		const dayOfWeek = cursor.getUTCDay();

		if (dayOfWeek !== 0 && dayOfWeek !== 6) {
			added += 1;
		}
	}

	const endOfDaySecondMs = resolveUtcMsForZonedParts({
		year: cursor.getUTCFullYear(),
		month: cursor.getUTCMonth() + 1,
		day: cursor.getUTCDate(),
		hours: 23,
		minutes: 59,
		seconds: 59,
		timeZone: REVISION_TIME_ZONE
	});

	return endOfDaySecondMs + 999;
}

const revisionShortDateFormatter = new Intl.DateTimeFormat("en-AU", {
	timeZone: REVISION_TIME_ZONE,
	weekday: "short",
	day: "numeric",
	month: "short"
});

export function formatRevisionDeadline(windowEndsAt: number) {
	return revisionDeadlineFormatter.format(windowEndsAt);
}

export function formatRevisionShortDate(timestamp: number) {
	return revisionShortDateFormatter.format(timestamp);
}

function formatStaffRevisionRoundsLabel(roundNumbers: readonly number[]) {
	if (roundNumbers.length === 0) return "";

	if (roundNumbers.length === 1) return `Revision ${roundNumbers[0]}`;

	const leading = roundNumbers.slice(0, -1).join(", ");
	const last = roundNumbers.at(-1);

	return `Revisions ${leading} & ${last}`;
}

export function formatStaffReviewEditDescription(
	editLabel: string | undefined,
	revisionRoundNumbers: readonly number[] | undefined
) {
	if (editLabel === undefined) return undefined;

	if (revisionRoundNumbers === undefined || revisionRoundNumbers.length === 0) {
		return editLabel;
	}

	return `${editLabel} (${formatStaffRevisionRoundsLabel(revisionRoundNumbers)})`;
}

type EditRevisionClosedReason = "pre_rollout" | "window_expired" | "allowance_exhausted";

type EditRevisionState =
	| { kind: "not_delivered"; statusLabel: "Editing in progress" }
	| { kind: "open_free"; badge: "Free"; windowEndsAt: number; statusLabel: string }
	| { kind: "open_paid"; badge: "Paid"; windowEndsAt: number; statusLabel: string }
	| {
			kind: "closed";
			badge: "Closed";
			windowEndsAt: number | null;
			closedReason: EditRevisionClosedReason;
			statusLabel: "Closed";
	  };

export function getEditRevisionState(input: {
	addOn: QuantityTrackedAddon;
	deliveredAt: number | undefined;
	revisionWindowEndsAt: number | undefined;
	freeRoundsUsed: number;
	paidRoundsUsed: number;
	now: number;
}) {
	const rule = getRevisionAddonRule(input.addOn);
	const freeRoundsRemaining = Math.max(0, rule.freeRounds - input.freeRoundsUsed);
	const paidRoundsRemaining = Math.max(0, MAX_PAID_REVISION_ROUNDS - input.paidRoundsUsed);

	if (input.deliveredAt === undefined) {
		return {
			freeRoundsRemaining,
			paidRoundsRemaining,
			state: {
				kind: "not_delivered",
				statusLabel: "Editing in progress"
			} satisfies EditRevisionState
		};
	}

	const windowEndsAt = input.revisionWindowEndsAt ?? null;

	if (windowEndsAt === null) {
		return {
			freeRoundsRemaining,
			paidRoundsRemaining,
			state: {
				kind: "closed",
				badge: "Closed",
				windowEndsAt: null,
				closedReason: "pre_rollout",
				statusLabel: "Closed"
			} satisfies EditRevisionState
		};
	}

	if (input.now > windowEndsAt) {
		return {
			freeRoundsRemaining,
			paidRoundsRemaining,
			state: {
				kind: "closed",
				badge: "Closed",
				windowEndsAt,
				closedReason: "window_expired",
				statusLabel: "Closed"
			} satisfies EditRevisionState
		};
	}

	if (freeRoundsRemaining > 0) {
		return {
			freeRoundsRemaining,
			paidRoundsRemaining,
			state: {
				kind: "open_free",
				badge: "Free",
				windowEndsAt,
				statusLabel: `Request changes by ${formatRevisionDeadline(windowEndsAt)}`
			} satisfies EditRevisionState
		};
	}

	if (paidRoundsRemaining > 0) {
		return {
			freeRoundsRemaining,
			paidRoundsRemaining,
			state: {
				kind: "open_paid",
				badge: "Paid",
				windowEndsAt,
				statusLabel: `Request changes by ${formatRevisionDeadline(windowEndsAt)}`
			} satisfies EditRevisionState
		};
	}

	return {
		freeRoundsRemaining,
		paidRoundsRemaining,
		state: {
			kind: "closed",
			badge: "Closed",
			windowEndsAt,
			closedReason: "allowance_exhausted",
			statusLabel: "Closed"
		} satisfies EditRevisionState
	};
}

export function withFeedbackRowKeys<T extends RevisionFeedbackRowInput>(
	rows: ReadonlyArray<T>,
	prefix = ""
) {
	const counts = new Map<string, number>();

	return rows.map((row) => {
		const baseKey = `${prefix}:${row.clipNumber ?? ""}:${row.timestamp}:${row.note}`;
		const occurrence = (counts.get(baseKey) ?? 0) + 1;
		counts.set(baseKey, occurrence);

		return { key: `${baseKey}#${occurrence}`, row };
	});
}

export function formatNotesCount(count: number) {
	return count === 1 ? "1 note" : `${count} notes`;
}
