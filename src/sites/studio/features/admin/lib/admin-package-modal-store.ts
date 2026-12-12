import { create } from "zustand";
import type { EditInvoiceDraft } from "#convex/stripe/editInvoiceValidators";
import type { AdminEditPendingInvoiceAttempt } from "#studio/features/admin/lib/admin-edit-machine";
import type { AdminPackageRow } from "#studio/features/admin/lib/admin-packages";

export type PackageEditInvoiceDraft = Extract<EditInvoiceDraft, { kind: "package" }>;

export const pendingPackageEditAttempts = new Map<
	string,
	AdminEditPendingInvoiceAttempt<PackageEditInvoiceDraft>
>();

type AdminPackageModal =
	| { modal: "none" }
	| { modal: "edit"; packageRow: AdminPackageRow }
	| { modal: "stripeBilling"; packageRow: AdminPackageRow }
	| { modal: "adjustmentEmail"; packageRow: AdminPackageRow }
	| { modal: "packageEmail"; packageRow: AdminPackageRow };

const initialState: AdminPackageModal = { modal: "none" };

export const useAdminPackageModalStore = create<AdminPackageModal>(() => initialState);

export function closeAdminPackageModal() {
	useAdminPackageModalStore.setState(initialState, true);
}

export function resetAdminPackageModal() {
	pendingPackageEditAttempts.clear();
	closeAdminPackageModal();
}

export function openPackageEditModal(packageRow: AdminPackageRow) {
	useAdminPackageModalStore.setState({ modal: "edit", packageRow }, true);
}

export function openPackageBillingModal(packageRow: AdminPackageRow) {
	useAdminPackageModalStore.setState({ modal: "stripeBilling", packageRow }, true);
}

export function openPackageAdjustmentEmailModal(packageRow: AdminPackageRow) {
	useAdminPackageModalStore.setState({ modal: "adjustmentEmail", packageRow }, true);
}

export function openPackageEmailModal(packageRow: AdminPackageRow) {
	useAdminPackageModalStore.setState({ modal: "packageEmail", packageRow }, true);
}
