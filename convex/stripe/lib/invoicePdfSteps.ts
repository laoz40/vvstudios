"use node";

import { err, type ResultAsync } from "neverthrow";
import { internal } from "#convex/_generated/api";
import type { Doc } from "#convex/_generated/dataModel";
import type { ActionCtx } from "#convex/_generated/server";
import {
	renderBookingInvoicePdfInNode,
	renderBookingReceiptPdfInNode
} from "#convex/booking/lib/invoicePdfRender";

import { fromConvexTuple } from "#convex/shared/lib/result";

import {
	toInvoicePdfPayload,
	validateBookingInvoiceDownload,
	validatePackageReceiptDownload
} from "#convex/stripe/lib/invoiceDownloads";

interface PdfArtifactsValue<TData> {
	artifacts: { data: TData; pdf: { contentType: string; filename: string } };
}

function loadValidatedPublicBookingInvoice(booking: Doc<"bookings">) {
	return validateBookingInvoiceDownload(booking, Date.now()).map(
		({ booking: validatedBooking, invoiceCreatedAt }) => ({
			booking: validatedBooking,
			downloadCreatedAt: invoiceCreatedAt
		})
	);
}

export function resolvePublicBookingInvoiceDownload(booking: Doc<"bookings"> | null) {
	return booking
		? loadValidatedPublicBookingInvoice(booking)
		: err({ reason: "BOOKING_NOT_FOUND" as const });
}

export function renderReceiptPdfPayloadFromArtifacts(
	value: PdfArtifactsValue<Parameters<typeof renderBookingReceiptPdfInNode>[0]>
) {
	return renderBookingReceiptPdfInNode(value.artifacts.data).map(
		(pdfContent: Parameters<typeof toInvoicePdfPayload>[0]) =>
			toInvoicePdfPayload(pdfContent, value.artifacts.pdf)
	);
}

export function renderInvoicePdfPayloadFromArtifacts(
	value: PdfArtifactsValue<Parameters<typeof renderBookingInvoicePdfInNode>[0]>
) {
	return renderBookingInvoicePdfInNode(value.artifacts.data).map(
		(pdfContent: Parameters<typeof toInvoicePdfPayload>[0]) =>
			toInvoicePdfPayload(pdfContent, value.artifacts.pdf)
	);
}

export function validatePublicPackageReceiptDownload(packageRecord: Doc<"packages">) {
	return validatePackageReceiptDownload(packageRecord, Date.now());
}

export function queryBookingByStripeSession(
	ctx: ActionCtx,
	stripeSessionId: string
): ResultAsync<Doc<"bookings"> | null, never> {
	return fromConvexTuple(
		ctx.runQuery(internal.sessions.checkout.getSessionByStripeSessionId, { stripeSessionId })
	);
}
