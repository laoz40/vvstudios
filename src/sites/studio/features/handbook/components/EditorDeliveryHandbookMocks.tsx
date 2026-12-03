import { useState } from "react";
import { ArrowRight, LoaderCircle, Pencil, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "#/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle
} from "#/components/ui/dialog";
import { Field, FieldDescription, FieldLabel } from "#/components/ui/field";
import { TableCell, TableHead, TableRow } from "#/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "#/components/ui/tabs";
import { Textarea } from "#/components/ui/textarea";
import { FixedDataTable } from "#studio/components/FixedDataTable";
import { EditorSessionNotesPreview } from "#studio/features/editor/components/EditorSessionNotesPreview";
import {
	EditorMockDeliveryDialog,
	SAMPLE_EDITOR_DUE_SOON_AT,
	SAMPLE_EDITOR_WINDOW_ENDS_AT,
	SAMPLE_ROUND_1_DELIVERED_AT,
	SAMPLE_ROUND_2_DUE_AT,
	SAMPLE_ROUND_3_DUE_AT,
	type MockDeliverableRevisionRound
} from "#studio/features/handbook/components/EditorHandbookDialogs";
import {
	SubmittedRevisionsDialog,
	type SubmittedRevisionRound
} from "#studio/features/revisions/components/SubmittedRevisionsDialog";
import { EditStatusBadge } from "#studio/features/sessions/components/EditStatusBadge";
import {
	EditDueCell,
	EditRevisionDots,
	OpenRevisionWindowIndicator
} from "#studio/features/sessions/components/SessionEditCells";
import { SessionEditsTableLayout } from "#studio/features/sessions/components/SessionEditsTableLayout";
import type { RevisionRoundDot } from "#studio/features/sessions/lib/edit-revisions";

export function EditorDeliveringMock() {
	const [deliveryMode, setDeliveryMode] = useState<"client" | "studio">("client");
	const [dialogOpen, setDialogOpen] = useState(false);
	const [isSent, setIsSent] = useState(false);

	return (
		<div className="flex flex-col gap-3">
			<div className="overflow-x-auto rounded-md border border-border bg-muted/25 px-3 pt-1 pb-2">
				<SessionEditsTableLayout
					sessionName="Alex Rivera"
					afterDue={
						<>
							<TableHead className="w-44">Client revisions</TableHead>
							<TableHead>Revision requests</TableHead>
						</>
					}>
					<TableRow>
						<TableCell className="font-medium whitespace-normal">Complete Edit 1</TableCell>
						<TableCell>
							<div className="flex items-center gap-3">
								<EditStatusBadge status={isSent ? "sent" : "uploading"} />
								{isSent && deliveryMode === "client" ? (
									<OpenRevisionWindowIndicator
										label="Complete Edit 1"
										windowEndsAt={SAMPLE_EDITOR_WINDOW_ENDS_AT}
									/>
								) : null}
								{!isSent ? (
									<Button
										type="button"
										variant="outline"
										size="xs"
										onClick={() => setDialogOpen(true)}>
										Deliver
										<ArrowRight aria-hidden />
									</Button>
								) : null}
							</div>
						</TableCell>
						<TableCell>
							<EditDueCell
								dueAt={isSent ? null : SAMPLE_EDITOR_DUE_SOON_AT}
								view="edits"
							/>
						</TableCell>
						<TableCell className="text-muted-foreground">-</TableCell>
						<TableCell className="text-muted-foreground">-</TableCell>
					</TableRow>
				</SessionEditsTableLayout>
			</div>

			<div className="flex flex-wrap items-center justify-between gap-2">
				<Tabs
					value={deliveryMode}
					onValueChange={(value) => {
						if (value === "client" || value === "studio") {
							setDeliveryMode(value);
							setIsSent(false);
						}
					}}>
					<TabsList className="h-8">
						<TabsTrigger
							value="client"
							className="text-xs">
							Direct to client
						</TabsTrigger>
						<TabsTrigger
							value="studio"
							className="text-xs">
							Studio review only
						</TabsTrigger>
					</TabsList>
				</Tabs>

				{isSent ? (
					<Button
						type="button"
						variant="outline"
						size="xs"
						onClick={() => setIsSent(false)}>
						<RotateCcw aria-hidden />
						Reset preview
					</Button>
				) : (
					<Button
						type="button"
						variant="outline"
						size="xs"
						onClick={() => setDialogOpen(true)}>
						Open delivery dialog
					</Button>
				)}
			</div>

			<EditorMockDeliveryDialog
				key={deliveryMode}
				editLabel="Complete Edit 1"
				canSendToClient={deliveryMode === "client"}
				open={dialogOpen}
				onOpenChange={setDialogOpen}
				onSend={() => {
					setIsSent(true);
					toast.success("Complete Edit 1 sent.");
				}}
			/>
		</div>
	);
}

