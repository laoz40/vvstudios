import {
	buildDocumentCustomer,
	buildSessionDocumentLineItems,
	formatCalendarDate,
	formatDocumentAddons,
	formatDocumentDateLabel
} from "#studio/features/booking-invoice/lib/booking-document-data";
import { ADDON_PRICES, DURATION_PRICES } from "#/domain/booking/price-constants";
import { getCustomerAddonDisplayLabel } from "#/domain/booking/catalog";
import {
	pickBookingAddonQuantities,
	type BookingAddonQuantities
} from "#/domain/booking/addon-quantities";
import {
	BOOKING_DEPOSIT_AMOUNT,
	BOOKING_INVOICE_BUSINESS,
	BOOKING_INVOICE_NOTES,
	BOOKING_INVOICE_PAYMENT,
	BOOKING_INVOICE_TITLE
} from "#studio/features/booking-invoice/lib/constants";
import { formatNoticeWindowLabel } from "#/domain/booking/availability";
import { formatDateValue, startOfToday } from "#/domain/time/studio-time";
import {
	calculateBookingInvoiceAmounts,
	getAddonAmount,
	getAddonQuantity
} from "#studio/features/booking-invoice/lib/calculate-booking-invoice-amounts";
import type {
	BookingInvoiceBuilderInput,
	BookingInvoiceData,
	BookingInvoiceLineItem
} from "#studio/features/booking-invoice/lib/types";

export function formatBookingInvoiceNumber(invoiceId: string, invoiceDate: number) {
	const datePart = formatDateValue(startOfToday(invoiceDate)).replaceAll("-", "");

	const suffix = invoiceId
		.replace(/[^a-zA-Z0-9]/g, "")
		.toUpperCase()
		.slice(-4);

	return `VV-${datePart}-${suffix}`;
}

function buildPackageInvoiceLineItems(input: {
	addonLineItems: BookingInvoiceLineItem[];
	baseSessionAmount: number;
	discountAmount: number;
	discountPercent: number;
	duration?: BookingInvoiceBuilderInput["duration"];
	packageSize: number;
}): BookingInvoiceLineItem[] {
	const baseLineItems = input.duration
		? [
				{
					amount: input.baseSessionAmount * input.packageSize,
					description: `Studio Hire (${input.duration})`,
					quantity: input.packageSize,
					rate: input.baseSessionAmount
				}
			]
		: [];

	const discountLineItems =
		input.discountAmount > 0
			? [
					{
						amount: -input.discountAmount,
						description: `${input.discountPercent}% package discount`,
						quantity: 1,
						rate: -input.discountAmount
					}
				]
			: [];

	return [...baseLineItems, ...input.addonLineItems, ...discountLineItems];
}

interface PackageInvoiceLineItemSnapshotInput extends BookingAddonQuantities {
	addons: BookingInvoiceBuilderInput["addons"];
	discountAmount: number;
	discountPercent: number;
	duration: BookingInvoiceBuilderInput["duration"] | "";
	packageSize: number;
}

export function createPackageInvoiceLineItemSnapshot(
	input: PackageInvoiceLineItemSnapshotInput
): BookingInvoiceLineItem[] {
	const addonQuantities = pickBookingAddonQuantities(input);

	const addonLineItems = input.addons.map((addon) => {
		const quantityPerSession = getAddonQuantity(addon, addonQuantities);
		const totalQuantity = input.packageSize * quantityPerSession;

		return {
			amount: getAddonAmount(addon, addonQuantities) * input.packageSize,
			description: `${getCustomerAddonDisplayLabel(addon)} add-on`,
			quantity: totalQuantity,
			rate: ADDON_PRICES[addon]
		};
	});

	return buildPackageInvoiceLineItems({
		addonLineItems,
		baseSessionAmount: input.duration ? DURATION_PRICES[input.duration] : 0,
		discountAmount: input.discountAmount,
		discountPercent: input.discountPercent,
		duration: input.duration || undefined,
		packageSize: input.packageSize
	});
}

