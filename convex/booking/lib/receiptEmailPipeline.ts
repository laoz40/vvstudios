import { env } from "#convex/env";
import type { Doc } from "#convex/_generated/dataModel";
import { sendEmail } from "#convex/shared/lib/email/emailSend";
import { formatTimestampDateLong } from "#/domain/time/studio-time";
import type { PackageInvoiceInput } from "#convex/booking/lib/bookingArtifacts";
import { formatSessionDateShort } from "#/domain/time/studio-time";
import { pickBookingAddonQuantities } from "#/domain/booking/addon-quantities";
import type {
	SendPackageHostDetailsEmailArgs,
	SendSessionHostDetailsEmailArgs
} from "#convex/shared/lib/email/emailRenders";

interface ReceiptEmailArtifacts {
	pdf: { contentType: string; filename: string };
}

export interface BookingReceiptEmailOptions {
	leadTimeMinutes: number;
	reschedule?: SendSessionHostDetailsEmailArgs["reschedule"];
	rescheduleUrl?: string;
	skipHostEmail?: boolean;
}

export interface PackageReceiptEmailOptions {
	expiresAt?: number;
	leadTimeMinutes: number;
	scheduleUrl: string;
	skipHostEmail?: boolean;
}

export function buildPackageReceiptEmailOptions(options: PackageReceiptEmailOptions) {
	return {
		leadTimeMinutes: options.leadTimeMinutes,
		scheduleUrl: options.scheduleUrl,
		scheduleExpiresAtLabel:
			options.expiresAt === undefined
				? undefined
				: formatTimestampDateLong(options.expiresAt, env.GOOGLE_CALENDAR_TIMEZONE, "long")
	};
}

export function sendBookingReceiptCustomerEmail(
	booking: Doc<"bookings">,
	artifacts: ReceiptEmailArtifacts,
	pdfContent: Uint8Array,
	emailHtml: string
) {
	return sendEmail({
		to: [booking.email],
		subject: "Studio booking confirmed - " + formatSessionDateShort(booking.date),
		html: emailHtml,
		attachments: [{ ...artifacts.pdf, content: pdfContent }],
		logContext: { operation: "email.sendBookingReceipt", bookingId: booking._id }
	});
}

export function sendPackageReceiptCustomerEmail(
	packageRecord: PackageInvoiceInput,
	paidAt: number,
	artifacts: ReceiptEmailArtifacts,
	pdfContent: Uint8Array,
	emailHtml: string
) {
	return sendEmail({
		to: [packageRecord.email],
		subject:
			"Your " +
			packageRecord.packageSize +
			"-Session Package confirmed. Schedule your sessions (" +
			formatTimestampDateLong(paidAt, env.GOOGLE_CALENDAR_TIMEZONE) +
			")",
		html: emailHtml,
		attachments: [{ ...artifacts.pdf, content: pdfContent }],
		logContext: { operation: "email.sendPackageReceipt", packageId: packageRecord._id }
	});
}

export function buildPackageReceiptHostEmailArgs(
	packageRecord: PackageInvoiceInput,
	paidAt: number,
	options: { skipHostEmail?: boolean },
	receiptNumber: string
): SendPackageHostDetailsEmailArgs | null {
	if (options.skipHostEmail) return null;

	return {
		packageId: packageRecord._id,
		invoiceNumber: receiptNumber,
		name: packageRecord.name,
		email: packageRecord.email,
		phone: packageRecord.phone,
		accountName: packageRecord.accountName,
		abn: packageRecord.abn,
		duration: packageRecord.duration,
		addons: packageRecord.addons,
		...pickBookingAddonQuantities(packageRecord),
		notes: packageRecord.notes,
		packageSize: packageRecord.packageSize,
		invoiceDueAt: paidAt
	};
}
