import { useState } from "react";
import { useAction } from "convex/react";
import { toast } from "sonner";
import { api } from "#convex/_generated/api";
import type { SessionEditDraft } from "#studio/features/admin/lib/session-edit-draft";
import { useAdminEditConfirmation } from "#studio/features/admin/hooks/useAdminEditConfirmation";
import {
	pendingSessionEditAttempts,
	type BookingEditInvoiceDraft
} from "#studio/features/admin/lib/admin-session-modal-store";
import {
	buildSessionUpdateInput,
	parseSessionEditDraft,
	performSessionEditSave
} from "#studio/features/admin/lib/session-edit";
import { getSessionEditWarningState } from "#studio/features/admin/lib/session-edit-warnings";
import type { SessionRecord } from "#studio/features/admin/lib/admin-sessions";

export function useEditAction(session: SessionRecord, onClose: () => void) {
	const [initialNotes] = useState(session.notes ?? "");
	const updateSession = useAction(api.googleCalendar.calendar.updateSessionFromAdmin);
	const [isReplacementEventDialogOpen, setIsReplacementEventDialogOpen] = useState(false);

	function handleReplacementEventCreated() {
		setIsReplacementEventDialogOpen(true);
		toast.success("Booking updated. Replacement Calendar event created.");
	}

	const edit = useAdminEditConfirmation<BookingEditInvoiceDraft>({
		onClose,
		pendingAttempts: pendingSessionEditAttempts,
		successMessage: "Booking updated.",
		onReplacementEventCreated: handleReplacementEventCreated,
		target: { kind: "booking", bookingId: session._id },
		saveOrdinary: async (draft) => {
			const outcome = await performSessionEditSave(draft.values, updateSession);

			if (outcome === "error") {
				return false;
			}

			if (outcome === "replacement-created") {
				handleReplacementEventCreated();

				return true;
			}

			toast.success("Booking updated.");
			onClose();

			return true;
		}
	});

	async function handleEditBooking(values: SessionEditDraft) {
		const parsedDraft = parseSessionEditDraft(values);

		if (parsedDraft.status !== "ok") {
			toast.error(parsedDraft.message);

			return;
		}

		const warningState = getSessionEditWarningState(session, values);

		await edit.submitEdit({
			draft: {
				kind: "booking",
				values: buildSessionUpdateInput(session._id, initialNotes, parsedDraft.parsedValues)
			},
			warnings: {
				primaryFieldLabels: warningState.googleEventFieldLabels,
				driveIdentityFieldLabels: warningState.driveIdentityFieldLabels,
				pricingFieldLabels: warningState.pricingFieldLabels
			},
			requiresConfirmation: warningState.requiresConfirmation
		});
	}

	return {
		closeEditDialog: edit.closeEditDialog,
		confirmation: edit.confirmation,
		handleEditBooking,
		isReplacementEventDialogOpen,
		isSaving: edit.isSaving
	};
}
