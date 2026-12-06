import { exhaustiveCheck } from "#/lib/result";
import { DriveFoldersDialog } from "#studio/features/admin/components/DriveFoldersDialog";
import { LegacyCustomInvoicesDialog } from "#studio/features/admin/components/LegacyCustomInvoicesDialog";
import { SessionAdminNotesDialog } from "#studio/features/admin/components/SessionAdminNotesDialog";
import { SessionArchiveDialog } from "#studio/features/admin/components/SessionArchiveDialog";
import { SessionCancelBookingDialog } from "#studio/features/admin/components/SessionCancelBookingDialog";
import { SessionDeliverablesDialog } from "#studio/features/admin/components/SessionDeliverablesDialog";
import { SessionEditDialog } from "#studio/features/admin/components/SessionEditDialog";
import { SessionEditorAssignmentDialog } from "#studio/features/admin/components/SessionEditorAssignment";
import { SessionRescheduleLinkDialog } from "#studio/features/admin/components/SessionRescheduleLinkDialog";
import { StripeBillingDialog } from "#studio/features/admin/components/StripeBillingDialog";
import type { SessionRecord } from "#studio/features/admin/lib/admin-sessions";
import {
	closeAdminSessionModal,
	useAdminSessionModalStore
} from "#studio/features/admin/lib/admin-session-modal-store";

export function AdminSessionModalHost({ sessions }: { sessions: SessionRecord[] }) {
	const state = useAdminSessionModalStore((value) => value);

	if (state.modal === "none") return null;

	const session = sessions.find(({ _id }) => _id === state.session._id) ?? state.session;

	function onClose() {
		if (useAdminSessionModalStore.getState() === state) closeAdminSessionModal();
	}

	switch (state.modal) {
		case "edit":
			return (
				<SessionEditDialog
					key={session._id}
					session={session}
					onClose={onClose}
				/>
			);
		case "drive":
			return (
				<DriveFoldersDialog
					key={session._id}
					session={session}
					onClose={onClose}
				/>
			);
		case "deliverables":
			return (
				<SessionDeliverablesDialog
					key={session._id}
					session={session}
					onClose={onClose}
				/>
			);
		case "stripeBilling":
		case "packageBilling":
			return (
				<StripeBillingDialog
					key={session._id}
					target={
						state.modal === "packageBilling"
							? { packageId: state.packageId }
							: { bookingId: session._id }
					}
					customerEmail={session.email}
					customerName={session.name}
					onClose={onClose}
				/>
			);
		case "legacyCustomInvoices":
			return (
				<LegacyCustomInvoicesDialog
					key={session._id}
					session={session}
					onClose={onClose}
				/>
			);
		case "adminNotes":
			return (
				<SessionAdminNotesDialog
					key={session._id}
					session={session}
					onClose={onClose}
				/>
			);
		case "archive":
			return (
				<SessionArchiveDialog
					key={session._id}
					session={session}
					onClose={onClose}
				/>
			);
		case "cancel":
			return (
				<SessionCancelBookingDialog
					key={session._id}
					session={session}
					onClose={onClose}
				/>
			);
		case "reschedule":
			return (
				<SessionRescheduleLinkDialog
					key={session._id}
					session={session}
					onClose={onClose}
				/>
			);
		case "assignEditor":
			return (
				<SessionEditorAssignmentDialog
					key={session._id}
					session={session}
					nextEditor={state.nextEditor}
					currentEditor={state.currentEditor}
					onClose={onClose}
				/>
			);
		default:
			return exhaustiveCheck(state);
	}
}
