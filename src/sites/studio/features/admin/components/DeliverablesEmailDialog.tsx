import { ExternalLink, FolderOpen, LoaderCircle, X } from "lucide-react";
import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import { RadioGroup, RadioGroupItem } from "#/components/ui/radio-group";
import { Input } from "#/components/ui/input";
import {
	Dialog,
	DialogClose,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle
} from "#/components/ui/dialog";
import {
	Field,
	FieldDescription,
	FieldGroup,
	FieldLabel,
	FieldSet,
	FieldLegend
} from "#/components/ui/field";
import { Textarea } from "#/components/ui/textarea";
import { exhaustiveCheck } from "#/lib/result";
import { SessionCustomerSummary } from "#studio/features/admin/components/SessionCustomerSummary";
import { RevisionRoundSelectionFieldset } from "#studio/features/sessions/components/RevisionRoundSelectionFieldset";
import {
	getActiveSelectedRoundIds,
	shouldShowRevisionRoundSelection,
	type DeliverableRevisionRound
} from "#studio/features/sessions/lib/edit-revisions";
import { EDITOR_EDIT_DUE_DAYS_AFTER_SESSION } from "#studio/lib/bookingdatetime";
import type { Doc } from "#convex/_generated/dataModel";

type DeliverablesRecipient = { visibility: "shown"; email: string } | { visibility: "hidden" };

type SessionDeliveryOutcome = {
	kind: "session";
	markAsSentAfterSending: boolean;
	editorDueDate: string;
	onEditorDueDateChange: (date: string) => void;
	isStatusRepair: boolean;
	hasAssignedEditor: boolean;
	onMarkAsSentAfterSendingChange: (markAsSentAfterSending: boolean) => void;
};

type EditRevisionDeliveryOutcome = {
	kind: "edit_revision";
	label: string;
	deliverableRounds: ReadonlyArray<DeliverableRevisionRound>;
	selectedRoundIds: ReadonlyArray<DeliverableRevisionRound["_id"]>;
	onToggleRound: (roundId: DeliverableRevisionRound["_id"], checked: boolean) => void;
};

type DeliverablesOutcome =
	| SessionDeliveryOutcome
	| { kind: "edit"; label: string }
	| EditRevisionDeliveryOutcome;

type DeliverablesEmailDialogProps = {
	bookingId: Doc<"bookings">["_id"];
	bookingName: string;
	deliverablesFolderName: string;
	deliverablesFolderUrl: string | undefined;
	editorNotes: string;
	isFolderStatusLoading: boolean;
	isSending: boolean;
	outcome: DeliverablesOutcome;
	onEditorNotesChange: (editorNotes: string) => void;
	onOpenChange: (open: boolean) => void;
	onSend: () => void;
	open: boolean;
	recipient: DeliverablesRecipient;
};

function getDialogTitle(outcome: DeliverablesOutcome) {
	switch (outcome.kind) {
		case "session":
			return "Deliver deliverables";
		case "edit":
			return "Send deliverables?";
		case "edit_revision":
			return "Send revision?";
		default:
			return exhaustiveCheck(outcome);
	}
}

function DeliveryDialogDescription({ outcome }: { outcome: DeliverablesOutcome }) {
	switch (outcome.kind) {
		case "session":
			return null;
		case "edit":
			return (
				<DialogDescription>
					Check that the finished files for <strong>{outcome.label}</strong> are in the Deliverables
					folder.
				</DialogDescription>
			);
		case "edit_revision": {
			const singleRound =
				outcome.deliverableRounds.length === 1 ? outcome.deliverableRounds[0] : undefined;

			if (singleRound !== undefined) {
				return (
					<DialogDescription>
						Check that the revised files for <strong>{outcome.label}</strong> (
						<strong>Revision {singleRound.roundNumber}</strong>) are in the Deliverables folder.
						{singleRound.inAdminReview ? (
							<Badge className="ml-1.5 bg-admin-review align-middle text-primary-foreground">
								Admin review
							</Badge>
						) : null}
					</DialogDescription>
				);
			}

			if (outcome.deliverableRounds.length > 1) {
				return (
					<DialogDescription>
						Check that the revised files for <strong>{outcome.label}</strong> are in the
						Deliverables folder, then select the revisions included in this delivery.
					</DialogDescription>
				);
			}

			return (
				<DialogDescription>
					No open revisions remain to deliver for <strong>{outcome.label}</strong>.
				</DialogDescription>
			);
		}

		default:
			return exhaustiveCheck(outcome);
	}
}

