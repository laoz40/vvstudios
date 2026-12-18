import { useState } from "react";
import { Clock } from "lucide-react";
import { Button } from "#/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "#/components/ui/tooltip";
import { formatRevisionDeadline } from "#/domain/revisions/rules";
import { formatTimestampDateShort } from "#/domain/time/studio-time";
import { exhaustiveCheck } from "#/lib/result";
import { cn } from "#/lib/utils";
import { SubmittedRevisionsDialog } from "#studio/features/sessions/components/SubmittedRevisionsDialog";
import type {
	RevisionRoundDot,
	SessionEditWithRevisions
} from "#studio/features/sessions/lib/edit-revisions";
import { editStatuses } from "#studio/features/sessions/lib/edit-status-display";
import {
	formatEditorEditDueDateTime,
	formatEditorEditDueDateTimeSydney,
	formatEditorEditDueLabel
} from "#studio/lib/bookingdatetime";
import { getEditorEditDueSubtitleClassName } from "#studio/features/sessions/lib/editor-due-display";

function formatRoundDotTooltip(dot: RevisionRoundDot) {
	switch (dot.kind) {
		case "not_requested":
			return `Revision ${dot.roundNumber}: Not requested`;
		case "requested":
			return dot.inAdminReview
				? `Revision ${dot.roundNumber}: Admin review · Due ${formatEditorEditDueDateTimeSydney(dot.dueAt)}`
				: `Revision ${dot.roundNumber}: Requested · Due ${formatEditorEditDueDateTimeSydney(dot.dueAt)}`;
		case "delivered":
			return dot.deliveredAt !== null
				? `Revision ${dot.roundNumber}: Delivered · ${formatTimestampDateShort(dot.deliveredAt)}`
				: `Revision ${dot.roundNumber}: Delivered`;
		default:
			return exhaustiveCheck(dot);
	}
}

function getRoundDotClassName(dot: RevisionRoundDot) {
	switch (dot.kind) {
		case "not_requested":
			return "border border-muted-foreground/60 bg-transparent";
		case "requested":
			return dot.inAdminReview
				? editStatuses.review.segmentClassName
				: editStatuses.revision_requested.segmentClassName;
		case "delivered":
			return editStatuses.sent.segmentClassName;
		default:
			return exhaustiveCheck(dot);
	}
}

export function EditDueCell({
	dueAt,
	view,
	dateOnly = false,
	hideOverdueLabel = false,
	referenceDate
}: {
	dueAt: number | null;
	view: "edits" | "history";
	dateOnly?: boolean;
	hideOverdueLabel?: boolean;
	referenceDate?: Temporal.Instant;
}) {
	const [mountedAt] = useState(() => referenceDate ?? Temporal.Now.instant());
	const now = referenceDate ?? mountedAt;

	if (dueAt === null) {
		return <span className="text-muted-foreground">-</span>;
	}

	return (
		<Tooltip>
			<TooltipTrigger asChild>
				<button
					type="button"
					className="flex w-fit cursor-pointer flex-col gap-1 rounded-sm text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
					<span className="font-medium">
						{dateOnly ? formatTimestampDateShort(dueAt) : formatEditorEditDueDateTime(dueAt, now)}
					</span>
					{(!hideOverdueLabel || dueAt > now.epochMilliseconds) && (
						<span className={cn("text-sm", getEditorEditDueSubtitleClassName(dueAt, view, now))}>
							{formatEditorEditDueLabel(dueAt, now)}
						</span>
					)}
				</button>
			</TooltipTrigger>
			<TooltipContent>{formatEditorEditDueDateTimeSydney(dueAt)}</TooltipContent>
		</Tooltip>
	);
}

export function EditRevisionDots({
	dots,
	editLabel
}: {
	dots: RevisionRoundDot[] | null;
	editLabel: string;
}) {
	if (dots === null) {
		return <span className="text-muted-foreground">-</span>;
	}

	const summaryText = dots.map(formatRoundDotTooltip).join("; ");

	return (
		<Tooltip>
			<TooltipTrigger asChild>
				<button
					type="button"
					aria-label={`Client revisions for ${editLabel}: ${summaryText}`}
					className="inline-flex w-fit items-center gap-1.5 rounded-sm py-1 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
					{dots.map((dot) => (
						<span
							key={dot.roundNumber}
							aria-hidden
							className={cn("size-2.5 shrink-0 rounded-full", getRoundDotClassName(dot))}
						/>
					))}
				</button>
			</TooltipTrigger>
			<TooltipContent>
				<ul className="flex flex-col gap-0.5 text-left">
					{dots.map((dot) => (
						<li key={dot.roundNumber}>{formatRoundDotTooltip(dot)}</li>
					))}
				</ul>
			</TooltipContent>
		</Tooltip>
	);
}

export function EditFeedbackViewer({
	edit,
	requiresClipNumber,
	roundStatusVariant
}: {
	edit: SessionEditWithRevisions;
	requiresClipNumber: boolean;
	roundStatusVariant: "admin" | "editor";
}) {
	const [open, setOpen] = useState(false);

	if (edit.revisionRounds.length === 0) {
		return <span className="text-muted-foreground">-</span>;
	}

	const defaultExpandedRoundIds = edit.revisionRounds
		.filter(
			(round) =>
				round.status === "requested" &&
				(roundStatusVariant === "admin" || round.studioReviewRequestedAt === null)
		)
		.map((round) => round._id);

	const buttonLabel =
		edit.revisionRounds.length === 1 ? "View revision request" : "View revision requests";

	return (
		<SubmittedRevisionsDialog
			open={open}
			title={edit.label}
			rounds={edit.revisionRounds}
			requiresClipNumber={requiresClipNumber}
			defaultExpandedRoundIds={defaultExpandedRoundIds}
			roundStatusVariant={roundStatusVariant}
			trigger={
				<Button
					type="button"
					variant="outline"
					size="xs"
					aria-label={`${buttonLabel} for ${edit.label}`}>
					{buttonLabel}
				</Button>
			}
			onOpenChange={setOpen}
		/>
	);
}

export function OpenRevisionWindowIndicator({
	label,
	windowEndsAt
}: {
	label: string;
	windowEndsAt: number;
}) {
	const deadline = formatRevisionDeadline(windowEndsAt);

	return (
		<Tooltip>
			<TooltipTrigger asChild>
				<button
					type="button"
					aria-label={`Client may request revisions for ${label} until ${deadline}`}
					className="inline-flex shrink-0 items-center rounded-sm text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
					<Clock
						className="size-3.5"
						aria-hidden
					/>
				</button>
			</TooltipTrigger>
			<TooltipContent>Client may request revisions until {deadline}</TooltipContent>
		</Tooltip>
	);
}
