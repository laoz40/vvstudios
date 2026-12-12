import { EditDeliveryDescription } from "#studio/features/sessions/components/EditDeliveryDescription";
import { useState } from "react";
import { LoaderCircle } from "lucide-react";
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
import { Textarea } from "#/components/ui/textarea";
import type { EditorSession } from "#studio/features/sessions/lib/editor-sessions";
import { RevisionRoundSelectionFieldset } from "#studio/features/sessions/components/RevisionRoundSelectionFieldset";
import {
	getActiveSelectedRoundIds,
	shouldShowRevisionRoundSelection,
	toggleSelectedRoundId,
	type DeliverableRevisionRound
} from "#studio/features/sessions/lib/edit-revisions";

function getDeliveryDialogTitle(isRevisionDelivery: boolean) {
	return isRevisionDelivery ? "Send revision?" : "Send deliverables?";
}

function EditorDeliveryDescription({
	editLabel,
	isRevisionDelivery,
	deliverableRounds,
	sessionName
}: {
	editLabel?: string;
	isRevisionDelivery: boolean;
	deliverableRounds?: ReadonlyArray<DeliverableRevisionRound>;
	sessionName: string;
}) {
	if (editLabel === undefined) return <>Check every finished file is in the Deliverables folder.</>;

	return (
		<EditDeliveryDescription
			label={editLabel}
			rounds={isRevisionDelivery ? (deliverableRounds ?? []) : undefined}
			sessionName={sessionName}
			showAdminReview={false}
		/>
	);
}

export function EditorSendForReviewDialog({
	session,
	editLabel,
	isRevisionDelivery = false,
	deliverableRounds,
	canSendToClient,
	isSending,
	open,
	onOpenChange,
	onSend
}: {
	session: EditorSession;
	editLabel?: string;
	isRevisionDelivery?: boolean;
	deliverableRounds?: ReadonlyArray<DeliverableRevisionRound>;
	canSendToClient: boolean;
	isSending: boolean;
	open: boolean;
	onOpenChange: (open: boolean) => void;
	onSend: (
		deliverablesClientNotes: string,
		selectedRoundIds?: ReadonlyArray<DeliverableRevisionRound["_id"]>
	) => void;
}) {
	const [notes, setNotes] = useState(
		editLabel === undefined ? (session.deliverablesClientNotes ?? "") : ""
	);

	const [selectedRoundIds, setSelectedRoundIds] = useState<DeliverableRevisionRound["_id"][]>(
		() => deliverableRounds?.map((round) => round._id) ?? []
	);

	const activeSelectedRoundIds = isRevisionDelivery
		? getActiveSelectedRoundIds(deliverableRounds ?? [], selectedRoundIds)
		: undefined;

	const hasNoSelectedRounds =
		activeSelectedRoundIds !== undefined && activeSelectedRoundIds.length === 0;

	const notesId = `send-for-review-notes-${session._id}`;
	const sendLabel = isRevisionDelivery ? "Send revision" : "Send deliverables";

	return (
		<Dialog
			open={open}
			onOpenChange={(nextOpen) => {
				if (!isSending) onOpenChange(nextOpen);
			}}>
			<DialogContent className="sm:max-w-lg">
				<DialogHeader className="text-left">
					<DialogTitle>{getDeliveryDialogTitle(isRevisionDelivery)}</DialogTitle>
					<DialogDescription>
						<EditorDeliveryDescription
							editLabel={editLabel}
							isRevisionDelivery={isRevisionDelivery}
							deliverableRounds={deliverableRounds}
							sessionName={session.name}
						/>
					</DialogDescription>
				</DialogHeader>

				{isRevisionDelivery &&
				deliverableRounds !== undefined &&
				shouldShowRevisionRoundSelection(deliverableRounds, activeSelectedRoundIds) ? (
					<RevisionRoundSelectionFieldset
						deliverableRounds={deliverableRounds}
						selectedRoundIds={selectedRoundIds}
						hasNoSelectedRounds={hasNoSelectedRounds}
						isSending={isSending}
						onToggleRound={(roundId, checked) =>
							setSelectedRoundIds((current) => toggleSelectedRoundId(current, roundId, checked))
						}
					/>
				) : null}

				{canSendToClient ? (
					<Field>
						<Textarea
							id={notesId}
							aria-describedby={`${notesId}-guidance`}
							aria-label="Notes to the client (optional)"
							placeholder="Add a note for the customer (optional)..."
							value={notes}
							onChange={(event) => setNotes(event.target.value)}
							disabled={isSending}
						/>
						<FieldDescription
							id={`${notesId}-guidance`}
							className="text-primary">
							You&apos;re sending on behalf of VV Studios. Keep your message professional and
							consistent with the VV Studios brand.
						</FieldDescription>
					</Field>
				) : null}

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
						onClick={() => onSend(notes, activeSelectedRoundIds)}
						disabled={isSending || hasNoSelectedRounds}>
						{isSending ? (
							<LoaderCircle
								className="animate-spin"
								aria-hidden
							/>
						) : null}
						{isSending ? "Sending" : sendLabel}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
