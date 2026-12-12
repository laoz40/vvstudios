import { openSessionArchiveModal } from "#studio/features/admin/lib/admin-session-modal-store";
import { useState } from "react";
import { useMutation } from "convex/react";
import { toast } from "sonner";
import { api } from "#convex/_generated/api";
import { exhaustiveCheck, tryCatch } from "#/lib/result";
import {
	shouldConfirmSessionArchive,
	type SessionRecord
} from "#studio/features/admin/lib/admin-sessions";

export function useSessionArchive(session: SessionRecord, onComplete?: () => void) {
	const archiveSession = useMutation(api.sessions.admin.archiveSession);
	const [isUpdatingArchive, setIsUpdatingArchive] = useState(false);

	async function handleArchiveChange(archived: boolean) {
		setIsUpdatingArchive(true);

		const [error] = await tryCatch(archiveSession({ bookingId: session._id, archived }));

		if (error !== null) {
			const reason = error.reason;

			switch (reason) {
				case "NOT_AUTHENTICATED":
					toast.error("You are not signed in.");
					break;
				case "NOT_AUTHORIZED":
					toast.error("You do not have access to archive sessions.");
					break;
				case "BOOKING_NOT_FOUND":
					toast.error("That session no longer exists.");
					break;
				case "UNEXPECTED_ERROR":
					toast.error("Something went wrong while archiving the session.");
					break;
				default:
					exhaustiveCheck(reason);
			}

			setIsUpdatingArchive(false);

			return;
		}

		toast.success(archived ? "Session archived." : "Session unarchived.");
		setIsUpdatingArchive(false);
		onComplete?.();
	}

	function requestArchiveChange(archived: boolean) {
		if (archived && shouldConfirmSessionArchive(session)) {
			openSessionArchiveModal(session);

			return;
		}

		void handleArchiveChange(archived);
	}

	async function confirmArchiveFromInbox() {
		await handleArchiveChange(true);
	}

	return { confirmArchiveFromInbox, isUpdatingArchive, requestArchiveChange };
}
