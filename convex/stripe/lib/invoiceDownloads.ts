import { err, ok } from "neverthrow";
import type { Doc } from "#convex/_generated/dataModel";
import { isConfirmedSessionStatus, isPaidPackageStatus } from "#convex/shared/lib/status";

export const INVOICE_DOWNLOAD_EXPIRY_MS = 60 * 60 * 1000;

function bookingReceiptCreatedAt(booking: Doc<"bookings">) {
	return (
		booking.paymentCompletedAt ?? booking.bookingConfirmedAt ?? booking.pendingPaymentCreatedAt
	);
}

function validateExpiringDownload<T extends string>(
	isValid: boolean,
	invalidReason: T,
	createdAt: number | undefined,
	now: number
) {
	if (!isValid) {
		return err({ reason: invalidReason });
	}

	if (!createdAt || now - createdAt > INVOICE_DOWNLOAD_EXPIRY_MS) {
		return err({ reason: "INVOICE_DOWNLOAD_EXPIRED" as const });
	}

	return ok(createdAt);
}

export function validateAdminBookingReceipt(booking: Doc<"bookings">) {
	const receiptCreatedAt = bookingReceiptCreatedAt(booking);

	if (!isConfirmedSessionStatus(booking.status) || !receiptCreatedAt) {
		return err({ reason: "BOOKING_NOT_CONFIRMED" as const });
	}

	return ok({ booking, receiptCreatedAt });
}

export function validateAdminPackageReceipt(packageRecord: Doc<"packages">) {
	const receiptCreatedAt = packageRecord.paidAt;

	if (!isPaidPackageStatus(packageRecord.status) || !receiptCreatedAt) {
		return err({ reason: "PACKAGE_NOT_PAID" as const });
	}

	return ok({ packageRecord, receiptCreatedAt });
}

export interface InvoicePdfPayload {
	content: ArrayBuffer;
	contentType: string;
	filename: string;
}

export function toInvoicePdfPayload(
	pdfContent: Uint8Array<ArrayBuffer>,
	metadata: { contentType: string; filename: string }
): InvoicePdfPayload {
	return {
		content: pdfContent.buffer.slice(
			pdfContent.byteOffset,
			pdfContent.byteOffset + pdfContent.byteLength
		),
		contentType: metadata.contentType,
		filename: metadata.filename
	};
}

export function validateBookingInvoiceDownload(booking: Doc<"bookings">, now: number) {
	return validateExpiringDownload(
		isConfirmedSessionStatus(booking.status),
		"BOOKING_NOT_CONFIRMED" as const,
		bookingReceiptCreatedAt(booking),
		now
	).map((invoiceCreatedAt) => ({ booking, invoiceCreatedAt }));
}

export function validatePackageReceiptDownload(packageFromDb: Doc<"packages">, now: number) {
	return validateExpiringDownload(
		isPaidPackageStatus(packageFromDb.status),
		"PACKAGE_NOT_PAID" as const,
		packageFromDb.paidAt,
		now
	).map((receiptCreatedAt) => ({ packageRecord: packageFromDb, receiptCreatedAt }));
}
