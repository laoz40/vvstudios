import { EditDeliveryDescription } from "#studio/features/sessions/components/EditDeliveryDescription";
import type { DeliverableRevisionRound } from "#studio/features/sessions/lib/edit-revisions";
import { RevisionRoundSelectionFieldset } from "#studio/features/sessions/components/RevisionRoundSelectionFieldset";
import { useState } from "react";
import { ArrowRight, RotateCcw, Undo2 } from "lucide-react";
import { toast } from "sonner";
import BrandGoogleDriveIcon from "#/components/ui/brand-google-drive-icon";
import { Button } from "#/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle
} from "#/components/ui/dialog";
import { Field, FieldDescription } from "#/components/ui/field";
import { TableCell, TableHead, TableRow } from "#/components/ui/table";
import { Textarea } from "#/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipTrigger } from "#/components/ui/tooltip";
import { EDIT_WORK_STATUSES } from "#/domain/booking/edit-status";
import { FixedDataTable } from "#studio/components/FixedDataTable";
import {
	HandbookPreviewPointer,
	HandbookPreviewTarget
} from "#studio/features/handbook/components/HandbookPreviewPointer";
import { DriveFoldersGrid } from "#studio/features/sessions/components/DriveFoldersGrid";
import { EditStatusBadge } from "#studio/features/sessions/components/EditStatusBadge";
import {
	EditDueCell,
	OpenRevisionWindowIndicator
} from "#studio/features/sessions/components/SessionEditCells";
import { SessionEditsTableLayout } from "#studio/features/sessions/components/SessionEditsTableLayout";
import { SessionServiceCell } from "#studio/features/sessions/components/SessionServiceCell";
import { editStatuses } from "#studio/features/sessions/lib/edit-status-display";

export const SAMPLE_EDITOR_DUE_SOON_AT =
	Temporal.Instant.from("2026-05-14T07:00:00Z").epochMilliseconds;

export const SAMPLE_EDITOR_DUE_LATER_AT =
	Temporal.Instant.from("2026-05-16T07:00:00Z").epochMilliseconds;

const SAMPLE_EDITOR_WINDOW_ENDS_AT =
	Temporal.Instant.from("2026-05-21T07:00:00Z").epochMilliseconds;

export const SAMPLE_ROUND_1_DELIVERED_AT =
	Temporal.Instant.from("2026-05-10T04:00:00Z").epochMilliseconds;

export const SAMPLE_ROUND_2_DUE_AT =
	Temporal.Instant.from("2026-05-15T02:00:00Z").epochMilliseconds;

export const SAMPLE_ROUND_3_DUE_AT =
	Temporal.Instant.from("2026-05-16T02:00:00Z").epochMilliseconds;

export type MockDeliverableRevisionRound = Omit<DeliverableRevisionRound, "_id"> & { _id: string };