const DEMO_DELIVERABLE_ROUNDS: MockDeliverableRevisionRound[] = [
	{
		_id: "handbook-rev-2",
		roundNumber: 2,
		dueAt: SAMPLE_ROUND_2_DUE_AT,
		feedbackCount: 2
	},
	{
		_id: "handbook-rev-3",
		roundNumber: 3,
		dueAt: SAMPLE_ROUND_3_DUE_AT,
		feedbackCount: 1
	}
];

export function EditorRevisionsMock() {
	const [requestsOpen, setRequestsOpen] = useState(false);
	const [deliverOpen, setDeliverOpen] = useState(false);
	const [deliveredRoundNumbers, setDeliveredRoundNumbers] = useState<number[]>([1]);

	const openDeliverableRounds = DEMO_DELIVERABLE_ROUNDS.filter(
		(round) => !deliveredRoundNumbers.includes(round.roundNumber)
	);

	const allDelivered = openDeliverableRounds.length === 0;

	const dots: RevisionRoundDot[] = [
		{ kind: "delivered", roundNumber: 1, deliveredAt: SAMPLE_ROUND_1_DELIVERED_AT },
		deliveredRoundNumbers.includes(2)
			? { kind: "delivered", roundNumber: 2, deliveredAt: SAMPLE_ROUND_2_DUE_AT }
			: { kind: "requested", roundNumber: 2, dueAt: SAMPLE_ROUND_2_DUE_AT, inAdminReview: false },
		deliveredRoundNumbers.includes(3)
			? { kind: "delivered", roundNumber: 3, deliveredAt: SAMPLE_ROUND_3_DUE_AT }
			: { kind: "requested", roundNumber: 3, dueAt: SAMPLE_ROUND_3_DUE_AT, inAdminReview: false }
	];

	const rounds: SubmittedRevisionRound[] = [
		{
			_id: "round-1",
			roundNumber: 1,
			status: "delivered",
			dueAt: null,
			deliveredAt: SAMPLE_ROUND_1_DELIVERED_AT,
			feedbackRows: [{ clipNumber: "1", timestamp: "00:18", note: "Tighten opening hook by 2s." }]
		},
		{
			_id: "round-2",
			roundNumber: 2,
			status: deliveredRoundNumbers.includes(2) ? "delivered" : "requested",
			dueAt: SAMPLE_ROUND_2_DUE_AT,
			deliveredAt: deliveredRoundNumbers.includes(2) ? SAMPLE_ROUND_2_DUE_AT : null,
			studioReviewRequestedAt: null,
			feedbackRows: [
				{ clipNumber: "2", timestamp: "04:12", note: "Trim the pause before the guest intro." },
				{ clipNumber: "2", timestamp: "18:45", note: 'Swap lower-third title to "Co-Founder".' }
			]
		},
		{
			_id: "round-3",
			roundNumber: 3,
			status: deliveredRoundNumbers.includes(3) ? "delivered" : "requested",
			dueAt: SAMPLE_ROUND_3_DUE_AT,
			deliveredAt: deliveredRoundNumbers.includes(3) ? SAMPLE_ROUND_3_DUE_AT : null,
			studioReviewRequestedAt: null,
			feedbackRows: [{ clipNumber: "3", timestamp: "00:42", note: "Boost music bed slightly." }]
		}
	];

	return (
		<div className="flex flex-col gap-3">
			<div className="overflow-x-auto rounded-md border border-border bg-muted/25 px-3 pt-1 pb-2">
				<SessionEditsTableLayout
					sessionName="Alex Rivera"
					afterDue={
						<>
							<TableHead className="w-44">Client revisions</TableHead>
							<TableHead>Revision requests</TableHead>
						</>
					}>
					<TableRow>
						<TableCell className="font-medium whitespace-normal">Handcrafted Clips</TableCell>
						<TableCell>
							<div className="flex items-center gap-3">
								<EditStatusBadge status={allDelivered ? "sent" : "revision_requested"} />
								{!allDelivered ? (
									<Button
										type="button"
										variant="outline"
										size="xs"
										onClick={() => setDeliverOpen(true)}>
										Deliver
										<ArrowRight aria-hidden />
									</Button>
								) : null}
							</div>
						</TableCell>
						<TableCell>
							<EditDueCell
								dueAt={openDeliverableRounds[0]?.dueAt ?? null}
								view="edits"
							/>
						</TableCell>
						<TableCell>
							<EditRevisionDots
								dots={dots}
								editLabel="Handcrafted Clips"
							/>
						</TableCell>
						<TableCell>
							<SubmittedRevisionsDialog
								open={requestsOpen}
								title="Handcrafted Clips"
								rounds={rounds}
								requiresClipNumber={true}
								defaultExpandedRoundIds={["round-2", "round-3"]}
								roundStatusVariant="editor"
								trigger={
									<Button
										type="button"
										variant="outline"
										size="xs">
										View revision requests
									</Button>
								}
								onOpenChange={setRequestsOpen}
							/>
						</TableCell>
					</TableRow>
				</SessionEditsTableLayout>
			</div>

			{deliveredRoundNumbers.length > 1 ? (
				<div className="flex justify-end">
					<Button
						type="button"
						variant="outline"
						size="xs"
						onClick={() => setDeliveredRoundNumbers([1])}>
						<RotateCcw aria-hidden />
						Reset preview
					</Button>
				</div>
			) : null}

			<EditorMockDeliveryDialog
				key={openDeliverableRounds.map((round) => round.roundNumber).join(",")}
				editLabel="Handcrafted Clips"
				isRevisionDelivery={true}
				deliverableRounds={openDeliverableRounds}
				canSendToClient={true}
				open={deliverOpen}
				onOpenChange={setDeliverOpen}
				onSend={(_notes, selectedRoundIds) => {
					const newlyDelivered = openDeliverableRounds.flatMap((round) =>
						selectedRoundIds.includes(round._id) ? [round.roundNumber] : []
					);

					setDeliveredRoundNumbers((current) => [...current, ...newlyDelivered]);
					toast.success("Revision sent.");
				}}
			/>
		</div>
	);
}

