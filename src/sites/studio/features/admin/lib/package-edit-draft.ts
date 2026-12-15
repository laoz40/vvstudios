import { normalizeEditDraftAddonQuantities } from "#studio/features/admin/lib/admin-edit-draft";
import { type BookingAddonQuantities } from "#/domain/booking/addon-quantities";
import { type BookingFormValues } from "#studio/features/booking-form/lib/booking-form-model";
import type { PackageSize } from "#/domain/booking/price-constants";
import type { AdminPackageRow } from "#studio/features/admin/lib/admin-packages";
import { toAdminSessionDuration } from "#studio/features/admin/lib/admin-sessions";
import { getSydneyDateValue, getSydneyTimeValue } from "#studio/lib/bookingdatetime";

export interface PackageEditDraft extends BookingAddonQuantities {
	accountName: string;
	addons: BookingFormValues["addons"];
	abn: string;
	customerEmail: string;
	customerName: string;
	customerPhone: string;
	duration: BookingFormValues["duration"];
	expiresDate: string;
	expiresTime: string;
	notes: string;
	packageSize: PackageSize;
}

export function buildPackageEditDraft(packageRow: AdminPackageRow): PackageEditDraft {
	return {
		accountName: packageRow.accountName,
		addons: [...packageRow.addons],
		abn: packageRow.abn ?? "",
		...normalizeEditDraftAddonQuantities(packageRow),
		customerEmail: packageRow.customerEmail,
		customerName: packageRow.customerName,
		customerPhone: packageRow.customerPhone,
		duration: toAdminSessionDuration(packageRow.duration),
		expiresDate: packageRow.expiresAt === undefined ? "" : getSydneyDateValue(packageRow.expiresAt),
		expiresTime: packageRow.expiresAt === undefined ? "" : getSydneyTimeValue(packageRow.expiresAt),
		notes: packageRow.notes ?? "",
		packageSize: packageRow.packageSize
	};
}
