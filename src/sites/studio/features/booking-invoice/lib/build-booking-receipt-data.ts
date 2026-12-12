import {
	buildDocumentCustomer,
	buildSessionDocumentLineItems,
	formatCalendarDate,
	formatDocumentAddons,
	formatDocumentDateLabel
} from "#studio/features/booking-invoice/lib/booking-document-data";
import { BOOKING_INVOICE_CURRENCY } from "#/domain/booking/price-constants";
import { pickBookingAddonQuantities } from "#/domain/booking/addon-quantities";
import { formatNoticeWindowLabel } from "#/domain/booking/availability";
import {
	BOOKING_INVOICE_BUSINESS,
	BOOKING_RECEIPT_NOTES,
	getPackageCancellationPolicy,
	BOOKING_RECEIPT_TITLE
} from "#studio/features/booking-invoice/lib/constants";
import { calculateBookingReceiptAmounts } from "#studio/features/booking-invoice/lib/calculate-booking-receipt-amounts";
import type {
	BookingReceiptBuilderInput,
	BookingReceiptData,
	PackageReceiptBuilderInput
} from "#studio/features/booking-invoice/lib/types";

export function buildBookingReceiptData(input: BookingReceiptBuilderInput): BookingReceiptData {
	const amounts = calculateBookingReceiptAmounts({
		duration: input.duration,
		addons: input.addons,
		...pickBookingAddonQuantities(input),
		includeBaseAmount: Boolean(input.service)
	});

	const bookingDateLabel = formatCalendarDate(input.date);
	const receiptDate = input.createdAt ?? Date.now();
	const receiptDateLabel = formatDocumentDateLabel(receiptDate);

	const noticeWindowLabel = formatNoticeWindowLabel(input.leadTimeMinutes);

	return {
		kind: "booking",
		amounts,
		booking: {
			addons: input.addons,
			addonsSummary: formatDocumentAddons(input),
			bookingDate: input.date,
			bookingDateLabel,
			duration: input.duration,
			service: input.service,
			time: input.time
		},
		branding: BOOKING_INVOICE_BUSINESS,
		customer: buildDocumentCustomer(input),
		lineItems: buildSessionDocumentLineItems(input, amounts.baseAmount),
		notes: { cancellationPolicy: BOOKING_RECEIPT_NOTES.getCancellationPolicy(noticeWindowLabel) },
		receipt: {
			number: input.receiptNumber,
			receiptDate: Temporal.Instant.fromEpochMilliseconds(receiptDate).toString({
				fractionalSecondDigits: 3
			}),
			receiptDateLabel,
			title: BOOKING_RECEIPT_TITLE
		},
		rescheduleUrl: input.rescheduleUrl
	};
}

export function buildPackageReceiptData(input: PackageReceiptBuilderInput): BookingReceiptData {
	const receiptDateLabel = formatDocumentDateLabel(input.paidAt);
	const noticeWindowLabel = formatNoticeWindowLabel(input.leadTimeMinutes);

	return {
		kind: "package",
		amounts: {
			addonsAmount: 0,
			baseAmount: input.packageSubtotalAmount,
			currency: BOOKING_INVOICE_CURRENCY,
			subtotalAmount: input.packageSubtotalAmount,
			totalPaidAmount: input.totalDueAmount
		},
		booking: {
			addons: input.addons,
			addonsSummary: formatDocumentAddons(input),
			bookingDate: "unscheduled",
			bookingDateLabel: "To be scheduled after payment",
			duration: input.duration,
			time: "To be scheduled"
		},
		branding: BOOKING_INVOICE_BUSINESS,
		customer: buildDocumentCustomer(input),
		lineItems: input.invoiceLineItems,
		notes: { cancellationPolicy: getPackageCancellationPolicy(noticeWindowLabel) },
		leadTimeMinutes: input.leadTimeMinutes,
		package: { size: input.packageSize, discountAmount: input.discountAmount },
		receipt: {
			number: input.receiptNumber,
			receiptDate: Temporal.Instant.fromEpochMilliseconds(input.paidAt).toString({
				fractionalSecondDigits: 3
			}),
			receiptDateLabel,
			title: BOOKING_RECEIPT_TITLE
		},
		scheduleExpiresAtLabel: input.scheduleExpiresAtLabel,
		scheduleUrl: input.scheduleUrl
	};
}
