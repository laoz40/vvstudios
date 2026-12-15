import { isDurationOption, type BookingAddon } from "#/domain/booking/catalog";
import {
	formatEditingAddonList,
	type BookingAddonQuantities,
	pickBookingAddonQuantities
} from "#/domain/booking/addon-quantities";
import { DURATION_PRICES } from "#/domain/booking/price-constants";
import { BOOKING_DEPOSIT_AMOUNT } from "#studio/features/booking-invoice/lib/constants";
import { getAddonAmount } from "#studio/features/booking-invoice/lib/calculate-booking-invoice-amounts";
import { formatAud } from "#/domain/booking/money";

interface CustomInvoiceAddonsInput extends BookingAddonQuantities {
	addons: readonly BookingAddon[];
}

interface CustomInvoiceTotalInput extends CustomInvoiceAddonsInput {
	service?: string;
	duration: string;
	includeDepositLineItem: boolean;
	customTotalDueAmount?: number;
}

export function formatCustomInvoiceAddonText(input: CustomInvoiceAddonsInput) {
	if (input.addons.length === 0) {
		return "";
	}

	return ` · ${formatEditingAddonList(input.addons, pickBookingAddonQuantities(input))}`;
}

export function formatCustomInvoiceTotal(input: CustomInvoiceTotalInput) {
	const serviceAmount =
		input.service && isDurationOption(input.duration) ? DURATION_PRICES[input.duration] : 0;

	const addonsAmount = input.addons.reduce(
		(total, addon) => total + getAddonAmount(addon, input),
		0
	);

	const depositAmount = input.includeDepositLineItem ? BOOKING_DEPOSIT_AMOUNT : 0;
	const computedTotal = Math.max(serviceAmount + addonsAmount - depositAmount, 0);

	return formatAud(input.customTotalDueAmount ?? computedTotal);
}
