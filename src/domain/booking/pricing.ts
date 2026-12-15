import { type BookingAddon, type BookingDuration } from "#/domain/booking/catalog";
import {
	getBookingAddonQuantityForForm,
	type BookingAddonQuantities,
	pickBookingAddonQuantities
} from "#/domain/booking/addon-quantities";
import {
	getPackagePriceSubtotalBeforeDiscount,
	getSessionPriceAmounts
} from "#/domain/booking/billable-line-items";
import { PACKAGE_PLANS, PACKAGE_SIZES, type PackageSize } from "#/domain/booking/price-constants";

export function isPackageSize(value: unknown): value is PackageSize {
	return PACKAGE_SIZES.some((size) => size === value);
}

interface PackageAmounts {
	discountAmount: number;
	discountPercent: number;
	packageSize: PackageSize;
	packageSubtotalAmount: number;
	singleSessionAmount: number;
	totalDueAmount: number;
}

interface PackagePricingValues extends BookingAddonQuantities {
	addons: readonly BookingAddon[];
	duration: BookingDuration | "";
	packageSize: PackageSize;
	includeDiscount?: boolean;
}

interface BookingTotalValues extends BookingAddonQuantities {
	addons: readonly BookingAddon[];
	duration: string;
}

const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

function roundMoneyAmount(amount: number) {
	return Math.round(amount * 100) / 100;
}

export function getBookingTotal(values: BookingTotalValues) {
	const addonQuantities = pickBookingAddonQuantities(values);

	return getSessionPriceAmounts({
		duration: values.duration,
		addons: values.addons,
		addonQuantity: (addon) => getBookingAddonQuantityForForm(addon, addonQuantities)
	}).subtotalAmount;
}

export function calculatePackageAmounts(values: PackagePricingValues): PackageAmounts {
	const plan = PACKAGE_PLANS[values.packageSize];
	const singleSessionAmount = getBookingTotal(values);
	const addonQuantities = pickBookingAddonQuantities(values);

	const packageSubtotalAmount = getPackagePriceSubtotalBeforeDiscount({
		duration: values.duration,
		packageSize: values.packageSize,
		addons: values.addons,
		addonQuantityPerSession: (addon) => getBookingAddonQuantityForForm(addon, addonQuantities)
	});

	const discountAmount =
		values.includeDiscount === false
			? 0
			: roundMoneyAmount(packageSubtotalAmount * (plan.discountPercent / 100));

	return {
		discountAmount,
		discountPercent: plan.discountPercent,
		packageSize: values.packageSize,
		packageSubtotalAmount,
		singleSessionAmount,
		totalDueAmount: roundMoneyAmount(packageSubtotalAmount - discountAmount)
	};
}

export function getPackageExpiresAt(paidAt: number, packageSize: PackageSize) {
	const plan = PACKAGE_PLANS[packageSize];

	return paidAt + plan.validityDays * MILLISECONDS_PER_DAY;
}
