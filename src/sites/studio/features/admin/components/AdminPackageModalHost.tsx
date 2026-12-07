import { exhaustiveCheck } from "#/lib/result";
import { PackageEditDialog } from "#studio/features/admin/components/PackageEditDialog";
import {
	PackageAdjustmentEmailDialog,
	PackageResendEmailDialog
} from "#studio/features/admin/components/PackageEmailConfirmationDialog";
import { StripeBillingDialog } from "#studio/features/admin/components/StripeBillingDialog";
import type { AdminPackageRow } from "#studio/features/admin/lib/admin-packages";
import {
	closeAdminPackageModal,
	useAdminPackageModalStore
} from "#studio/features/admin/lib/admin-package-modal-store";

export function AdminPackageModalHost({ packages }: { packages: AdminPackageRow[] }) {
	const state = useAdminPackageModalStore((value) => value);

	if (state.modal === "none") return null;

	const packageRow = packages.find(({ id }) => id === state.packageRow.id) ?? state.packageRow;

	function onClose() {
		if (useAdminPackageModalStore.getState() === state) closeAdminPackageModal();
	}

	switch (state.modal) {
		case "edit":
			return (
				<PackageEditDialog
					key={packageRow.id}
					packageRow={packageRow}
					onClose={onClose}
				/>
			);
		case "stripeBilling":
			return (
				<StripeBillingDialog
					key={packageRow.id}
					target={{ packageId: packageRow.id }}
					customerEmail={packageRow.customerEmail}
					customerName={packageRow.customerName}
					onClose={onClose}
				/>
			);
		case "adjustmentEmail":
			return (
				<PackageAdjustmentEmailDialog
					key={packageRow.id}
					packageRow={packageRow}
					onClose={onClose}
				/>
			);
		case "packageEmail":
			return (
				<PackageResendEmailDialog
					key={packageRow.id}
					packageRow={packageRow}
					onClose={onClose}
				/>
			);
		default:
			return exhaustiveCheck(state);
	}
}
