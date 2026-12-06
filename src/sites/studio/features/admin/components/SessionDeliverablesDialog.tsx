import { useReducer } from "react";
import { useAction, useMutation, useQuery } from "convex/react";
import { toast } from "sonner";
import { api } from "#convex/_generated/api";
import { getBookingStartTimestamp, getEditorEditDueAt } from "#/domain/booking/editor-due";
import { formatDriveSessionMediaFolderName } from "#/domain/drive/folder-names";
import { tryCatch } from "#/lib/result";
import { DeliverablesEmailDialog } from "#studio/features/admin/components/DeliverablesEmailDialog";
import { pendingSessionDeliverablesRepairs } from "#studio/features/admin/lib/admin-session-modal-store";
import type { SessionRecord } from "#studio/features/admin/lib/admin-sessions";
import {
	createDeliverablesEmailState,
	reduceDeliverablesEmail
} from "#studio/features/admin/lib/deliverables-email-machine";
import { deliverablesEmailErrorToast } from "#studio/features/sessions/lib/deliverables-email-errors";
import { getSydneyDateValue } from "#studio/lib/bookingdatetime";

type SessionDeliverablesDialogProps = { session: SessionRecord; onClose: () => void };

export function SessionDeliverablesDialog({ session, onClose }: SessionDeliverablesDialogProps) {
	const sendSessionDeliverablesEmail = useAction(
		api.editor.deliverablesEmail.sendSessionDeliverablesEmail
	);

	const restartSessionEditing = useMutation(api.sessions.admin.restartSessionEditing);
	const updateSessionEditStatus = useMutation(api.sessions.admin.updateSessionEditStatus);

	const [email, dispatch] = useReducer(
		reduceDeliverablesEmail,
		session,
		(initialSession) =>
			pendingSessionDeliverablesRepairs.get(initialSession._id) ?? {
				...createDeliverablesEmailState(initialSession.deliverablesClientNotes ?? ""),
				editorDueDate: getSydneyDateValue(new Date(getEditorEditDueAt(Date.now())))
			}
	);

	const { deliverablesEditorNotesDraft, markDeliverablesAsSentAfterSending, editorDueDate } = email;
	const isSending = email.kind === "sending" || email.kind === "repairingStatus";
	const isStatusRepair = email.kind === "statusRepair" || email.kind === "repairingStatus";

	const driveStatusResult = useQuery(api.sessions.admin.getDriveStatus, { bookingId: session._id });
	const sessionStartAt = getBookingStartTimestamp(session.date, session.time);
	const deliverablesFolderName = formatDriveSessionMediaFolderName("Deliverables", sessionStartAt);

	const deliverablesFolderUrl = driveStatusResult?.[1]?.folders?.find(
		(folder) => folder.name === "Deliverables"
	)?.url;

	async function repairDeliverablesStatusAfterEmailSent(successMessage: string) {
		dispatch({ type: "statusUpdateStarted" });

		const [statusError] = await tryCatch(
			markDeliverablesAsSentAfterSending
				? updateSessionEditStatus({ bookingId: session._id, editStatus: "completed" })
				: restartSessionEditing({ bookingId: session._id, editorDueDate })
		);

		if (statusError !== null) {
			toast.error(
				"Client email sent, but the assignment update failed. Retry to finish without resending the client email."
			);
			pendingSessionDeliverablesRepairs.set(session._id, { ...email, kind: "statusRepair" });
			dispatch({ type: "statusUpdateFailed" });

			return;
		}

		pendingSessionDeliverablesRepairs.delete(session._id);
		onClose();
		toast.success(
			markDeliverablesAsSentAfterSending
				? successMessage
				: "Deliverables sent. Assignment reset to Not started with the new due date. Editor notification queued."
		);
	}

	async function handleEmailDeliverables() {
		if (!markDeliverablesAsSentAfterSending && !editorDueDate) return;
		dispatch({ type: "sendStarted" });

		if (isStatusRepair) {
			await repairDeliverablesStatusAfterEmailSent("Deliverables status updated.");

			return;
		}

		const [emailError] = await tryCatch(
			sendSessionDeliverablesEmail({
				bookingId: session._id,
				editorNotes: deliverablesEditorNotesDraft
			})
		);

		if (emailError !== null) {
			toast.error(deliverablesEmailErrorToast(emailError.reason));
			dispatch({ type: "emailFailed" });

			return;
		}

		await repairDeliverablesStatusAfterEmailSent(`Deliverables email sent to ${session.email}.`);
	}

	return (
		<DeliverablesEmailDialog
			recipient={session.email}
			bookingId={session._id}
			bookingName={session.name}
			deliverablesFolderName={deliverablesFolderName}
			deliverablesFolderUrl={deliverablesFolderUrl}
			editorNotes={deliverablesEditorNotesDraft}
			isFolderStatusLoading={driveStatusResult === undefined}
			isSending={isSending}
			outcome={{
				kind: "session",
				markAsSentAfterSending: markDeliverablesAsSentAfterSending,
				editorDueDate,
				onEditorDueDateChange: (date) => dispatch({ type: "dueDateChanged", date }),
				isStatusRepair,
				hasAssignedEditor: session.assignedEditorTokenIdentifier !== undefined,
				onMarkAsSentAfterSendingChange: (checked) =>
					dispatch({ type: "markAsSentChanged", checked })
			}}
			onEditorNotesChange={(notes) => dispatch({ type: "notesChanged", notes })}
			onClose={onClose}
			onSend={() => {
				void handleEmailDeliverables();
			}}
		/>
	);
}
