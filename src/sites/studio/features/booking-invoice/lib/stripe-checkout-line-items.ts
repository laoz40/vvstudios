import { err, ok, type Result } from "neverthrow";
import {
	pickBookingAddonQuantities,
	type BookingAddonQuantities,
	getBookingAddonQuantityForForm as getBookingAddonQuantity
} from "#/domain/booking/addon-quantities";
import { type BookingAddon, isDurationOption } from "#/domain/booking/catalog";
import {
	buildPackagePriceLines,
	buildSessionPriceLines
} from "#/domain/booking/billable-line-items";
import { BOOKING_INVOICE_CURRENCY, type PackageSize } from "#/domain/booking/price-constants";
import { calculatePackageAmounts } from "#/domain/booking/pricing";

export interface SessionCheckoutLineItem {
	quantity: number;
	price_data: { currency: string; unit_amount: number; product_data: { name: string } };
}

function audToStripeUnitAmount(amount: number) {
	return Math.round(amount * 100);
}

function toSessionCheckoutLineItem(pricedLine: {
	description: string;
	quantity: number;
	unitAmount: number;
}): SessionCheckoutLineItem {
	return {
		quantity: pricedLine.quantity,
		price_data: {
			currency: BOOKING_INVOICE_CURRENCY.toLowerCase(),
			unit_amount: audToStripeUnitAmount(pricedLine.unitAmount),
			product_data: { name: pricedLine.description }
		}
	};
}

export interface BuildSessionCheckoutLineItemsInput extends BookingAddonQuantities {
	duration: string;
	addons: readonly BookingAddon[];
}

interface BuildSessionCheckoutLineItemsError {
	reason: "BOOKING_INVALID_DURATION";
}

export function buildSessionCheckoutLineItems(
	input: BuildSessionCheckoutLineItemsInput
): Result<SessionCheckoutLineItem[], BuildSessionCheckoutLineItemsError> {
	if (!isDurationOption(input.duration)) {
		return err({ reason: "BOOKING_INVALID_DURATION" });
	}

	const addonQuantities = pickBookingAddonQuantities(input);

	const lineItems = buildSessionPriceLines({
		duration: input.duration,
		addons: input.addons,
		addonQuantity: (addon) => getBookingAddonQuantity(addon, addonQuantities)
	}).map((pricedLine) => toSessionCheckoutLineItem(pricedLine));

	return ok(lineItems);
}

export interface PackageCheckoutDiscount {
	amount: number;
	description: string;
}

export interface PackageCheckoutLineItems {
	discount: PackageCheckoutDiscount;
	lineItems: SessionCheckoutLineItem[];
}

interface PackageCheckoutPricing {
	duration: string;
	addons: readonly BookingAddon[];
	packageSize: PackageSize;
	essentialEditQuantity?: string;
	completeEditQuantity?: string;
	clipsPackageQuantity?: string;
	handcraftedClipsQuantity?: string;
}

interface BuildPackageCheckoutLineItemsError {
	reason: "BOOKING_INVALID_DURATION";
}

export function buildPackageCheckoutLineItems(
	packageFromDb: PackageCheckoutPricing
): Result<PackageCheckoutLineItems, BuildPackageCheckoutLineItemsError> {
	if (!isDurationOption(packageFromDb.duration)) {
		return err({ reason: "BOOKING_INVALID_DURATION" });
	}

	const addonQuantities = pickBookingAddonQuantities(packageFromDb);

	const packageAmounts = calculatePackageAmounts({
		addons: [...packageFromDb.addons],
		duration: packageFromDb.duration,
		packageSize: packageFromDb.packageSize,
		...addonQuantities
	});

	const lineItems = buildPackagePriceLines({
		duration: packageFromDb.duration,
		packageSize: packageFromDb.packageSize,
		addons: packageFromDb.addons,
		addonQuantityPerSession: (addon) => getBookingAddonQuantity(addon, addonQuantities)
	}).map((pricedLine) => toSessionCheckoutLineItem(pricedLine));

	return ok({
		discount: {
			amount: packageAmounts.discountAmount,
			description: `${packageAmounts.discountPercent}% package discount`
		},
		lineItems
	});
}
