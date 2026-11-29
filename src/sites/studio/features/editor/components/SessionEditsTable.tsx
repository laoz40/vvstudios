import { useState } from "react";
import { useAction, useMutation, useQuery } from "convex/react";
import { ArrowRight, Clock, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "#/components/ui/button";
import { TableCell, TableHead, TableRow } from "#/components/ui/table";
import { Tooltip, TooltipContent, TooltipTrigger } from "#/components/ui/tooltip";
import { cn } from "#/lib/utils";
import type { EditWorkStatus } from "#/domain/booking/edit-status";
import { formatRevisionDeadline } from "#/domain/revisions/rules";
import { hasPermission } from "#/lib/permissions";
import { exhaustiveCheck, tryCatch } from "#/lib/result";
import { api } from "#convex/_generated/api";
import { SessionEditsTableLayout } from "#studio/features/sessions/components/SessionEditsTableLayout";
import { EditStatusBadge } from "#studio/features/sessions/components/EditStatusBadge";
import { editStatuses } from "#studio/features/sessions/lib/edit-status-display";
import { EditorSendForReviewDialog } from "#studio/features/editor/components/EditorSendForReviewDialog";
import { deliverablesEmailErrorToast } from "#studio/features/editor/lib/deliverables-email-errors";
import {
	getDeliverableRevisionRounds,
	getEditStatusActions,
	type DeliverableRevisionRound,
	type Edit,
	type EditRevisionSummary,
	type EditorSession,
	type RevisionRoundDot
} from "#studio/features/editor/lib/editor-sessions";
import { SubmittedRevisionsDialog } from "#studio/features/revisions/components/SubmittedRevisionsDialog";
import {
	formatEditorEditDueDateTime,
	formatEditorEditDueDateTimeSydney,
	formatEditorEditDueLabel,
	formatShortMonthFullDate,
	getEditorEditDueSubtitleClassName
} from "#studio/lib/bookingdatetime";

type EditAction =
	| { kind: "idle" }
	| { kind: "updating" }
	| { kind: "confirming" | "sending"; toClient: boolean; isRevision: boolean };

function formatRoundDotTooltip(dot: RevisionRoundDot) {
	switch (dot.kind) {
		case "not_requested":
			return `Revision ${dot.roundNumber}: Not requested`;
		case "requested":
			return dot.inStudioReview
				? `Revision ${dot.roundNumber}: Studio review · Due ${formatEditorEditDueDateTimeSydney(dot.dueAt)}`
				: `Revision ${dot.roundNumber}: Requested · Due ${formatEditorEditDueDateTimeSydney(dot.dueAt)}`;
		case "delivered":
			return dot.deliveredAt !== null
				? `Revision ${dot.roundNumber}: Delivered · ${formatShortMonthFullDate(dot.deliveredAt)}`
				: `Revision ${dot.roundNumber}: Delivered`;
		default:
			return exhaustiveCheck(dot);
	}
}

function getRoundDotClassName(kind: RevisionRoundDot["kind"]) {
	switch (kind) {
		case "not_requested":
			return "border border-muted-foreground/60 bg-transparent";
		case "requested":
			return editStatuses.revision_requested.segmentClassName;
		case "delivered":
			return editStatuses.sent.segmentClassName;
		default:
			return exhaustiveCheck(kind);
	}
}

function EditFeedbackViewer({
	edit,
	requiresClipNumber
}: {
	edit: Edit;
	requiresClipNumber: boolean;
}) {
	const [open, setOpen] = useState(false);

	if (edit.revisionRounds.length === 0) {
		return <span className="text-muted-foreground">-</span>;
	}

	const defaultExpandedRoundIds = edit.revisionRounds
		.filter((round) => round.status === "requested")
		.map((round) => round._id);

	return (
		<SubmittedRevisionsDialog
			open={open}
			title={edit.label}
			rounds={edit.revisionRounds}
			requiresClipNumber={requiresClipNumber}
			defaultExpandedRoundIds={defaultExpandedRoundIds}
			roundStatusVariant="staff"
			trigger={
				<Button
					type="button"
					variant="outline"
					size="xs"
					aria-label={`View revisions for ${edit.label}`}>
					View revisions
				</Button>
			}
			onOpenChange={setOpen}
		/>
	);
}

function EditRevisionDots({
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
							className={cn("size-2.5 shrink-0 rounded-full", getRoundDotClassName(dot.kind))}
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

function OpenRevisionWindowIndicator({
	editLabel,
	windowEndsAt
}: {
	editLabel: string;
	windowEndsAt: number;
}) {
	const deadline = formatRevisionDeadline(windowEndsAt);

	return (
		<Tooltip>
			<TooltipTrigger asChild>
				<button
					type="button"
					aria-label={`Client can submit revisions for ${editLabel} until ${deadline}`}
					className="inline-flex shrink-0 items-center rounded-sm text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
					<Clock
						className="size-3.5"
						aria-hidden
					/>
				</button>
			</TooltipTrigger>
			<TooltipContent>Client can submit revisions until {deadline}</TooltipContent>
		</Tooltip>
	);
}

function EditStatusControl({
	session,
	edit,
	openWindowEndsAt,
	canManageEdits,
	canSendToClient,
	onDownloadingStarted
}: {
	session: EditorSession;
	edit: Edit;
	openWindowEndsAt: number | null;
	canManageEdits: boolean;
	canSendToClient: boolean | undefined;
	onDownloadingStarted: () => void;
}) {
	const updateEditStatus = useMutation(api.editor.editStatus.updateEditStatus);
	const sendEditToClient = useAction(api.editor.deliverablesEmail.sendEditToClient);
	const sendEditForStudioReview = useAction(api.editor.deliverablesEmail.sendEditForStudioReview);
	const [action, setAction] = useState<EditAction>({ kind: "idle" });

	const deliverableRounds = getDeliverableRevisionRounds(edit, canSendToClient);

	const { nextStatus, undoStatus, sendToClient } = getEditStatusActions({
		status: edit.status,
		canManageEdits,
		canSendToClient,
		deliverableRoundsCount: deliverableRounds.length
	});

	const sendLabel = sendToClient ? "Send to client" : "Send for review";

	const nextLabel =
		nextStatus === undefined ? sendLabel : `Set to ${editStatuses[nextStatus].label}`;

	const confirmation = "toClient" in action ? action : null;

	const args = { bookingId: session._id, editId: edit._id };

	async function updateStatus(status: EditWorkStatus) {
		setAction({ kind: "updating" });
		const [error] = await tryCatch(updateEditStatus({ ...args, status }));
		setAction({ kind: "idle" });

		if (error !== null) {
			toast.error("Unable to update this edit's status. Refresh and try again.");

			return;
		}

		if (status === "downloading" && edit.status === "not_started") onDownloadingStarted();
	}

	async function sendEdit(
		toClient: boolean,
		isRevision: boolean,
		notes: string,
		selectedRoundIds?: ReadonlyArray<DeliverableRevisionRound["_id"]>
	) {
		setAction({ kind: "sending", toClient, isRevision });
		const send = toClient ? sendEditToClient : sendEditForStudioReview;

		const [error] = await tryCatch(
			send({
				...args,
				notes: notes.trim() || undefined,
				revisionRoundIds: selectedRoundIds ? [...selectedRoundIds] : undefined
			})
		);

		if (error !== null) {
			setAction({ kind: "confirming", toClient, isRevision });
			toast.error(deliverablesEmailErrorToast(error.reason));

			return;
		}

		setAction({ kind: "idle" });

		if (selectedRoundIds !== undefined && selectedRoundIds.length > 0) {
			const selectedRounds = deliverableRounds.filter((round) =>
				selectedRoundIds.includes(round._id)
			);

			const revisionTarget =
				selectedRounds.length === 1 && selectedRounds[0] !== undefined
					? `Revision ${selectedRounds[0].roundNumber} for ${edit.label}`
					: `${selectedRoundIds.length} revisions for ${edit.label}`;

			toast.success(
				toClient
					? `${revisionTarget} sent to ${session.name}.`
					: `${revisionTarget} sent for review.`
			);

			return;
		}

		toast.success(
			toClient ? `${edit.label} sent to ${session.name}.` : `${edit.label} sent for review.`
		);
	}

	return (
		<div className="flex items-center gap-2">
			<EditStatusBadge
				status={edit.status}
				isUpdating={action.kind === "updating"}
			/>
			{openWindowEndsAt !== null ? (
				<OpenRevisionWindowIndicator
					editLabel={edit.label}
					windowEndsAt={openWindowEndsAt}
				/>
			) : null}
			{undoStatus !== undefined || nextStatus !== undefined || sendToClient !== undefined ? (
				<div className="flex items-center gap-1">
					{nextStatus !== undefined || sendToClient !== undefined ? (
						<Button
							type="button"
							variant="outline"
							size="xs"
							aria-label={`${nextLabel} for ${edit.label}`}
							title={nextLabel}
							disabled={action.kind !== "idle"}
							onClick={() => {
								if (nextStatus !== undefined) {
									void updateStatus(nextStatus);
								} else if (sendToClient !== undefined) {
									setAction({
										kind: "confirming",
										toClient: sendToClient,
										isRevision: deliverableRounds.length > 0
									});
								}
							}}>
							{nextStatus === undefined ? "Deliver" : "Next"}
							<ArrowRight aria-hidden />
						</Button>
					) : null}
					{undoStatus !== undefined ? (
						<Button
							type="button"
							variant="ghost"
							size="icon-xs"
							className="text-muted-foreground"
							aria-label={`Back to ${editStatuses[undoStatus].label} for ${edit.label}`}
							title={`Back to ${editStatuses[undoStatus].label}`}
							disabled={action.kind !== "idle"}
							onClick={() => void updateStatus(undoStatus)}>
							<Undo2 aria-hidden />
						</Button>
					) : null}
				</div>
			) : null}
			{confirmation !== null ? (
				<EditorSendForReviewDialog
					session={session}
					editLabel={edit.label}
					isRevisionDelivery={confirmation.isRevision}
					deliverableRounds={confirmation.isRevision ? deliverableRounds : undefined}
					canSendToClient={confirmation.toClient}
					isSending={confirmation.kind === "sending"}
					open
					onOpenChange={(open) => {
						if (!open) setAction({ kind: "idle" });
					}}
					onSend={(notes, selectedRoundIds) =>
						void sendEdit(confirmation.toClient, confirmation.isRevision, notes, selectedRoundIds)
					}
				/>
			) : null}
		</div>
	);
}

export function SessionEditsTable({
	session,
	edits,
	editSummaries,
	view,
	canManageEdits,
	onDownloadingStarted
}: {
	session: EditorSession;
	edits: Edit[];
	editSummaries: Map<Edit["_id"], EditRevisionSummary>;
	view: "edits" | "history";
	canManageEdits: boolean;
	onDownloadingStarted: () => void;
}) {
	const accessResult = useQuery(api.shared.auth.getCurrentUserAccess, {});
	const access = accessResult?.[1];

	const canSendToClient = access
		? session.editDeliveryMode !== "studio_review_only" &&
			hasPermission(access.permissions, "send:deliverables-email")
		: undefined;

	return (
		<SessionEditsTableLayout
			sessionName={session.name}
			afterDue={
				<>
					<TableHead className="w-44">Client revisions</TableHead>
					<TableHead>Client feedback</TableHead>
				</>
			}>
			{edits.map((edit) => {
				const summary = editSummaries.get(edit._id);
				const editDueAt = summary?.dueAt ?? null;

				return (
					<TableRow key={edit._id}>
						<TableCell className="font-medium whitespace-normal">{edit.label}</TableCell>
						<TableCell>
							<EditStatusControl
								session={session}
								edit={edit}
								openWindowEndsAt={summary?.sentOpenRevisionWindowEndsAt ?? null}
								canManageEdits={canManageEdits}
								canSendToClient={canSendToClient}
								onDownloadingStarted={onDownloadingStarted}
							/>
						</TableCell>
						<TableCell>
							{editDueAt === null ? (
								<span className="text-muted-foreground">-</span>
							) : (
								<Tooltip>
									<TooltipTrigger asChild>
										<div className="flex w-fit cursor-pointer flex-col gap-1">
											<p className="font-medium">{formatEditorEditDueDateTime(editDueAt)}</p>
											<p
												className={cn(
													"text-sm",
													getEditorEditDueSubtitleClassName(editDueAt, view)
												)}>
												{formatEditorEditDueLabel(editDueAt)}
											</p>
										</div>
									</TooltipTrigger>
									<TooltipContent>{formatEditorEditDueDateTimeSydney(editDueAt)}</TooltipContent>
								</Tooltip>
							)}
						</TableCell>
						<TableCell>
							<EditRevisionDots
								dots={summary?.roundDots ?? null}
								editLabel={edit.label}
							/>
						</TableCell>
						<TableCell>
							<EditFeedbackViewer
								edit={edit}
								requiresClipNumber={summary?.requiresClipNumber ?? false}
							/>
						</TableCell>
					</TableRow>
				);
			})}
		</SessionEditsTableLayout>
	);
}
