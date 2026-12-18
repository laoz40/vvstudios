import {
	Ban,
	Check,
	CalendarX2,
	Clock,
	ClockFading,
	MailWarning,
	CircleX,
	Download,
	MessageSquare,
	Pencil,
	Send,
	Upload,
	UserCheck,
	type LucideIcon
} from "lucide-react";
import { isQuantityTrackedAddon } from "#/domain/booking/addon-quantities";
import { EDIT_WORK_STATUSES } from "#/domain/booking/edit-status";
import type { Doc } from "#convex/_generated/dataModel";

import {
	buildSessionEditRevisionSummaries,
	type SessionEditWithRevisions,
	type SessionRevisionContext
} from "#studio/features/sessions/lib/edit-revisions";
import { getBookingStartTimestamp, getEditorEditDueAt } from "#/domain/booking/editor-due";
import { isUpcomingBooking } from "#studio/lib/bookingdatetime";

export const editStatuses = {
	not_started: {
		label: "Not started",
		className: "text-destructive",
		segmentClassName: "bg-destructive",
		icon: CircleX
	},
	downloading: {
		label: "Downloading",
		className: "text-primary",
		segmentClassName: "bg-primary",
		icon: Download
	},
	editing: {
		label: "Editing",
		className: "text-primary",
		segmentClassName: "bg-primary",
		icon: Pencil
	},
	uploading: {
		label: "Uploading",
		className: "text-primary",
		segmentClassName: "bg-primary",
		icon: Upload
	},
	review: {
		label: "Admin review",
		className: "text-admin-review",
		segmentClassName: "bg-admin-review",
		icon: UserCheck
	},
	revision_requested: {
		label: "Revision requested",
		className: "text-revision",
		segmentClassName: "bg-revision",
		icon: MessageSquare
	},
	sent: { label: "Sent", className: "text-green", segmentClassName: "bg-green", icon: Send }
} satisfies Record<
	Doc<"edits">["status"],
	{ label: string; className: string; segmentClassName: string; icon: LucideIcon }
>;

export function getEditWorkStep(status: Doc<"edits">["status"]) {
	const stepIndex = EDIT_WORK_STATUSES.findIndex((step) => step === status);

	return stepIndex === -1 ? EDIT_WORK_STATUSES.length + 1 : stepIndex + 1;
}

const EDIT_STATUS_OPTIONS = ["to_edit", "editing", "completed"] as const;

const NO_EDIT_STATUS_OPTIONS = ["to_edit", "uploading", "completed"] as const;

type DeliverableStatusAction =
	| (typeof EDIT_STATUS_OPTIONS)[number]
	| (typeof NO_EDIT_STATUS_OPTIONS)[number];

export function getDeliverableStatusOptions(
	addons: readonly string[]
): readonly DeliverableStatusAction[] {
	return addons.some(isQuantityTrackedAddon) ? EDIT_STATUS_OPTIONS : NO_EDIT_STATUS_OPTIONS;
}

export type DeliverableStatus = NonNullable<Doc<"bookings">["editStatus"]>;

type DeliverableDisplayStatus = DeliverableStatus | "unassigned";

type SessionStatus = Doc<"bookings">["status"];

export const sessionStatusLabelMap: Record<SessionStatus, string> = {
	abandoned: "Abandoned",
	confirmed: "Confirmed",
	cancelled: "Cancelled",
	email_failed: "Email failed",
	expired: "Expired",
	failed: "Calendar error or conflict",
	pending_payment: "Pending"
};

export const sessionStatusIconMap: Record<SessionStatus, LucideIcon> = {
	abandoned: Ban,
	confirmed: Check,
	cancelled: Ban,
	expired: ClockFading,
	email_failed: MailWarning,
	failed: CalendarX2,
	pending_payment: Clock
};

export const sessionStatusIconClassNameMap: Record<SessionStatus, string> = {
	abandoned: "size-5 text-muted-foreground",
	confirmed: "size-5 text-green",
	cancelled: "size-5 text-muted-foreground",
	expired: "size-5 text-muted-foreground",
	email_failed: "size-5 text-destructive",
	failed: "size-5 text-destructive",
	pending_payment: "size-5 text-primary"
};

export const deliverableStatusLabelMap: Record<DeliverableDisplayStatus, string> = {
	unassigned: "Unassigned",
	to_edit: "Not Started",
	downloading: editStatuses.downloading.label,
	editing: editStatuses.editing.label,
	uploading: editStatuses.uploading.label,
	review: "Review",
	completed: editStatuses.sent.label
};

export const deliverableStatusTabLabelMap: Record<DeliverableStatusAction, string> = {
	...deliverableStatusLabelMap,
	completed: "Deliver"
};

export const deliverableStatusBadgeClassNameMap: Record<DeliverableDisplayStatus, string> = {
	unassigned: "bg-destructive text-primary-foreground",
	to_edit: "bg-not-started text-primary-foreground",
	downloading: "bg-primary text-primary-foreground",
	editing: "bg-primary text-primary-foreground",
	uploading: "bg-primary text-primary-foreground",
	review: "bg-admin-review text-primary-foreground",
	completed: "bg-green text-primary-foreground"
};

