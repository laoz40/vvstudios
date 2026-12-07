"use node";

import { ok, okAsync, safeTry, type ResultAsync } from "neverthrow";
import type { Doc } from "#convex/_generated/dataModel";
import {
	createBookingReceiptArtifactsForBooking,
	createPackageReceiptArtifacts,
	renderBookingReceiptEmail,
	type PackageInvoiceInput
} from "#convex/booking/lib/bookingArtifacts";
import {
	buildPackageReceiptEmailOptions,
	buildPackageReceiptHostEmailArgs,
	sendBookingReceiptCustomerEmail,
	sendPackageReceiptCustomerEmail,
	type BookingReceiptEmailOptions,
	type PackageReceiptEmailOptions
} from "#convex/booking/lib/receiptEmailPipeline";
import { renderBookingReceiptPdfInNode } from "#convex/booking/lib/invoicePdfRender";
import { bookingReceiptPaidAt } from "#studio/features/booking-invoice/lib/receipt-number";
import { buildSessionHostDetailsEmailArgs } from "#convex/shared/lib/email/hostEmailArgs";
import {
	sendPackageHostDetailsEmail,
	sendSessionHostDetailsEmail
} from "#convex/email/services/hostBookingEmails";

export type ReceiptEmailError = {
	reason:
		| "EMAIL_REQUEST_FAILED"
		| "EMAIL_RESPONSE_FAILED"
		| "INVALID_BOOKING_DATA"
		| "EMAIL_RENDER_FAILED"
		| "RECEIPT_PDF_RENDER_FAILED";
};

export function sendBookingReceiptEmailsForBooking(
	booking: Doc<"bookings">,
	options: BookingReceiptEmailOptions
): ResultAsync<{ receiptNumber: string }, ReceiptEmailError> {
	return safeTry(async function* () {
		const receipt = yield* createBookingReceiptArtifactsForBooking(
			booking,
			bookingReceiptPaidAt(booking, booking.pendingPaymentCreatedAt),
			options
		);

		const { artifacts } = receipt;
		const emailHtml = yield* renderBookingReceiptEmail(artifacts.data);
		const pdfContent = yield* renderBookingReceiptPdfInNode(artifacts.data);
		yield* sendBookingReceiptCustomerEmail(booking, artifacts, pdfContent, emailHtml);

		const receiptNumber = artifacts.data.receipt.number;

		yield* sendSessionHostDetailsEmail(
			buildSessionHostDetailsEmailArgs(booking._id, receipt.booking, receiptNumber, options)
		).orElse(() => okAsync(null));

		return ok({ receiptNumber });
	});
}

export function sendPackageReceiptEmailsForPackage(
	packageRecord: PackageInvoiceInput,
	paidAt: number,
	options: PackageReceiptEmailOptions
): ResultAsync<{ receiptNumber: string }, ReceiptEmailError> {
	return safeTry(async function* () {
		const { artifacts } = yield* createPackageReceiptArtifacts(
			packageRecord,
			paidAt,
			buildPackageReceiptEmailOptions(options)
		);

		const emailHtml = yield* renderBookingReceiptEmail(artifacts.data);
		const pdfContent = yield* renderBookingReceiptPdfInNode(artifacts.data);
		yield* sendPackageReceiptCustomerEmail(packageRecord, paidAt, artifacts, pdfContent, emailHtml);

		const receiptNumber = artifacts.data.receipt.number;

		yield* sendPackageHostDetailsEmail(
			buildPackageReceiptHostEmailArgs(packageRecord, paidAt, options, receiptNumber)
		).orElse(() => okAsync(null));

		return ok({ receiptNumber });
	});
}