export function EditorMockDriveDialog({
	clientLabel = "Alex Rivera · Rivera Media",
	open,
	onOpenChange
}: {
	clientLabel?: string;
	open: boolean;
	onOpenChange: (open: boolean) => void;
}) {
	return (
		<Dialog
			open={open}
			onOpenChange={onOpenChange}>
			<DialogContent className="sm:max-w-xl">
				<DialogHeader>
					<DialogTitle>Google Drive folders</DialogTitle>
					<DialogDescription>Use these folders for {clientLabel}.</DialogDescription>
				</DialogHeader>
				<DriveFoldersGrid
					sessionStartAt={Temporal.Instant.from("2026-05-12T00:00:00Z").epochMilliseconds}
					targets={{
						rawMedia: {
							kind: "action",
							onClick: () => toast.info('Opens "Raw Media (12.5.26)" in Google Drive.')
						},
						assets: {
							kind: "action",
							onClick: () => toast.info('Opens "_Assets" in Google Drive.')
						},
						deliverables: {
							kind: "action",
							onClick: () => toast.info('Opens "Deliverables (12.5.26)" in Google Drive.')
						}
					}}
				/>
				<DialogFooter>
					<Button
						type="button"
						variant="outline"
						onClick={() => onOpenChange(false)}>
						Close
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}

export function EditorMockDeliveryDialog({
	editLabel,
	sessionName = "Alex Rivera",
	isRevisionDelivery = false,
	deliverableRounds,
	canSendToClient = true,
	open,
	onOpenChange,
	onSend
}: {
	editLabel: string;
	sessionName?: string;
	isRevisionDelivery?: boolean;
	deliverableRounds?: ReadonlyArray<MockDeliverableRevisionRound>;
	canSendToClient?: boolean;
	open: boolean;
	onOpenChange: (open: boolean) => void;
	onSend: (notes: string, selectedRoundIds: ReadonlyArray<string>) => void;
}) {
	const [notes, setNotes] = useState("");

	const [selectedRoundIds, setSelectedRoundIds] = useState<string[]>(
		() => deliverableRounds?.map((round) => round._id) ?? []
	);

	const showRoundSelection =
		isRevisionDelivery && deliverableRounds !== undefined && deliverableRounds.length > 1;

	const hasNoSelectedRounds = showRoundSelection && selectedRoundIds.length === 0;
	const sendLabel = isRevisionDelivery ? "Send revision" : "Send deliverables";

	return (
		<Dialog
			open={open}
			onOpenChange={onOpenChange}>
			<DialogContent className="sm:max-w-lg">
				<DialogHeader className="text-left">
					<DialogTitle>{isRevisionDelivery ? "Send revision?" : "Send deliverables?"}</DialogTitle>
					<DialogDescription>
						<EditDeliveryDescription
							label={editLabel}
							sessionName={sessionName}
							rounds={isRevisionDelivery ? (deliverableRounds ?? []) : undefined}
							showAdminReview={false}
						/>
					</DialogDescription>
				</DialogHeader>

				{showRoundSelection ? (
					<RevisionRoundSelectionFieldset
						deliverableRounds={deliverableRounds}
						selectedRoundIds={selectedRoundIds}
						hasNoSelectedRounds={hasNoSelectedRounds}
						isSending={false}
						onToggleRound={(roundId, checked) =>
							setSelectedRoundIds((current) =>
								checked ? [...current, roundId] : current.filter((id) => id !== roundId)
							)
						}
					/>
				) : null}

				{canSendToClient ? (
					<Field>
						<Textarea
							aria-label="Notes to the client (optional)"
							placeholder="Add a note for the customer (optional)..."
							value={notes}
							onChange={(event) => setNotes(event.target.value)}
						/>
						<FieldDescription className="text-primary">
							You&apos;re sending on behalf of VV Studios. Keep your message professional and
							consistent with the VV Studios brand.
						</FieldDescription>
					</Field>
				) : null}

				<DialogFooter>
					<Button
						type="button"
						variant="outline"
						onClick={() => onOpenChange(false)}>
						Cancel
					</Button>
					<Button
						type="button"
						disabled={hasNoSelectedRounds}
						onClick={() => {
							onSend(notes, selectedRoundIds);
							onOpenChange(false);
						}}>
						{sendLabel}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}

export const DEMO_WORKFLOW_STEPS = [...EDIT_WORK_STATUSES, "sent"] as const;

export function EditorWorkflowMock() {
	const [stepIndex, setStepIndex] = useState(0);
	const [deliverDialogOpen, setDeliverDialogOpen] = useState(false);

	const currentStatus = DEMO_WORKFLOW_STEPS[stepIndex] ?? "not_started";
	const nextStatus = DEMO_WORKFLOW_STEPS[stepIndex + 1];

	const undoStatus =
		stepIndex > 0 && currentStatus !== "sent" ? DEMO_WORKFLOW_STEPS[stepIndex - 1] : undefined;

	function handleAdvance() {
		if (nextStatus === undefined) return;

		if (nextStatus === "sent") {
			setDeliverDialogOpen(true);

			return;
		}

		setStepIndex(stepIndex + 1);
	}

	return (
		<div className="flex flex-col gap-3">
			<div className="overflow-x-auto">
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
								<EditStatusBadge status={currentStatus} />
								{currentStatus === "sent" && (
									<OpenRevisionWindowIndicator
										label="Complete Edit 1"
										windowEndsAt={SAMPLE_EDITOR_WINDOW_ENDS_AT}
									/>
								)}
								{(undoStatus !== undefined || nextStatus !== undefined) && (
									<div className="flex items-center gap-1">
										{nextStatus !== undefined && (
											<HandbookPreviewTarget>
												<Button
													type="button"
													variant="outline"
													size="xs"
													aria-label={
														nextStatus === "sent"
															? "Send deliverables for Complete Edit 1"
															: `Set to ${editStatuses[nextStatus].label} for Complete Edit 1`
													}
													title={
														nextStatus === "sent"
															? "Send deliverables"
															: `Set to ${editStatuses[nextStatus].label}`
													}
													onClick={handleAdvance}>
													{nextStatus === "sent" ? "Deliver" : "Next"}
													<ArrowRight aria-hidden />
												</Button>
											</HandbookPreviewTarget>
										)}
										{undoStatus !== undefined && (
											<Button
												type="button"
												variant="ghost"
												size="icon-xs"
												className="relative text-muted-foreground"
												aria-label={`Back to ${editStatuses[undoStatus].label} for Complete Edit 1`}
												title={`Back to ${editStatuses[undoStatus].label}`}
												onClick={() => setStepIndex(stepIndex - 1)}>
												<Undo2 aria-hidden />
												<HandbookPreviewPointer />
											</Button>
										)}
									</div>
								)}
							</div>
						</TableCell>
						<TableCell>
							<EditDueCell
								dueAt={currentStatus === "sent" ? null : SAMPLE_EDITOR_DUE_SOON_AT}
								view="edits"
							/>
						</TableCell>
						<TableCell className="text-muted-foreground">-</TableCell>
						<TableCell className="text-muted-foreground">-</TableCell>
					</TableRow>
				</SessionEditsTableLayout>
			</div>

			{currentStatus === "sent" && (
				<div className="flex justify-end">
					<Button
						type="button"
						variant="outline"
						size="xs"
						onClick={() => setStepIndex(0)}>
						<RotateCcw aria-hidden />
						Reset preview
					</Button>
				</div>
			)}

			<EditorMockDeliveryDialog
				editLabel="Complete Edit 1"
				open={deliverDialogOpen}
				onOpenChange={setDeliverDialogOpen}
				onSend={() => {
					setStepIndex(DEMO_WORKFLOW_STEPS.length - 1);
					toast.success("Complete Edit 1 sent.");
				}}
			/>
		</div>
	);
}

export function EditorDriveMock() {
	const [dialogOpen, setDialogOpen] = useState(false);

	return (
		<div className="flex flex-col gap-3">
			<section className="overflow-x-auto border-y">
				<FixedDataTable
					minWidthClassName="min-w-0"
					columns={[
						{ key: "deliverables", colClassName: "w-44", header: "Deliverables" },
						{ key: "customer", colClassName: "w-44", header: "Customer" },
						{ key: "session", colClassName: "w-28", header: "Session" },
						{ key: "service", colClassName: "w-48", header: "Services" },
						{ key: "drive", colClassName: "w-12", header: "Drive", headerClassName: "text-right" }
					]}>
					<TableRow className="bg-background hover:bg-background">
						<TableCell className="py-4 font-medium text-primary">2 Deliverables due</TableCell>
						<TableCell className="py-4">
							<div className="flex flex-col gap-1 whitespace-normal">
								<p className="font-medium">Alex Rivera</p>
								<p className="text-sm text-muted-foreground">Rivera Media</p>
							</div>
						</TableCell>
						<TableCell className="py-4">
							<div className="flex flex-col gap-1 whitespace-normal">
								<p className="font-medium">12 May 2026</p>
								<p className="text-sm text-muted-foreground">10:00 am</p>
							</div>
						</TableCell>
						<TableCell className="py-4">
							<SessionServiceCell
								duration="2h"
								session={{
									service: "Studio A",
									addons: ["Complete Edit", "Handcrafted Clips"],
									completeEditQuantity: "1",
									handcraftedClipsQuantity: "3"
								}}
							/>
						</TableCell>
						<TableCell className="py-4 text-right">
							<HandbookPreviewTarget>
								<Tooltip>
									<TooltipTrigger asChild>
										<Button
											type="button"
											variant="ghost"
											size="icon-sm"
											aria-label="Google Drive folders for Alex Rivera"
											onClick={() => setDialogOpen(true)}>
											<BrandGoogleDriveIcon
												size={16}
												aria-hidden
											/>
										</Button>
									</TooltipTrigger>
									<TooltipContent>Open Google Drive folders</TooltipContent>
								</Tooltip>
							</HandbookPreviewTarget>
						</TableCell>
					</TableRow>
				</FixedDataTable>
			</section>

			<EditorMockDriveDialog
				open={dialogOpen}
				onOpenChange={setDialogOpen}
			/>
		</div>
	);
}

export function EditorServicesMock() {
	return (
		<section className="overflow-x-auto border-y">
			<FixedDataTable
				minWidthClassName="min-w-0"
				columns={[
					{ key: "customer", colClassName: "w-44", header: "Customer" },
					{ key: "service", colClassName: "w-80", header: "Service & add-on badges" }
				]}>
				<TableRow className="bg-background hover:bg-background">
					<TableCell>
						<div className="flex flex-col gap-1 whitespace-normal">
							<p className="font-medium">Alex Rivera</p>
							<p className="text-sm text-muted-foreground">Rivera Media</p>
						</div>
					</TableCell>
					<TableCell className="relative">
						<SessionServiceCell
							duration="2h"
							session={{
								service: "Table Setup",
								addons: ["4K UHD Recording", "Complete Edit", "Handcrafted Clips"],
								completeEditQuantity: "1",
								handcraftedClipsQuantity: "2"
							}}
						/>
						<span className="pointer-events-none absolute bottom-2 left-36">
							<HandbookPreviewPointer />
						</span>
					</TableCell>
				</TableRow>
				<TableRow className="bg-background hover:bg-background">
					<TableCell>
						<div className="flex flex-col gap-1 whitespace-normal">
							<p className="font-medium">Jordan Lee</p>
							<p className="text-sm text-muted-foreground">Northside Podcast</p>
						</div>
					</TableCell>
					<TableCell>
						<SessionServiceCell
							duration="1h"
							session={{
								service: "Armchair Setup",
								addons: ["Remote Podcast", "Teleprompter", "Essential Edit", "Clip Volume Pack"],
								essentialEditQuantity: "1",
								clipsPackageQuantity: "1"
							}}
						/>
					</TableCell>
				</TableRow>
			</FixedDataTable>
		</section>
	);
}
