import { create } from "zustand";
import type { Id } from "#convex/_generated/dataModel";
import type { EditInvoiceDraft } from "#convex/stripe/editInvoiceValidators";
import type { SessionRecord } from "#studio/features/admin/lib/admin-sessions";
import type { AdminEditPendingInvoiceAttempt } from "#studio/features/admin/lib/admin-edit-machine";
import type { DeliverablesEmailState } from "#studio/features/admin/lib/deliverables-email-machine";
import type { FunctionReturnType } from "convex/server";
import type { api } from "#convex/_generated/api";

export type BookingEditInvoiceDraft = Extract<EditInvoiceDraft, { kind: "booking" }>;

export const pendingSessionDeliverablesRepairs = new Map<Id<"bookings">, DeliverablesEmailState>();

export const pendingSessionEditAttempts = new Map<
	string,
	AdminEditPendingInvoiceAttempt<BookingEditInvoiceDraft>
>();

export type ActiveEditor = NonNullable<
	FunctionReturnType<typeof api.sessions.admin.listActiveEditors>[1]
>[number];

type AdminSessionModal =
	| { modal: "none" }
	| { modal: "edit"; session: SessionRecord }
	| { modal: "drive"; session: SessionRecord }
	| { modal: "deliverables"; session: SessionRecord }
	| { modal: "stripeBilling"; session: SessionRecord }
	| { modal: "legacyCustomInvoices"; session: SessionRecord }
	| { modal: "adminNotes"; session: SessionRecord }
	| { modal: "archive"; session: SessionRecord }
	| { modal: "cancel"; session: SessionRecord }
	| { modal: "reschedule"; session: SessionRecord }
	| { modal: "packageBilling"; session: SessionRecord; packageId: Id<"packages"> }
	| {
			modal: "assignEditor";
			session: SessionRecord;
			nextEditor: ActiveEditor | null;
			currentEditor: ActiveEditor | undefined;
	  };

const initialState: AdminSessionModal = { modal: "none" };

export const useAdminSessionModalStore = create<AdminSessionModal>(() => initialState);

export function closeAdminSessionModal() {
	useAdminSessionModalStore.setState(initialState, true);
}

export function resetAdminSessionModal() {
	pendingSessionDeliverablesRepairs.clear();
	pendingSessionEditAttempts.clear();
	closeAdminSessionModal();
}

export function openSessionEditModal(session: SessionRecord) {
	useAdminSessionModalStore.setState({ modal: "edit", session }, true);
}

export function openSessionDriveModal(session: SessionRecord) {
	useAdminSessionModalStore.setState({ modal: "drive", session }, true);
}

export function openSessionDeliverablesModal(session: SessionRecord) {
	useAdminSessionModalStore.setState({ modal: "deliverables", session }, true);
}

export function openSessionBillingModal(session: SessionRecord) {
	useAdminSessionModalStore.setState({ modal: "stripeBilling", session }, true);
}

export function openSessionLegacyInvoicesModal(session: SessionRecord) {
	useAdminSessionModalStore.setState({ modal: "legacyCustomInvoices", session }, true);
}

export function openSessionNotesModal(session: SessionRecord) {
	useAdminSessionModalStore.setState({ modal: "adminNotes", session }, true);
}

export function openSessionArchiveModal(session: SessionRecord) {
	useAdminSessionModalStore.setState({ modal: "archive", session }, true);
}

export function openSessionCancelModal(session: SessionRecord) {
	useAdminSessionModalStore.setState({ modal: "cancel", session }, true);
}

export function openSessionRescheduleModal(session: SessionRecord) {
	useAdminSessionModalStore.setState({ modal: "reschedule", session }, true);
}

export function openSessionPackageBillingModal(session: SessionRecord, packageId: Id<"packages">) {
	useAdminSessionModalStore.setState({ modal: "packageBilling", session, packageId }, true);
}

export function openSessionAssignmentModal(
	assignment: Omit<Extract<AdminSessionModal, { modal: "assignEditor" }>, "modal">
) {
	useAdminSessionModalStore.setState({ modal: "assignEditor", ...assignment }, true);
}