function canSendOutcome(outcome: DeliverablesOutcome) {
	switch (outcome.kind) {
		case "edit":
			return true;
		case "edit_revision":
			return (
				getActiveSelectedRoundIds(outcome.deliverableRounds, outcome.selectedRoundIds).length > 0
			);
		case "session":
			return (
				outcome.markAsSentAfterSending ||
				(outcome.editorDueDate !== "" && outcome.hasAssignedEditor)
			);
		default:
			return exhaustiveCheck(outcome);
	}
}

export function DeliverablesEmailDialog({
	bookingId,
	bookingName,
	deliverablesFolderName,
	deliverablesFolderUrl,
	editorNotes,
	isFolderStatusLoading,
	isSending,
	onEditorNotesChange,
	outcome,
	onOpenChange,
	onSend,
	open,
	recipient
}: DeliverablesEmailDialogProps) {
	const isStatusRepair = outcome.kind === "session" && outcome.isStatusRepair;
	const sendButtonLabel = getSendButtonLabel(isSending, outcome);
	const canSend = deliverablesFolderUrl !== undefined && !isSending && canSendOutcome(outcome);

	const activeSelectedRoundIds =
		outcome.kind === "edit_revision"
			? getActiveSelectedRoundIds(outcome.deliverableRounds, outcome.selectedRoundIds)
			: [];

	const hasNoSelectedRounds =
		outcome.kind === "edit_revision" && activeSelectedRoundIds.length === 0;

	const showRoundSelection =
		outcome.kind === "edit_revision" &&
		shouldShowRevisionRoundSelection(outcome.deliverableRounds, activeSelectedRoundIds);

	return (
		<Dialog
			open={open}
			onOpenChange={(nextOpen) => {
				if (isSending && !nextOpen) {
					return;
				}

				onOpenChange(nextOpen);
			}}>
			<DialogContent
				className="max-h-[90dvh] overflow-y-auto sm:max-w-lg"
				onInteractOutside={(event) => {
					if (isSending) {
						event.preventDefault();
					}
				}}
				onEscapeKeyDown={(event) => {
					if (isSending) {
						event.preventDefault();
					}
				}}>
				<DialogClose asChild>
					<Button
						type="button"
						variant="ghost"
						size="icon-sm"
						className="absolute top-2 right-2"
						aria-label="Close deliverables email dialog"
						disabled={isSending}>
						<X />
					</Button>
				</DialogClose>

				<DialogHeader className="text-left">
					<DialogTitle>{getDialogTitle(outcome)}</DialogTitle>
					<DeliveryDialogDescription outcome={outcome} />
				</DialogHeader>

				{recipient.visibility === "shown" ? (
					<SessionCustomerSummary
						bookingName={bookingName}
						bookingEmail={recipient.email}
					/>
				) : null}

				<FieldGroup>
					{showRoundSelection ? (
						<RevisionRoundSelectionFieldset
							deliverableRounds={outcome.deliverableRounds}
							selectedRoundIds={outcome.selectedRoundIds}
							hasNoSelectedRounds={hasNoSelectedRounds}
							isSending={isSending}
							showAdminReviewBadge
							onToggleRound={outcome.onToggleRound}
						/>
					) : null}

					<Field>
						<FieldLabel>Deliverables folder</FieldLabel>
						{deliverablesFolderUrl ? (
							<Button
								variant="outline"
								className="w-full justify-start"
								asChild>
								<a
									href={deliverablesFolderUrl}
									target="_blank"
									rel="noreferrer">
									<FolderOpen
										data-icon="inline-start"
										aria-hidden
									/>
									{deliverablesFolderName}
									<ExternalLink
										data-icon="inline-end"
										aria-hidden
									/>
								</a>
							</Button>
						) : (
							<p className="text-sm text-muted-foreground">
								{isFolderStatusLoading
									? "Loading the Deliverables folder."
									: "This session has no Deliverables folder yet."}
							</p>
						)}
					</Field>

					<Field>
						<FieldLabel htmlFor={`deliverables-editor-notes-${bookingId}`}>
							Notes to the client (optional)
						</FieldLabel>
						<Textarea
							id={`deliverables-editor-notes-${bookingId}`}
							placeholder="Add any notes for the customer..."
							value={editorNotes}
							onChange={(event) => onEditorNotesChange(event.target.value)}
							disabled={isSending || isStatusRepair}
						/>
					</Field>

					{outcome.kind === "session" ? (
						<DeliveryOutcomeFields
							bookingId={bookingId}
							isSending={isSending}
							{...outcome}
						/>
					) : null}
				</FieldGroup>

				<DialogFooter>
					<Button
						type="button"
						variant="outline"
						onClick={() => onOpenChange(false)}
						disabled={isSending}>
						Cancel
					</Button>
					<Button
						type="button"
						onClick={onSend}
						disabled={!canSend}>
						{isSending ? <LoaderCircle className="size-4 animate-spin" /> : null}
						{sendButtonLabel}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}

function DeliveryOutcomeFields({
	bookingId,
	markAsSentAfterSending,
	onMarkAsSentAfterSendingChange,
	editorDueDate,
	onEditorDueDateChange,
	isSending,
	isStatusRepair,
	hasAssignedEditor
}: Omit<SessionDeliveryOutcome, "kind"> &
	Pick<DeliverablesEmailDialogProps, "bookingId" | "isSending">) {
	return (
		<>
			<FieldSet disabled={isSending || isStatusRepair}>
				<FieldLegend>After sending to the client</FieldLegend>
				<RadioGroup
					value={markAsSentAfterSending ? "sent" : "keep_editing"}
					onValueChange={(value) => onMarkAsSentAfterSendingChange(value === "sent")}
					disabled={isSending || isStatusRepair}>
					<Field orientation="horizontal">
						<RadioGroupItem
							value="sent"
							id={`deliverables-sent-${bookingId}`}
							aria-describedby={`deliverables-sent-help-${bookingId}`}
						/>
						<div className="flex flex-col gap-1">
							<FieldLabel htmlFor={`deliverables-sent-${bookingId}`}>Mark as sent</FieldLabel>
							<FieldDescription id={`deliverables-sent-help-${bookingId}`}>
								Send deliverables email to the client, and mark this session as &quot;Sent&quot;. No
								further editing is needed.
							</FieldDescription>
						</div>
					</Field>
					<Field orientation="horizontal">
						<RadioGroupItem
							value="keep_editing"
							id={`deliverables-keep-editing-${bookingId}`}
							disabled={!hasAssignedEditor}
							aria-describedby={`deliverables-keep-editing-help-${bookingId}`}
						/>
						<div className="flex flex-col gap-1">
							<FieldLabel htmlFor={`deliverables-keep-editing-${bookingId}`}>
								Keep editing another part
							</FieldLabel>
							<FieldDescription id={`deliverables-keep-editing-help-${bookingId}`}>
								Send deliverables email to the client, reset session to &quot;Not started&quot;,
								replace its due date, and send assignment email to the editor for the next part.
								{!hasAssignedEditor ? " Assign an editor first to use this option." : null}
							</FieldDescription>
						</div>
					</Field>
				</RadioGroup>
				{!markAsSentAfterSending ? (
					<Field>
						<FieldLabel htmlFor={`deliverables-due-date-${bookingId}`}>
							New editing due date
						</FieldLabel>
						<Input
							id={`deliverables-due-date-${bookingId}`}
							type="date"
							required
							value={editorDueDate}
							onChange={(event) => onEditorDueDateChange(event.target.value)}
							disabled={isSending || isStatusRepair}
							aria-describedby={`deliverables-due-date-help-${bookingId}`}
						/>
						<FieldDescription id={`deliverables-due-date-help-${bookingId}`}>
							Default is {EDITOR_EDIT_DUE_DAYS_AFTER_SESSION} days after assigning the next part.
						</FieldDescription>
					</Field>
				) : null}
			</FieldSet>
			{isStatusRepair ? (
				<FieldDescription>
					The client email has already been sent. Retry to finish updating the assignment. Your
					delivery option and due date are locked.
				</FieldDescription>
			) : null}
		</>
	);
}

function getSendButtonLabel(isSending: boolean, outcome: DeliverablesOutcome) {
	if (isSending) return "Sending";

	switch (outcome.kind) {
		case "edit":
			return "Send deliverables";
		case "edit_revision":
			return "Send revision";
		case "session":
			if (outcome.isStatusRepair) return "Retry assignment update";

			return outcome.markAsSentAfterSending ? "Send and mark as sent" : "Send and restart editing";
		default:
			return exhaustiveCheck(outcome);
	}
}
