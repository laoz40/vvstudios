import type { FunctionReturnType } from "convex/server";
import { api } from "#convex/_generated/api";
import type { UnexpectedError } from "#/lib/result";
import type { PackageEditDraft } from "#studio/features/admin/lib/package-edit-draft";
import type { AdminPackageRow } from "#studio/features/admin/lib/admin-packages";
import { packageFormSchema } from "#studio/features/booking-form/lib/booking-form-model";
import { pickBookingAddonQuantities } from "#/domain/booking/addon-quantities";
import { getBookingStartTimestamp } from "#/domain/booking/editor-due";

type UpdatePackageFromAdminResult = FunctionReturnType<
	typeof api.packages.admin.updatePackageFromAdmin
>;

type ParsedPackageValues = ReturnType<typeof packageFormSchema.parse>;

interface PackageUpdateInput {
	packageId: AdminPackageRow["id"];
	name: string;
	phone: string;
	accountName: string;
	abn?: string;
	email: string;
	duration: string;
	addons: ParsedPackageValues["addons"];
	essentialEditQuantity?: string;
	completeEditQuantity?: string;
	clipsPackageQuantity?: string;
	handcraftedClipsQuantity?: string;
	notes?: string;
	packageSize: ParsedPackageValues["packageSize"];
	expiresAt?: number;
}

export function buildPackageUpdateInput(
	packageRow: AdminPackageRow,
	values: PackageEditDraft,
	parsedValues: ParsedPackageValues
) {
	const input: PackageUpdateInput = {
		packageId: packageRow.id,
		name: parsedValues.name,
		phone: parsedValues.phone,
		accountName: parsedValues.accountName,
		email: parsedValues.email,
		duration: parsedValues.duration,
		addons: parsedValues.addons,
		...pickBookingAddonQuantities(parsedValues),
		packageSize: parsedValues.packageSize
	};

	if (parsedValues.abn) {
		input.abn = parsedValues.abn;
	}

	if (parsedValues.notes) {
		input.notes = parsedValues.notes;
	}

	if (values.expiresDate && values.expiresTime) {
		const expiresAt = getBookingStartTimestamp(values.expiresDate, values.expiresTime);

		if (expiresAt > 0) {
			input.expiresAt = expiresAt;
		}
	}

	return input;
}

export function parsePackageEditValues(values: PackageEditDraft) {
	const parsedValues = packageFormSchema.safeParse({
		name: values.customerName,
		phone: values.customerPhone,
		accountName: values.accountName,
		abn: values.abn,
		email: values.customerEmail,
		duration: values.duration,
		addons: values.addons,
		...pickBookingAddonQuantities(values),
		notes: values.notes,
		packageSize: values.packageSize
	});

	return parsedValues;
}

export type PackageUpdateError = NonNullable<UpdatePackageFromAdminResult[0]> | UnexpectedError;

export const packageUpdateErrors = {
	NOT_AUTHENTICATED: "You are not signed in.",
	NOT_AUTHORIZED: "You do not have access to update packages.",
	PACKAGE_NOT_FOUND: "This package no longer exists.",
	PACKAGE_SIZE_BELOW_BOOKED_SESSIONS: "Package sessions cannot be lower than booked sessions.",
	INVALID_BOOKING_DATA: "Please check the package details.",
	PACKAGE_INVALID_EXPIRY: "Enter a valid package expiry window.",
	UNEXPECTED_ERROR: "Something went wrong while updating the package."
} satisfies Record<PackageUpdateError["reason"], string>;
