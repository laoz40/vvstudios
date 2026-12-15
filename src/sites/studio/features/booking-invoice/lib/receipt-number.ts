import { formatBookingInvoiceNumber } from "#studio/features/booking-invoice/lib/build-booking-invoice-data";

interface ReceiptNumberSource {
	_id: string;
	receiptNumber?: string;
}

interface BookingReceiptDisplaySource extends ReceiptNumberSource {
	packageId?: string;
	paymentCompletedAt?: number;
	bookingConfirmedAt?: number;
	status: string;
}

export function resolveBookingReceiptNumberForDisplay(
	booking: BookingReceiptDisplaySource
): string | undefined {
	if (booking.receiptNumber !== undefined && booking.receiptNumber.length > 0) {
		return booking.receiptNumber;
	}

	if (booking.packageId !== undefined) {
		return undefined;
	}

	if (booking.status !== "confirmed" && booking.status !== "email_failed") {
		return undefined;
	}

	const paidAt = booking.paymentCompletedAt ?? booking.bookingConfirmedAt;

	if (paidAt === undefined) {
		return undefined;
	}

	return formatBookingInvoiceNumber(booking._id, paidAt);
}

export function bookingReceiptPaidAt(
	booking: {
		paymentCompletedAt?: number;
		bookingConfirmedAt?: number;
		pendingPaymentCreatedAt: number;
	},
	fallbackPaidAt = booking.pendingPaymentCreatedAt
) {
	return booking.paymentCompletedAt ?? booking.bookingConfirmedAt ?? fallbackPaidAt;
}

export function resolveReceiptNumber(record: ReceiptNumberSource, paidAt: number) {
	if (record.receiptNumber !== undefined && record.receiptNumber.length > 0) {
		return record.receiptNumber;
	}

	return formatBookingInvoiceNumber(record._id, paidAt);
}