export function EditorNotesMock() {
	const [isEditingNote, setIsEditingNote] = useState(false);
	const [isSaving, setIsSaving] = useState(false);
	const [editorNote, setEditorNote] = useState("Mic 2 clipped briefly at 12:10, cleaned up");
	const [draftNote, setDraftNote] = useState(editorNote);

	function handleSaveNotes() {
		setIsSaving(true);
		window.setTimeout(() => {
			setEditorNote(draftNote.trim());
			setIsSaving(false);
			setIsEditingNote(false);
			toast.success("Editor notes saved.");
		}, 350);
	}

	return (
		<section className="overflow-x-auto border-y">
			<FixedDataTable
				minWidthClassName="min-w-0"
				columns={[
					{ key: "customer", colClassName: "w-44", header: "Customer" },
					{ key: "session", colClassName: "w-28", header: "Session" },
					{ key: "admin-notes", colClassName: "w-72", header: "Admin notes" },
					{ key: "editor-notes", colClassName: "w-72", header: "Editor notes" }
				]}>
				<TableRow className="bg-background hover:bg-background">
					<TableCell>
						<div className="flex flex-col gap-1 whitespace-normal">
							<p className="font-medium">Alex Rivera</p>
							<p className="text-sm text-muted-foreground">Rivera Media</p>
						</div>
					</TableCell>
					<TableCell>
						<div className="flex flex-col gap-1 whitespace-normal">
							<p className="font-medium">12 May 2026</p>
							<p className="text-sm text-muted-foreground">10:00 am</p>
						</div>
					</TableCell>
					<TableCell>
						<EditorSessionNotesPreview
							bookingName="Alex Rivera"
							label="Admin notes"
							notes="Client wants upbeat intro music, 16:9 YouTube master plus 3 vertical clips with captions in brand yellow."
						/>
					</TableCell>
					<TableCell>
						<div className="flex min-w-0 items-center gap-1">
							{editorNote ? (
								<p className="min-w-0 truncate text-sm text-muted-foreground">{editorNote}</p>
							) : null}
							<Button
								type="button"
								variant="ghost"
								size="icon-sm"
								className="size-5 shrink-0 text-muted-foreground"
								aria-label="Edit notes for admin for Alex Rivera"
								onClick={() => {
									setDraftNote(editorNote);
									setIsEditingNote(true);
								}}>
								<Pencil
									size={14}
									aria-hidden
								/>
							</Button>
						</div>
					</TableCell>
				</TableRow>
			</FixedDataTable>

			<Dialog
				open={isEditingNote}
				onOpenChange={(nextOpen) => {
					if (!isSaving) setIsEditingNote(nextOpen);
				}}>
				<DialogContent className="flex max-h-5/6 flex-col overflow-y-auto sm:max-w-3xl">
					<DialogHeader>
						<DialogTitle>Editor notes</DialogTitle>
						<DialogDescription>
							Share updates or context with the admin about editing Alex Rivera&apos;s session.
						</DialogDescription>
					</DialogHeader>
					<Field className="min-h-0 min-w-0">
						<FieldLabel htmlFor="handbook-session-editor-notes">Notes</FieldLabel>
						<Textarea
							id="handbook-session-editor-notes"
							className="field-sizing-fixed h-56 min-h-0 max-w-full min-w-0 resize-none overflow-y-auto whitespace-pre-wrap"
							placeholder="Write anything..."
							value={draftNote}
							disabled={isSaving}
							onChange={(event) => setDraftNote(event.target.value)}
						/>
						<FieldDescription>Saving new or changed notes emails the admin.</FieldDescription>
					</Field>
					<DialogFooter>
						<Button
							type="button"
							variant="outline"
							disabled={isSaving}
							onClick={() => setIsEditingNote(false)}>
							Cancel
						</Button>
						<Button
							type="button"
							disabled={isSaving}
							onClick={handleSaveNotes}>
							{isSaving ? (
								<LoaderCircle
									data-icon="inline-start"
									className="animate-spin"
								/>
							) : null}
							{isSaving ? "Saving" : "Save notes"}
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		</section>
	);
}
