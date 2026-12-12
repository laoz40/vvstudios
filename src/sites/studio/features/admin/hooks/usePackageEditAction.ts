import { useMutation } from "convex/react";
import { toast } from "sonner";
import { api } from "#convex/_generated/api";
import { tryCatch } from "#/lib/result";
import { useAdminEditConfirmation } from "#studio/features/admin/hooks/useAdminEditConfirmation";
import {
	pendingPackageEditAttempts,
	type PackageEditInvoiceDraft
} from "#studio/features/admin/lib/admin-package-modal-store";
import type { PackageEditDraft } from "#studio/features/admin/lib/package-edit-draft";
import type { AdminPackageRow } from "#studio/features/admin/lib/admin-packages";
import { getPackageEditWarningState } from "#studio/features/admin/lib/package-edit-warnings";
import {
	buildPackageUpdateInput,
	parsePackageEditValues,
	packageUpdateErrors,
	type PackageUpdateError
} from "#studio/features/admin/lib/package-edit";

function showPackageUpdateError(error: PackageUpdateError) {
	toast.error(packageUpdateErrors[error.reason]);
}

export function usePackageEditAction(packageRow: AdminPackageRow, onClose: () => void) {
	const updatePackage = useMutation(api.packages.admin.updatePackageFromAdmin);

	const edit = useAdminEditConfirmation<PackageEditInvoiceDraft>({
		onClose,
		pendingAttempts: pendingPackageEditAttempts,
		successMessage: "Package updated.",
		target: { kind: "package", packageId: packageRow.id },
		saveOrdinary: async (draft) => {
			const [error] = await tryCatch(updatePackage(draft.values));

			if (error !== null) {
				showPackageUpdateError(error);

				return false;
			}

			toast.success("Package updated.");
			onClose();

			return true;
		}
	});

	async function handleEditPackage(values: PackageEditDraft) {
		const parsedValues = parsePackageEditValues(values);

		if (!parsedValues.success) {
			toast.error(parsedValues.error.issues[0]?.message ?? "Please check the package details.");

			return;
		}

		const warningState = getPackageEditWarningState(packageRow, values);

		await edit.submitEdit({
			draft: {
				kind: "package",
				values: buildPackageUpdateInput(packageRow, values, parsedValues.data)
			},
			warnings: {
				primaryFieldLabels: warningState.changedFieldLabels,
				driveIdentityFieldLabels: [],
				pricingFieldLabels: warningState.pricingFieldLabels
			},
			requiresConfirmation: warningState.requiresConfirmation
		});
	}

	return {
		closeEditDialog: edit.closeEditDialog,
		confirmation: edit.confirmation,
		handleEditPackage,
		isSaving: edit.isSaving
	};
}
