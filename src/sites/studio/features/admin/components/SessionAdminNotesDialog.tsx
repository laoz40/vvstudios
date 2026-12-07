import { useMutation } from "convex/react";
import { api } from "#convex/_generated/api";
import type { SessionRecord } from "#studio/features/admin/lib/admin-sessions";
import { SessionNotesDialog } from "#studio/features/sessions/components/SessionNotesDialog";

type SessionAdminNotesDialogProps = { session: SessionRecord; onClose: () => void };

export function SessionAdminNotesDialog({ session, onClose }: SessionAdminNotesDialogProps) {
	const updateSessionAdminNotes = useMutation(api.sessions.admin.updateSessionAdminNotes);

	return (
		<SessionNotesDialog
			bookingId={session._id}
			open
			savedNotes={session.adminNotes}
			onOpenChange={(open) => {
				if (!open) onClose();
			}}
			fieldIdPrefix="session-admin-notes"
			title="Write admin notes"
			description={
				<>
					Add instructions for the editor working on {session.name}&lsquo;s session. These notes
					will not be sent to the client.
				</>
			}
			fieldLabel="Admin notes"
			notificationMessage="Saving new or changed notes emails the assigned editor."
			saveErrorMessage="Unable to save admin notes for this session."
			saveSuccessMessage="Admin notes saved."
			onSave={(notes) => updateSessionAdminNotes({ bookingId: session._id, adminNotes: notes })}
		/>
	);
}
