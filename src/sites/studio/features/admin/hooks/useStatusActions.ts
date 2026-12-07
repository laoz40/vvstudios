import { useState } from "react";
import { useMutation } from "convex/react";
import { toast } from "sonner";
import { api } from "#convex/_generated/api";
import { exhaustiveCheck, tryCatch } from "#/lib/result";
import {
	deliverableStatusLabelMap,
	getDeliverableStatus,
	type DeliverableStatus
} from "#studio/features/sessions/lib/edit-status-display";
import type { SessionRecord } from "#studio/features/admin/lib/admin-sessions";

export function useStatusActions(session: SessionRecord) {
	const updateSessionEditStatus = useMutation(api.sessions.admin.updateSessionEditStatus);
	const [isUpdatingEditStatus, setIsUpdatingEditStatus] = useState(false);
	const deliverableStatus = getDeliverableStatus(session);

	async function handleUpdateEditStatus(nextEditStatus: DeliverableStatus) {
		setIsUpdatingEditStatus(true);

		const [error] = await tryCatch(
			updateSessionEditStatus({ bookingId: session._id, editStatus: nextEditStatus })
		);

		if (error !== null) {
			const reason = error.reason;

			switch (reason) {
				case "NOT_AUTHENTICATED":
					toast.error("You are not signed in.");
					break;
				case "NOT_AUTHORIZED":
					toast.error("You do not have access to update sessions.");
					break;
				case "BOOKING_NOT_FOUND":
					toast.error("That session no longer exists.");
					break;
				case "SESSION_NOT_ASSIGNED_TO_EDITOR":
					toast.error("This session is assigned to another editor.");
					break;
				case "SESSION_NOT_CONFIRMED":
				case "SESSION_NOT_IN_PAST":
					toast.error("Deliverables can only be updated for completed sessions.");
					break;
				case "EDIT_REQUIRED":
					toast.error("This session tracks the status of each edit individually.");
					break;
				case "UNEXPECTED_ERROR":
					toast.error("Something went wrong while updating the deliverables status.");
					break;
				default:
					exhaustiveCheck(reason);
			}

			setIsUpdatingEditStatus(false);

			return;
		}

		toast.success(
			`Deliverable status changed to ${deliverableStatusLabelMap[nextEditStatus].toLowerCase()}.`
		);
		setIsUpdatingEditStatus(false);
	}

	return { deliverableStatus, handleUpdateEditStatus, isUpdatingEditStatus };
}
