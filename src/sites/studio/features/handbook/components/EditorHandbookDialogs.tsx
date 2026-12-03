import { useState, type ReactNode } from "react";
import { ArrowRight, ExternalLink, FolderOpen, RotateCcw, Undo2 } from "lucide-react";
import { toast } from "sonner";
import BrandGoogleDriveIcon from "#/components/ui/brand-google-drive-icon";
import { Button } from "#/components/ui/button";
import { Checkbox } from "#/components/ui/checkbox";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle
} from "#/components/ui/dialog";
import { Field, FieldDescription } from "#/components/ui/field";
import { Label } from "#/components/ui/label";
import { TableCell, TableHead, TableRow } from "#/components/ui/table";
import { Textarea } from "#/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipTrigger } from "#/components/ui/tooltip";
import { formatRevisionShortDate } from "#/domain/revisions/rules";
import { FixedDataTable } from "#studio/components/FixedDataTable";
import { HandbookPreviewPointer } from "#studio/features/handbook/components/HandbookPreviewPointer";
import { formatNotesCount } from "#studio/features/revisions/lib/revision-errors";
import { EditStatusBadge } from "#studio/features/sessions/components/EditStatusBadge";
import {
	EditDueCell,
	OpenRevisionWindowIndicator
} from "#studio/features/sessions/components/SessionEditCells";
import { SessionEditsTableLayout } from "#studio/features/sessions/components/SessionEditsTableLayout";
import { SessionServiceCell } from "#studio/features/sessions/components/SessionServiceCell";
import { editStatuses } from "#studio/features/sessions/lib/edit-status-display";

export const SAMPLE_EDITOR_DUE_SOON_AT = Date.UTC(2026, 4, 14, 7, 0);

export const SAMPLE_EDITOR_DUE_LATER_AT = Date.UTC(2026, 4, 16, 7, 0);

const SAMPLE_EDITOR_WINDOW_ENDS_AT = Date.UTC(2026, 4, 21, 7, 0);

export const SAMPLE_ROUND_1_DELIVERED_AT = Date.UTC(2026, 4, 10, 4, 0);

export const SAMPLE_ROUND_2_DUE_AT = Date.UTC(2026, 4, 15, 2, 0);

export const SAMPLE_ROUND_3_DUE_AT = Date.UTC(2026, 4, 16, 2, 0);

export type MockDeliverableRevisionRound = {
	_id: string;
	roundNumber: number;
	dueAt: number;
	feedbackCount: number;
};

function DriveFolderLinkItem({
	label,
	description
}: {
	label: string;
	description: string | null;
}) {
	return (
		<div className="flex flex-col gap-1">
			<Button
				type="button"
				variant="outline"
				className="justify-start"
				onClick={() => toast.info(`Opens "${label}" in Google Drive.`)}>
				<FolderOpen
					data-icon="inline-start"
					aria-hidden
				/>
				{label}
				<ExternalLink
					data-icon="inline-end"
					aria-hidden
				/>
			</Button>
			{description === null ? null : (
				<p className="px-1 text-xs text-muted-foreground">{description}</p>
			)}
		</div>
	);
}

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
				<div className="flex flex-col gap-2">
					<DriveFolderLinkItem
						label="_Assets"
						description="The client may upload logos, brand guidelines, and other files they want in the edit."
					/>
					<DriveFolderLinkItem
						label="2026-05-12 - Alex Rivera"
						description={null}
					/>
					<div className="ml-3 flex flex-col gap-2 border-l pl-3">
						<DriveFolderLinkItem
							label="Raw Media (12 May)"
							description="Download the recorded footage from here."
						/>
						<DriveFolderLinkItem
							label="Deliverables (12 May)"
							description="Upload the edited files here."
						/>
					</div>
				</div>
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

