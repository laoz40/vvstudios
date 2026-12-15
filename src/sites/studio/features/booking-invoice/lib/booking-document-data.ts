import {
	pickBookingAddonQuantities,
	type BookingAddonQuantities
} from "#/domain/booking/addon-quantities";
import { getCustomerAddonDisplayLabel, type BookingAddon } from "#/domain/booking/catalog";
import { ADDON_PRICES } from "#/domain/booking/price-constants";
import {
	getAddonAmount,
	getAddonQuantity
} from "#studio/features/booking-invoice/lib/calculate-booking-invoice-amounts";
import type {
	BookingDocumentCustomer,
	BookingInvoiceBuilderInput,
	BookingInvoiceLineItem
} from "#studio/features/booking-invoice/lib/types";

const documentDateFormatter = new Intl.DateTimeFormat("en-AU", {
	day: "numeric",
	month: "long",
	year: "numeric"
});

export function formatDocumentDateLabel(date: Temporal.Instant | Temporal.PlainDate | number) {
	return documentDateFormatter.format(
		date instanceof Temporal.Instant ? date.epochMilliseconds : date
	);
}

export function formatCalendarDate(value: string) {
	return formatDocumentDateLabel(Temporal.PlainDate.from(value));
}

interface DocumentAddonsInput extends BookingAddonQuantities {
	addons: BookingAddon[];
}

export function formatDocumentAddons(input: DocumentAddonsInput, includeAmounts = false) {
	const addonQuantities = pickBookingAddonQuantities(input);

	return (
		input.addons
			.map((addon) => {
				const quantity = getAddonQuantity(addon, addonQuantities);
				const quantityLabel = quantity > 1 ? ` x ${quantity}` : "";

				const amountLabel = includeAmounts
					? ` (${getAddonAmount(addon, addonQuantities).toFixed(2)})`
					: "";

				return `${getCustomerAddonDisplayLabel(addon)}${quantityLabel}${amountLabel}`;
			})
			.join(", ") || "No add-ons selected"
	);
}

export function buildSessionDocumentLineItems(
	input: BookingInvoiceBuilderInput,
	baseAmount: number
): BookingInvoiceLineItem[] {
	const addonQuantities = pickBookingAddonQuantities(input);

	return [
		...(input.service
			? [
					{
						amount: baseAmount,
						description: `${input.service} Podcast Studio Hire (${input.duration})`,
						quantity: 1,
						rate: baseAmount
					}
				]
			: []),
		...input.addons.map((addon) => ({
			amount: getAddonAmount(addon, addonQuantities),
			description: getCustomerAddonDisplayLabel(addon),
			quantity: getAddonQuantity(addon, addonQuantities),
			rate: ADDON_PRICES[addon]
		}))
	];
}

export function buildDocumentCustomer({
	abn,
	accountName,
	email,
	name,
	phone
}: BookingDocumentCustomer) {
	return { abn, accountName, email, name, phone };
}
