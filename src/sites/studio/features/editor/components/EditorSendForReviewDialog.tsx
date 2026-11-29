import { useState } from "react";
import { LoaderCircle } from "lucide-react";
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
import { Textarea } from "#/components/ui/textarea";
import { formatRevisionShortDate } from "#/domain/revisions/rules";
import type {
	DeliverableRevisionRound,
	EditorSession
} from "#studio/features/editor/lib/editor-sessions";
import { formatNotesCount } from "#studio/features/revisions/lib/revision-errors";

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

function RevisionRoundSelectionFieldset({
	deliverableRounds,
	selectedRoundIds,
	hasNoSelectedRounds,
	isSending,
	onToggleRound
}: {
	deliverableRounds: ReadonlyArray<DeliverableRevisionRound>;
	selectedRoundIds: ReadonlyArray<DeliverableRevisionRound["_id"]>;
	hasNoSelectedRounds: boolean;
	isSending: boolean;
	onToggleRound: (roundId: DeliverableRevisionRound["_id"], checked: boolean) => void;
}) {
	return (
		<fieldset
			className="flex flex-col gap-2"
			disabled={isSending}>
			<legend className="mb-1 text-sm font-medium text-foreground">
				Open revisions to deliver
			</legend>
			{deliverableRounds.map((round) => {
				const checkboxId = `deliver-round-${round._id}`;

				return (
					<Label
						key={round._id}
						htmlFor={checkboxId}
						className="flex cursor-pointer items-center gap-3 rounded-lg border border-border bg-surface-subtle px-3 py-2.5 font-normal">
						<Checkbox
							id={checkboxId}
							checked={selectedRoundIds.includes(round._id)}
							onCheckedChange={(checked) => onToggleRound(round._id, checked === true)}
						/>
						<div className="flex flex-col gap-0.5">
							<span className="text-sm font-medium text-foreground">
								Revision {round.roundNumber}
							</span>
							<span className="text-xs text-muted-foreground">
								{formatNotesCount(round.feedbackCount)} · Due {formatRevisionShortDate(round.dueAt)}
							</span>
						</div>
					</Label>
				);
			})}
			{hasNoSelectedRounds ? (
				<p className="text-sm text-destructive">Select at least one revision to deliver.</p>
			) : null}
		</fieldset>
	);
}

function getActiveSelectedRoundIds(
	isRevisionDelivery: boolean,
	deliverableRounds: ReadonlyArray<DeliverableRevisionRound> | undefined,
	selectedRoundIds: ReadonlyArray<DeliverableRevisionRound["_id"]>
) {
	if (!isRevisionDelivery) return undefined;

	if (deliverableRounds === undefined || deliverableRounds.length === 0) return [];

	if (deliverableRounds.length === 1 && deliverableRounds[0] !== undefined) {
		return [deliverableRounds[0]._id];
	}

	return deliverableRounds
		.filter((round) => selectedRoundIds.includes(round._id))
		.map((round) => round._id);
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

	const activeSelectedRoundIds = getActiveSelectedRoundIds(
		isRevisionDelivery,
		deliverableRounds,
		selectedRoundIds
	);

	const hasNoSelectedRounds =
		activeSelectedRoundIds !== undefined && activeSelectedRoundIds.length === 0;

	const notesId = `send-for-review-notes-${session._id}`;
	const sendLabel = canSendToClient ? "Send to client" : "Send for review";

	function toggleRound(roundId: DeliverableRevisionRound["_id"], checked: boolean) {
		setSelectedRoundIds((current) => {
			if (!checked) {
				return current.filter((id) => id !== roundId);
			}

			return current.includes(roundId) ? current : [...current, roundId];
		});
	}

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

				{isRevisionDelivery && deliverableRounds !== undefined && deliverableRounds.length > 1 ? (
					<RevisionRoundSelectionFieldset
						deliverableRounds={deliverableRounds}
						selectedRoundIds={selectedRoundIds}
						hasNoSelectedRounds={hasNoSelectedRounds}
						isSending={isSending}
						onToggleRound={toggleRound}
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
