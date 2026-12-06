import {
	adminEditFieldLabels,
	adminEditPricingFields,
	getChangedAdminEditFields,
	getAdminEditFieldLabels
} from "#studio/features/admin/lib/admin-edit-draft";
import type { AdminPackageRow } from "#studio/features/admin/lib/admin-packages";
import {
	buildPackageEditDraft,
	type PackageEditDraft
} from "#studio/features/admin/lib/package-edit-draft";

type PackageEditWarningField = keyof PackageEditDraft;

const pricingFields: readonly PackageEditWarningField[] = [
	...adminEditPricingFields,
	"packageSize"
];

const packageEditFieldLabels: Record<PackageEditWarningField, string> = {
	...adminEditFieldLabels,
	customerEmail: "Customer email",
	customerName: "Customer name",
	customerPhone: "Phone number",
	expiresDate: "Package expiry date",
	expiresTime: "Package expiry time",
	packageSize: "Package sessions"
};

export function getPackageEditWarningState(packageRow: AdminPackageRow, draft: PackageEditDraft) {
	const changedFields = getChangedAdminEditFields(
		draft,
		packageEditFieldLabels,
		buildPackageEditDraft(packageRow)
	);

	const pricingFieldLabels = getAdminEditFieldLabels(
		changedFields,
		packageEditFieldLabels,
		pricingFields
	);

	return {
		changedFieldLabels: getAdminEditFieldLabels(changedFields, packageEditFieldLabels),
		pricingFieldLabels,
		requiresConfirmation: changedFields.length > 0
	};
}
