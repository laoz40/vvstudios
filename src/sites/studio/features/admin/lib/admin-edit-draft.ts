import { toDeliverableCountOption } from "#/domain/booking/catalog";
import type { Store } from "@tanstack/react-store";
import {
	BOOKING_ADDON_QUANTITY_FIELD_NAMES,
	type BookingAddonQuantities
} from "#/domain/booking/addon-quantities";

export function setAdminEditDraftField<T, K extends keyof T>(
	store: Store<T>,
	field: K,
	value: T[K]
) {
	store.setState((current) => ({ ...current, [field]: value }));
}

function areAdminEditValuesEqual(
	current: string | number | readonly string[] | undefined,
	next: string | number | readonly string[] | undefined
) {
	if (Array.isArray(current) && Array.isArray(next))
		return current.length === next.length && current.every((value, index) => value === next[index]);

	return current === next;
}

export const adminEditPricingFields = [
	"addons",
	"duration",
	...BOOKING_ADDON_QUANTITY_FIELD_NAMES
] as const;

export const adminEditFieldLabels = {
	abn: "ABN",
	accountName: "Account name",
	addons: "Add-ons",
	clipsPackageQuantity: "Clip Volume Pack quantity",
	completeEditQuantity: "Complete Edit quantity",
	duration: "Session duration",
	essentialEditQuantity: "Rough Cut quantity",
	handcraftedClipsQuantity: "Handcrafted Clips quantity",
	notes: "Notes"
};

export function mergeInvoiceAddonQuantities(
	preferred: BookingAddonQuantities,
	fallback: BookingAddonQuantities,
	defaultValue?: string
): BookingAddonQuantities {
	const result: BookingAddonQuantities = {};

	for (const field of BOOKING_ADDON_QUANTITY_FIELD_NAMES)
		result[field] = preferred[field] ?? fallback[field] ?? defaultValue;

	return result;
}

export function normalizeEditDraftAddonQuantities(values: BookingAddonQuantities) {
	const quantities: BookingAddonQuantities = {};

	for (const field of BOOKING_ADDON_QUANTITY_FIELD_NAMES) {
		quantities[field] = toDeliverableCountOption(values[field]);
	}

	return quantities;
}

type DraftFieldValue = string | number | readonly string[] | undefined;

export function getChangedAdminEditFields<T extends { [K in keyof T]: DraftFieldValue }>(
	draft: T,
	labels: Record<Extract<keyof T, string>, string>,
	originalDraft: T
) {
	function isDraftField(field: string): field is Extract<keyof T, string> {
		return Object.hasOwn(labels, field);
	}

	return Object.keys(draft)
		.filter(isDraftField)
		.filter((field) => !areAdminEditValuesEqual(originalDraft[field], draft[field]));
}

export function getAdminEditFieldLabels<Field extends string>(
	changedFields: readonly Field[],
	labels: Record<Field, string>,
	warningFields: readonly Field[] = changedFields
) {
	return changedFields.flatMap((field) => (warningFields.includes(field) ? [labels[field]] : []));
}
