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
import type { EditorSession } from "#studio/features/editor/lib/editor-sessions";
import { RevisionRoundSelectionFieldset } from "#studio/features/sessions/components/RevisionRoundSelectionFieldset";
import {
	getActiveSelectedRoundIds,
	shouldShowRevisionRoundSelection,
	toggleSelectedRoundId,
	type DeliverableRevisionRound
} from "#studio/features/sessions/lib/edit-revisions";

function getDeliveryDialogTitle(isRevisionDelivery: boolean, canSendToClient: boolean) {
	if (isRevisionDelivery) {
		return canSendToClient ? "Send revision to client?" : "Send revision for review?";
	}

	return canSendToClient ? "Send deliverables to client?" : "Send deliverables for review?";
}

function DeliveryDialogDescription({
	sessionName,
	editLabel,
	isRevisionDelivery,
	deliverableRounds,
	canSendToClient
}: {
	sessionName: string;
	editLabel?: string;
	isRevisionDelivery: boolean;
	deliverableRounds?: ReadonlyArray<DeliverableRevisionRound>;
	canSendToClient: boolean;
}) {
	const reviewSuffix = canSendToClient ? null : <> This notifies the admin to review your work.</>;

	if (editLabel === undefined) {
		return <>Check every finished file is in the Deliverables folder.{reviewSuffix}</>;
	}

	if (isRevisionDelivery) {
		if (deliverableRounds !== undefined && deliverableRounds.length === 1 && deliverableRounds[0]) {
			return (
				<>
					Check that the revised files for <strong>{editLabel}</strong> (
					<strong>Revision {deliverableRounds[0].roundNumber}</strong>) are in the Deliverables
					folder for {sessionName}.{reviewSuffix}
				</>
			);
		}

		if (deliverableRounds !== undefined && deliverableRounds.length > 1) {
			return (
				<>
					Check that the revised files for <strong>{editLabel}</strong> are in the Deliverables
					folder for {sessionName}, then select the revisions included in this delivery.
					{reviewSuffix}
				</>
			);
		}

		return (
			<>
				No open revisions remain to deliver for <strong>{editLabel}</strong>.
			</>
		);
	}

	return (
		<>
			Check that the finished files for <strong>{editLabel}</strong> are in the Deliverables folder
			for {sessionName}.{reviewSuffix}
		</>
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
	const sendLabel = canSendToClient ? "Send to client" : "Send for review";

	return (
		<Dialog
			open={open}
			onOpenChange={(nextOpen) => {
				if (!isSending) onOpenChange(nextOpen);
			}}>
			<DialogContent className="sm:max-w-lg">
				<DialogHeader className="text-left">
					<DialogTitle>{getDeliveryDialogTitle(isRevisionDelivery, canSendToClient)}</DialogTitle>
					<DialogDescription>
						<DeliveryDialogDescription
							sessionName={session.name}
							editLabel={editLabel}
							isRevisionDelivery={isRevisionDelivery}
							deliverableRounds={deliverableRounds}
							canSendToClient={canSendToClient}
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
