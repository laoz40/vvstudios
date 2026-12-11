import { useState } from "react";
import { ChevronRight, Pencil } from "lucide-react";
import {
	EditDueCell,
	OpenRevisionWindowIndicator
} from "#studio/features/sessions/components/SessionEditCells";
import {
	isEditsRowClick,
	SessionEditsInsetRow
} from "#studio/features/sessions/components/SessionEditsInsetRow";
import { SessionServiceCell } from "#studio/features/sessions/components/SessionServiceCell";
import { editStatuses } from "#studio/features/sessions/lib/edit-status-display";
import { Button } from "#/components/ui/button";
import { TableCell, TableRow } from "#/components/ui/table";
import { cn } from "#/lib/utils";
import { EditorDeliverableStatusBadge } from "#studio/features/editor/components/EditorDeliverableStatusBadge";
import { SessionEditsTable } from "#studio/features/editor/components/SessionEditsTable";
import { EditorSessionNotesPreview } from "#studio/features/editor/components/EditorSessionNotesPreview";
import { EditorSessionDriveCell } from "#studio/features/editor/components/EditorSessionDriveCell";
import { SessionEditorNotesDialog } from "#studio/features/editor/components/SessionEditorNotesDialog";
import type {
	EditorSession,
	getEditorSessionDue
} from "#studio/features/sessions/lib/editor-sessions";
import {
	formatBookingDateMedium,
	formatBookingTimeLabel,
	isUpcomingBooking
} from "#studio/lib/bookingdatetime";
import { useNow } from "#studio/hooks/useNow";

type EditorSessionsView = "edits" | "history";

type EditorSessionDue = ReturnType<typeof getEditorSessionDue>;

function DeliverablesDueSummary({
	due,
	view
}: {
	due: EditorSessionDue;
	view: EditorSessionsView;
}) {
	const editsDue = due.editsDue ?? 0;
	const { revisionsDue } = due;
	const hasWorkDue = editsDue > 0 || revisionsDue > 0;

	if (!hasWorkDue) {
		return (
			<span className="text-muted-foreground">
				{view === "edits" ? "Awaiting feedback" : "All sent"}
			</span>
		);
	}

	return (
		<span className="flex flex-col leading-snug tabular-nums">
			{editsDue > 0 && (
				<span className="text-primary">
					{editsDue} {editsDue === 1 ? "Deliverable" : "Deliverables"} due
				</span>
			)}
			{revisionsDue > 0 && (
				<span className={editStatuses.revision_requested.className}>
					{revisionsDue} {revisionsDue === 1 ? "Revision" : "Revisions"} due
				</span>
			)}
		</span>
	);
}

function DeliverablesSummaryToggle({
	sessionName,
	due,
	view,
	jobsRowId,
	isExpanded,
	onToggle
}: {
	sessionName: string;
	due: EditorSessionDue;
	view: EditorSessionsView;
	jobsRowId: string;
	isExpanded: boolean;
	onToggle: () => void;
}) {
	return (
		<button
			type="button"
			className="-ml-2 inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-md px-2 py-1 text-left font-medium focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
			aria-expanded={isExpanded}
			aria-controls={jobsRowId}
			onClick={onToggle}>
			<ChevronRight
				data-expanded={isExpanded}
				className="size-4 shrink-0 transition-transform duration-200 ease-in data-[expanded=true]:rotate-90 motion-reduce:transition-none"
				aria-hidden
			/>
			<DeliverablesDueSummary
				due={due}
				view={view}
			/>
			<span className="sr-only">for {sessionName}</span>
		</button>
	);
}

function SessionDueCell({
	sessionName,
	due,
	view
}: {
	sessionName: string;
	due: EditorSessionDue;
	view: EditorSessionsView;
}) {
	if (due.showDue) {
		return (
			<EditDueCell
				dueAt={due.dueAt}
				view={view}
			/>
		);
	}

	if (view === "edits" && due.latestRevisionWindowEndsAt !== null) {
		return (
			<OpenRevisionWindowIndicator
				label={sessionName}
				windowEndsAt={due.latestRevisionWindowEndsAt}
			/>
		);
	}

	return <span className="text-muted-foreground">-</span>;
}

