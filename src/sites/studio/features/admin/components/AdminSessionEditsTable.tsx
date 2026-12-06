import { useState } from "react";
import { useAction, useQuery } from "convex/react";
import { toast } from "sonner";
import { Button } from "#/components/ui/button";
import { TableCell, TableHead, TableRow } from "#/components/ui/table";
import { tryCatch } from "#/lib/result";
import { api } from "#convex/_generated/api";
import { DeliverablesEmailDialog } from "#studio/features/admin/components/DeliverablesEmailDialog";
import type { SessionRecord } from "#studio/features/admin/lib/admin-sessions";
import { deliverablesEmailErrorToast } from "#studio/features/editor/lib/deliverables-email-errors";
import {
	EditDueCell,
	EditFeedbackViewer,
	EditRevisionDots,
	OpenRevisionWindowIndicator
} from "#studio/features/sessions/components/SessionEditCells";
import { SessionEditsTableLayout } from "#studio/features/sessions/components/SessionEditsTableLayout";
import { EditStatusBadge } from "#studio/features/sessions/components/EditStatusBadge";
import {
	formatRevisionDeliveryTarget,
	getActiveSelectedRoundIds,
	getDeliverableRevisionRounds,
	getInitialSelectedRevisionRoundIds,
	toggleSelectedRoundId,
	type DeliverableRevisionRound,
	type EditRevisionSummary
} from "#studio/features/sessions/lib/edit-revisions";
import { formatDriveSessionMediaFolderName } from "#/domain/drive/folder-names";
import { getBookingStartTimestamp } from "#/domain/booking/editor-due";

type SessionEdit = NonNullable<SessionRecord["edits"]>[number];

function SendEditDialog({
	session,
	edit,
	isRevisionDelivery,
	onClose
}: {
	session: SessionRecord;
	edit: SessionEdit;
	isRevisionDelivery: boolean;
	onClose: () => void;
}) {
	const deliverableRounds = getDeliverableRevisionRounds(edit, true);
	const [notes, setNotes] = useState("");
	const [isSending, setIsSending] = useState(false);

	const [selectedRoundIds, setSelectedRoundIds] = useState<DeliverableRevisionRound["_id"][]>(() =>
		getInitialSelectedRevisionRoundIds(deliverableRounds)
	);

	const sendEditToClient = useAction(api.editor.deliverablesEmail.sendEditToClient);
	const driveStatus = useQuery(api.sessions.admin.getDriveStatus, { bookingId: session._id });
	const folder = driveStatus?.[1]?.folders?.find((item) => item.name === "Deliverables");

	const activeSelectedRoundIds = isRevisionDelivery
		? getActiveSelectedRoundIds(deliverableRounds, selectedRoundIds)
		: undefined;

	async function send() {
		setIsSending(true);

		const [error] = await tryCatch(
			sendEditToClient({
				bookingId: session._id,
				editId: edit._id,
				notes: notes.trim() || undefined,
				revisionRoundIds: activeSelectedRoundIds ? [...activeSelectedRoundIds] : undefined
			})
		);

		if (error !== null) {
			setIsSending(false);
			toast.error(deliverablesEmailErrorToast(error.reason));

			return;
		}

		if (activeSelectedRoundIds !== undefined && activeSelectedRoundIds.length > 0) {
			const revisionTarget = formatRevisionDeliveryTarget(
				edit.label,
				deliverableRounds,
				activeSelectedRoundIds
			);

			toast.success(`${revisionTarget} sent to ${session.name}.`);
			onClose();

			return;
		}

		toast.success(`${edit.label} sent to ${session.name}.`);
		onClose();
	}

	function handleToggleRound(roundId: DeliverableRevisionRound["_id"], checked: boolean) {
		setSelectedRoundIds((current) => toggleSelectedRoundId(current, roundId, checked));
	}

	const outcome = isRevisionDelivery
		? {
				kind: "edit_revision" as const,
				label: edit.label,
				deliverableRounds,
				selectedRoundIds,
				onToggleRound: handleToggleRound
			}
		: { kind: "edit" as const, label: edit.label };

	return (
		<DeliverablesEmailDialog
			open
			bookingId={session._id}
			bookingName={session.name}
			recipient={{ visibility: "shown", email: session.email }}
			outcome={outcome}
			deliverablesFolderName={formatDriveSessionMediaFolderName(
				"Deliverables",
				getBookingStartTimestamp(session.date, session.time)
			)}
			deliverablesFolderUrl={folder?.url}
			isFolderStatusLoading={driveStatus === undefined}
			isSending={isSending}
			editorNotes={notes}
			onEditorNotesChange={setNotes}
			onOpenChange={(open) => {
				if (!open) onClose();
			}}
			onSend={() => void send()}
		/>
	);
}

export function AdminSessionEditsTable({
	session,
	edits,
	editSummaries,
	canSend
}: {
	session: SessionRecord;
	edits: SessionEdit[];
	editSummaries: Map<SessionEdit["_id"], EditRevisionSummary>;
	canSend: boolean;
}) {
	const [sendDialog, setSendDialog] = useState<{
		editId: SessionEdit["_id"];
		isRevisionDelivery: boolean;
	} | null>(null);

	const selectedEdit =
		sendDialog !== null ? edits.find((edit) => edit._id === sendDialog.editId) : undefined;

	return (
		<>
			<SessionEditsTableLayout
				sessionName={session.name}
				afterDue={
					<>
						<TableHead className="w-44">Client revisions</TableHead>
						<TableHead>Revision requests</TableHead>
						{canSend ? (
							<TableHead className="w-40">
								<span className="sr-only">Actions</span>
							</TableHead>
						) : null}
					</>
				}>
				{edits.map((edit) => {
					const summary = editSummaries.get(edit._id);
					const hasOpenRounds = (summary?.openRoundsCount ?? 0) > 0;
					const actionLabel = hasOpenRounds ? "Send revision" : "Send deliverables";

					return (
						<TableRow key={edit._id}>
							<TableCell className="font-medium whitespace-normal">{edit.label}</TableCell>
							<TableCell>
								<div className="flex items-center gap-3">
									<EditStatusBadge status={edit.status} />
									{summary?.sentOpenRevisionWindowEndsAt !== null &&
									summary?.sentOpenRevisionWindowEndsAt !== undefined ? (
										<OpenRevisionWindowIndicator
											label={edit.label}
											windowEndsAt={summary.sentOpenRevisionWindowEndsAt}
										/>
									) : null}
								</div>
							</TableCell>
							<TableCell>
								<EditDueCell
									dueAt={summary?.dueAt ?? null}
									view="edits"
								/>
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
									roundStatusVariant="admin"
								/>
							</TableCell>
							{canSend ? (
								<TableCell className="text-right">
									<Button
										type="button"
										size="xs"
										variant="outline"
										aria-label={`${actionLabel} for ${edit.label}`}
										onClick={() =>
											setSendDialog({ editId: edit._id, isRevisionDelivery: hasOpenRounds })
										}>
										{actionLabel}
									</Button>
								</TableCell>
							) : null}
						</TableRow>
					);
				})}
			</SessionEditsTableLayout>
			{selectedEdit !== undefined && sendDialog !== null ? (
				<SendEditDialog
					session={session}
					edit={selectedEdit}
					isRevisionDelivery={sendDialog.isRevisionDelivery}
					onClose={() => setSendDialog(null)}
				/>
			) : null}
		</>
	);
}