export const deliverableStatusIconMap: Record<DeliverableStatusAction, LucideIcon> = {
	to_edit: CircleX,
	editing: Pencil,
	uploading: Upload,
	completed: Send
};

const primaryDeliverableStatusTabClassName =
	"hover:border-input hover:bg-input/30 hover:text-primary hover:shadow-sm focus-visible:text-primary disabled:opacity-100 data-[state=active]:text-primary dark:hover:text-primary dark:focus-visible:text-primary dark:data-[state=active]:text-primary";

export const deliverableStatusTabClassNameMap: Record<DeliverableStatusAction, string> = {
	to_edit:
		"hover:border-input hover:bg-input/30 hover:text-foreground hover:shadow-sm focus-visible:text-foreground disabled:opacity-100 data-[state=active]:text-foreground dark:hover:text-foreground dark:focus-visible:text-foreground dark:data-[state=active]:text-foreground",
	editing: primaryDeliverableStatusTabClassName,
	uploading: primaryDeliverableStatusTabClassName,
	completed:
		"hover:border-input hover:bg-input/30 hover:text-green hover:shadow-sm focus-visible:text-green disabled:opacity-100 data-[state=active]:text-green dark:hover:text-green dark:focus-visible:text-green dark:data-[state=active]:text-green"
};

export const deliverableStatusBadgeVariantMap: Record<
	DeliverableDisplayStatus,
	"default" | "destructive"
> = {
	unassigned: "destructive",
	to_edit: "default",
	downloading: "default",
	editing: "default",
	uploading: "default",
	review: "default",
	completed: "default"
};

export function getEditorDeliverableStatusLabel(status: DeliverableStatus) {
	if (status === "review") return editStatuses.sent.label;

	if (status === "to_edit") return editStatuses.not_started.label;

	return deliverableStatusLabelMap[status];
}

export function getEditorDeliverableBadgeStyles(status: DeliverableStatus) {
	if (status === "to_edit") {
		return { variant: "destructive" as const, className: "bg-destructive text-primary-foreground" };
	}

	const displayStatus = status === "review" ? "completed" : status;

	return {
		variant: deliverableStatusBadgeVariantMap[displayStatus],
		className: deliverableStatusBadgeClassNameMap[displayStatus]
	};
}

interface DeliverableStatusInput {
	editStatus?: Doc<"bookings">["editStatus"];
}

export function getDeliverableStatus(session: DeliverableStatusInput): DeliverableStatus {
	return session.editStatus ?? "to_edit";
}

interface DeliverableSessionInput {
	status: SessionStatus;
	date: Doc<"bookings">["date"];
	time: Doc<"bookings">["time"];
}

export function isDeliverableSession(session: DeliverableSessionInput, now = Date.now()) {
	if (session.status !== "confirmed" && session.status !== "email_failed") {
		return false;
	}

	return !isUpcomingBooking(session.date, session.time, now);
}

export interface AdminSessionEditsBadge {
	className: string;
	label: string;
}

interface AdminSessionEditsSummaryInput extends SessionRevisionContext {
	date: Doc<"bookings">["date"];
	time: Doc<"bookings">["time"];
	editorDueDate?: Doc<"bookings">["editorDueDate"];
}

export function summarizeAdminSessionEdits(
	session: AdminSessionEditsSummaryInput,
	edits: ReadonlyArray<SessionEditWithRevisions>,
	nowMs = Date.now()
) {
	const originalDueAt = getEditorEditDueAt(
		getBookingStartTimestamp(session.date, session.time),
		session.editorDueDate
	);

	const summaries = buildSessionEditRevisionSummaries(session, edits, originalDueAt, nowMs, true);
	const editSummaries = new Map(summaries.map(({ edit, summary }) => [edit._id, summary]));
	let toReviewCount = 0;
	let revisionsDue = 0;
	let sentCount = 0;
	let hasOpenRevisionWindow = false;

	for (const { edit, summary } of summaries) {
		if (summary.handedOffRoundsCount > 0) {
			toReviewCount += summary.handedOffRoundsCount;
		} else if (edit.status === "review") {
			toReviewCount += 1;
		}

		revisionsDue += summary.openRoundsCount;

		if (edit.status === "sent") {
			sentCount += 1;
		}

		if (summary.openRevisionWindowEndsAt !== null) {
			hasOpenRevisionWindow = true;
		}
	}

	if (toReviewCount > 0) {
		return {
			badge: {
				label: `${toReviewCount} to review`,
				className: deliverableStatusBadgeClassNameMap.review
			},
			editSummaries
		};
	}

	if (revisionsDue > 0) {
		return {
			badge: {
				label: `${revisionsDue} ${revisionsDue === 1 ? "Revision" : "Revisions"} due`,
				className: "bg-revision text-primary-foreground"
			},
			editSummaries
		};
	}

	if (sentCount === edits.length) {
		return {
			badge: {
				label: hasOpenRevisionWindow ? "Awaiting feedback" : "All sent",
				className: deliverableStatusBadgeClassNameMap.completed
			},
			editSummaries
		};
	}

	return {
		badge: {
			label: `${sentCount} of ${edits.length} sent`,
			className: "bg-primary text-primary-foreground"
		},
		editSummaries
	};
}