export function EditorSessionTableRow({
	columnCount,
	session,
	due,
	view
}: {
	columnCount: number;
	session: EditorSession;
	due: EditorSessionDue;
	view: EditorSessionsView;
}) {
	const [isEditorNotesOpen, setIsEditorNotesOpen] = useState(false);
	const [isDriveDialogOpen, setIsDriveDialogOpen] = useState(false);
	const [isExpanded, setIsExpanded] = useState(false);
	const jobsRowId = `edits-${session._id}`;
	const now = useNow();

	const isPastSession = !isUpcomingBooking(session.date, session.time, now);

	return (
		<>
			<TableRow
				data-expanded={isExpanded}
				className={cn(
					"bg-background hover:bg-background has-[+tr:last-child[data-session-edits]]:border-b-0 data-[expanded=true]:border-b-0 data-[expanded=true]:bg-muted/15 data-[expanded=true]:hover:bg-muted/15",
					due.editsDue !== undefined && "cursor-pointer"
				)}
				onClick={
					due.editsDue !== undefined
						? (event) => {
								if (isEditsRowClick(event)) setIsExpanded((expanded) => !expanded);
							}
						: undefined
				}>
				<TableCell className="py-4 text-left">
					{due.editsDue === undefined ? (
						<EditorDeliverableStatusBadge
							session={session}
							canManageDeliverables={isPastSession}
							onDownloadingStarted={() => setIsDriveDialogOpen(true)}
						/>
					) : (
						<DeliverablesSummaryToggle
							sessionName={session.name}
							due={due}
							view={view}
							jobsRowId={jobsRowId}
							isExpanded={isExpanded}
							onToggle={() => setIsExpanded((expanded) => !expanded)}
						/>
					)}
				</TableCell>
				<TableCell className="py-4">
					<SessionDueCell
						sessionName={session.name}
						due={due}
						view={view}
					/>
				</TableCell>
				<TableCell className="py-4">
					<div className="flex flex-col gap-1 whitespace-normal">
						<p className="font-medium">{session.name}</p>
						<p className="text-sm text-muted-foreground">{session.accountName}</p>
					</div>
				</TableCell>
				<TableCell className="py-4">
					<div className="flex flex-col gap-1 whitespace-normal">
						<p className="font-medium">{formatBookingDateMedium(session.date)}</p>
						<p className="text-sm text-muted-foreground">{formatBookingTimeLabel(session.time)}</p>
					</div>
				</TableCell>
				<TableCell className="py-4">
					<SessionServiceCell
						duration={session.duration}
						session={session}
					/>
				</TableCell>
				<TableCell className="py-4">
					<EditorSessionNotesPreview
						bookingName={session.name}
						label="Admin notes"
						notes={session.adminNotes}
					/>
				</TableCell>
				<TableCell className="py-4">
					<div className="flex min-w-0 items-center gap-1">
						{session.editorNotes?.trim() ? (
							<p className="min-w-0 truncate text-sm text-muted-foreground">
								{session.editorNotes.trim()}
							</p>
						) : null}
						<Button
							type="button"
							variant="ghost"
							size="icon-xs"
							className="shrink-0 text-muted-foreground"
							onClick={() => setIsEditorNotesOpen(true)}>
							<Pencil
								className="size-3.5"
								aria-hidden
							/>
							<span className="sr-only">
								{session.editorNotes?.trim() ? "Edit notes" : "Add notes"} for admin for{" "}
								{session.name}
							</span>
						</Button>
					</div>
				</TableCell>
				<TableCell className="py-4 text-right">
					<EditorSessionDriveCell
						session={session}
						isDriveDialogOpen={isDriveDialogOpen}
						onDriveDialogOpenChange={setIsDriveDialogOpen}
					/>
				</TableCell>
			</TableRow>
			{session.edits !== undefined && (
				<SessionEditsInsetRow
					id={jobsRowId}
					colSpan={columnCount}
					isExpanded={isExpanded}>
					<SessionEditsTable
						session={session}
						edits={session.edits}
						editSummaries={due.editSummaries}
						view={view}
						canManageEdits={isPastSession}
						onDownloadingStarted={() => setIsDriveDialogOpen(true)}
					/>
				</SessionEditsInsetRow>
			)}
			{isEditorNotesOpen ? (
				<SessionEditorNotesDialog
					bookingId={session._id}
					bookingName={session.name}
					savedNotes={session.editorNotes}
					open
					onOpenChange={setIsEditorNotesOpen}
				/>
			) : null}
		</>
	);
}
