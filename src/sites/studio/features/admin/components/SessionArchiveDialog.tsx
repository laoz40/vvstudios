import { AdminConfirmDialog } from "#studio/features/admin/components/AdminConfirmDialog";
import { useSessionArchive } from "#studio/features/admin/hooks/useSessionArchive";
import type { SessionRecord } from "#studio/features/admin/lib/admin-sessions";
import { formatBookingDateMedium, formatBookingTimeLabel } from "#studio/lib/bookingdatetime";

interface SessionArchiveDialogProps {
	session: SessionRecord;
	onClose: () => void;
}

export function SessionArchiveDialog({ session, onClose }: SessionArchiveDialogProps) {
	const action = useSessionArchive(session, onClose);
	const editorDisplayName = session.assignedEditorDisplayName ?? null;

	return (
		<AdminConfirmDialog
			isBusy={action.isUpdatingArchive}
			onClose={onClose}
			onConfirm={() => {
				void action.confirmArchiveFromInbox();
			}}
			title="Archive session with assigned editor?"
			description={
				<>
					Archiving only hides this session from the Inbox tab. Deliverables are not sent yet, so
					{editorDisplayName ? ` ${editorDisplayName} still` : " the editor still"} sees it as an
					active job on their dashboard. Cancel the booking to remove it from their dashboard, or
					mark deliverables as sent to move it to History.
				</>
			}
			closeLabel="Close archive session dialog"
			confirmLabel="Archive session"
			busyLabel="Archiving">
			<div className="rounded-lg border bg-muted/40 p-4">
				<dl className="grid gap-3 text-sm sm:grid-cols-2">
					<div className="grid gap-1">
						<dt className="text-muted-foreground">Customer</dt>
						<dd className="font-medium">{session.name}</dd>
					</div>
					<div className="grid gap-1">
						<dt className="text-muted-foreground">Session</dt>
						<dd className="font-medium">
							{formatBookingDateMedium(session.date)} at {formatBookingTimeLabel(session.time)}
						</dd>
					</div>
				</dl>
			</div>
		</AdminConfirmDialog>
	);
}