function getDeliveryDescription({
	editLabel,
	sessionName,
	isRevisionDelivery,
	deliverableRounds
}: {
	editLabel: string;
	sessionName: string;
	isRevisionDelivery: boolean;
	deliverableRounds?: ReadonlyArray<MockDeliverableRevisionRound>;
}): ReactNode {
	if (!isRevisionDelivery) {
		return (
			<>
				Check that the finished files for <strong>{editLabel}</strong> are in the Deliverables
				folder for {sessionName}.
			</>
		);
	}

	if (deliverableRounds && deliverableRounds.length > 1) {
		return (
			<>
				Check that the revised files for <strong>{editLabel}</strong> are in the Deliverables folder
				for {sessionName}, then select the revisions included in this delivery.
			</>
		);
	}

	if (deliverableRounds?.[0]) {
		return (
			<>
				Check that the revised files for <strong>{editLabel}</strong> (
				<strong>Revision {deliverableRounds[0].roundNumber}</strong>) are in the Deliverables folder
				for {sessionName}.
			</>
		);
	}

	return (
		<>
			No open revisions remain to deliver for <strong>{editLabel}</strong>.
		</>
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
						{getDeliveryDescription({
							editLabel,
							sessionName,
							isRevisionDelivery,
							deliverableRounds
						})}
					</DialogDescription>
				</DialogHeader>

				{showRoundSelection ? (
					<div
						role="group"
						aria-label="Open revisions to deliver"
						className="flex flex-col gap-2">
						<p className="text-sm font-medium text-foreground">Open revisions to deliver</p>
						{deliverableRounds.map((round) => {
							const isSelected = selectedRoundIds.includes(round._id);

							return (
								<Label
									key={round._id}
									className="flex cursor-pointer items-center gap-3 rounded-lg border border-border bg-surface-subtle px-3 py-2.5 font-normal">
									<Checkbox
										checked={isSelected}
										onCheckedChange={(checked) =>
											setSelectedRoundIds((current) =>
												checked === true
													? [...current, round._id]
													: current.filter((id) => id !== round._id)
											)
										}
									/>
									<span className="flex flex-1 flex-col gap-0.5">
										<span className="text-sm font-medium text-foreground">
											Revision {round.roundNumber}
										</span>
										<span className="text-xs text-muted-foreground">
											{formatNotesCount(round.feedbackCount)} · Due{" "}
											{formatRevisionShortDate(round.dueAt)}
										</span>
									</span>
								</Label>
							);
						})}
						{hasNoSelectedRounds ? (
							<p className="text-sm text-destructive">Select at least one revision to deliver.</p>
						) : null}
					</div>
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

type DemoEditStep = "not_started" | "downloading" | "editing" | "uploading" | "sent";

const DEMO_WORKFLOW_STEPS: readonly DemoEditStep[] = [
	"not_started",
	"downloading",
	"editing",
	"uploading",
	"sent"
];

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
								{currentStatus === "sent" ? (
									<OpenRevisionWindowIndicator
										label="Complete Edit 1"
										windowEndsAt={SAMPLE_EDITOR_WINDOW_ENDS_AT}
									/>
								) : null}
								{undoStatus !== undefined || nextStatus !== undefined ? (
									<div className="flex items-center gap-1">
										{nextStatus !== undefined ? (
											<div className="relative inline-flex">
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
												<HandbookPreviewPointer />
											</div>
										) : null}
										{undoStatus !== undefined ? (
											<Button
												type="button"
												variant="ghost"
												size="icon-xs"
												className="text-muted-foreground"
												aria-label={`Back to ${editStatuses[undoStatus].label} for Complete Edit 1`}
												title={`Back to ${editStatuses[undoStatus].label}`}
												onClick={() => setStepIndex(stepIndex - 1)}>
												<Undo2 aria-hidden />
											</Button>
										) : null}
									</div>
								) : null}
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

			{currentStatus === "sent" ? (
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
			) : null}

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
						{ key: "service", colClassName: "w-48", header: "Service" },
						{ key: "drive", colClassName: "w-12", header: "Drive", headerClassName: "text-right" }
					]}>
					<TableRow className="bg-background hover:bg-background">
						<TableCell className="font-medium text-primary">2 Deliverables due</TableCell>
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
						<TableCell className="text-right">
							<div className="relative inline-flex">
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
								<HandbookPreviewPointer />
							</div>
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
					<TableCell>
						<SessionServiceCell
							duration="2h"
							session={{
								service: "Table Setup",
								addons: ["4K UHD Recording", "Complete Edit", "Handcrafted Clips"],
								completeEditQuantity: "1",
								handcraftedClipsQuantity: "2"
							}}
						/>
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