export function createStoredAmountPackageInvoiceLineItemSnapshot(input: {
	discountAmount: number;
	discountPercent: number;
	duration: BookingInvoiceBuilderInput["duration"];
	packageSize: number;
	packageSubtotalAmount: number;
	singleSessionAmount: number;
}): BookingInvoiceLineItem[] {
	return [
		{
			amount: input.packageSubtotalAmount,
			description: `Studio Hire (${input.duration})`,
			quantity: input.packageSize,
			rate: input.singleSessionAmount
		},
		{
			amount: -input.discountAmount,
			description: `${input.discountPercent}% package discount`,
			quantity: 1,
			rate: -input.discountAmount
		}
	];
}

export function buildBookingInvoiceData(input: BookingInvoiceBuilderInput): BookingInvoiceData {
	const computedAmounts = calculateBookingInvoiceAmounts({
		duration: input.duration,
		addons: input.addons,
		...pickBookingAddonQuantities(input),
		includeBaseAmount: Boolean(input.service),
		includeDepositLineItem: input.includeDepositLineItem !== false
	});

	const customTotalDueAmount = input.customTotalDueAmount;

	const manualPriceAdjustmentAmount =
		customTotalDueAmount === undefined ? 0 : customTotalDueAmount - computedAmounts.totalDueAmount;

	const amounts = {
		...computedAmounts,
		subtotalAmount: computedAmounts.subtotalAmount + manualPriceAdjustmentAmount,
		totalDueAmount: customTotalDueAmount ?? computedAmounts.totalDueAmount
	};

	const bookingDateLabel = formatCalendarDate(input.date);
	const dueDate = input.dueDate ?? input.date;
	const invoiceDate = input.createdAt ?? Date.now();
	const invoiceDateLabel = formatDocumentDateLabel(invoiceDate);
	const dueDateLabel = formatCalendarDate(dueDate);

	const lineItems: BookingInvoiceLineItem[] = [
		...buildSessionDocumentLineItems(input, amounts.baseAmount),
		...(input.includeDepositLineItem === false
			? []
			: [
					{
						amount: -BOOKING_DEPOSIT_AMOUNT,
						description: "Deposit paid",
						quantity: 1,
						rate: -BOOKING_DEPOSIT_AMOUNT
					}
				]),
		...(manualPriceAdjustmentAmount === 0
			? []
			: [
					{
						amount: manualPriceAdjustmentAmount,
						description: "Manual price adjustment",
						quantity: 1,
						rate: manualPriceAdjustmentAmount
					}
				])
	];

	const noticeWindowLabel = formatNoticeWindowLabel(input.leadTimeMinutes);

	return {
		amounts,
		booking: {
			addons: input.addons,
			addonsSummary: formatDocumentAddons(input, true),
			bookingDate: input.date,
			bookingDateLabel,
			duration: input.duration,
			service: input.service,
			time: input.time
		},
		branding: BOOKING_INVOICE_BUSINESS,
		customer: buildDocumentCustomer(input),
		invoice: {
			dueDate,
			dueDateLabel,
			invoiceDate: Temporal.Instant.fromEpochMilliseconds(invoiceDate).toString({
				fractionalSecondDigits: 3
			}),
			invoiceDateLabel,
			number: input.invoiceNumber ?? formatBookingInvoiceNumber(input.bookingId, invoiceDate),
			title: BOOKING_INVOICE_TITLE
		},
		lineItems,
		notes: {
			cancellationPolicy: BOOKING_INVOICE_NOTES.getCancellationPolicy(noticeWindowLabel),
			paymentNote: BOOKING_INVOICE_NOTES.paymentNote
		},
		payment: {
			accountNumber: BOOKING_INVOICE_PAYMENT.accountNumber,
			bankTransferLabel: BOOKING_INVOICE_PAYMENT.bankTransferLabel,
			bsb: BOOKING_INVOICE_PAYMENT.bsb,
			payId: BOOKING_INVOICE_PAYMENT.payId,
			payIdLabel: BOOKING_INVOICE_PAYMENT.payIdLabel
		},
		rescheduleUrl: input.rescheduleUrl
	};
}
