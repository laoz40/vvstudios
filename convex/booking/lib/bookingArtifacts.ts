import { err, ok, type Result } from "neverthrow";
import type { Doc, Id } from "#convex/_generated/dataModel";
import type { BookingAddonQuantities } from "#/domain/booking/addon-quantities";
import type { BookingAddon } from "#/domain/booking/catalog";
import type { PackageSize } from "#/domain/booking/price-constants";
import {
	bookingSchema,
	packageFormSchema,
	type BookingFormValues
} from "#studio/features/booking-form/lib/booking-form-model";
import {
	buildBookingInvoiceData,
	createStoredAmountPackageInvoiceLineItemSnapshot
} from "#studio/features/booking-invoice/lib/build-booking-invoice-data";
import {
	buildBookingReceiptData,
	buildPackageReceiptData
} from "#studio/features/booking-invoice/lib/build-booking-receipt-data";
import { createElement } from "react";
import { BookingReceiptEmail } from "#studio/emails/BookingReceiptEmail";
import { renderEmailHtml } from "#convex/shared/lib/email/emailRenders";
import {
	bookingReceiptPaidAt,
	resolveReceiptNumber
} from "#studio/features/booking-invoice/lib/receipt-number";
import type {
	BookingInvoiceLineItem,
	BookingReceiptData
} from "#studio/features/booking-invoice/lib/types";
import { logError } from "#convex/shared/lib/logger";

export interface PackageReceiptArtifactOptions {
	leadTimeMinutes: number;
	scheduleExpiresAtLabel?: string;
	scheduleUrl?: string;
}

export interface PackageAdjustmentInvoiceInput {
	adjustment: Extract<Doc<"packageAdjustments">, { outcome: "invoice_required" }>;
	packageRecord: Doc<"packages">;
}

export interface PackageInvoiceInput extends BookingAddonQuantities {
	_id: Id<"packages">;
	name: string;
	phone: string;
	accountName: string;
	abn?: string;
	email: string;
	duration: string;
	addons: BookingAddon[];
	notes?: string;
	packageSize: PackageSize;
	createdAt: number;
	receiptNumber?: string;
	singleSessionAmount: number;
	packageSubtotalAmount: number;
	discountPercent: number;
	discountAmount: number;
	totalDueAmount: number;
	invoiceLineItems?: BookingInvoiceLineItem[];
}

function getCustomInvoiceQuantityDefault(
	booking: Doc<"bookings">,
	customInvoice: Doc<"customInvoices"> | undefined,
	field:
		| "essentialEditQuantity"
		| "completeEditQuantity"
		| "clipsPackageQuantity"
		| "handcraftedClipsQuantity"
) {
	if (customInvoice?.[field] !== undefined) {
		return customInvoice[field];
	}

	return booking[field] ?? "";
}

function getCustomInvoiceFieldDefaults(
	booking: Doc<"bookings">,
	customInvoice: Doc<"customInvoices"> | undefined
) {
	return {
		duration: customInvoice?.duration ?? booking.duration,
		// Custom invoices may intentionally omit studio hire and contain only add-ons.
		// Parse against the booking's valid service, then omit it from the artifact below.
		service: customInvoice?.service ?? booking.service,
		addons: customInvoice?.addons ?? booking.addons,
		essentialEditQuantity: getCustomInvoiceQuantityDefault(
			booking,
			customInvoice,
			"essentialEditQuantity"
		),
		completeEditQuantity: getCustomInvoiceQuantityDefault(
			booking,
			customInvoice,
			"completeEditQuantity"
		),
		clipsPackageQuantity: getCustomInvoiceQuantityDefault(
			booking,
			customInvoice,
			"clipsPackageQuantity"
		),
		handcraftedClipsQuantity: getCustomInvoiceQuantityDefault(
			booking,
			customInvoice,
			"handcraftedClipsQuantity"
		)
	};
}

interface BookingWithClientNotes extends Doc<"bookings"> {
	notes?: string;
}

function getBookingInvoiceParseInput(
	booking: BookingWithClientNotes,
	customInvoice: Doc<"customInvoices"> | undefined
) {
	const {
		duration,
		service,
		addons,
		essentialEditQuantity,
		completeEditQuantity,
		clipsPackageQuantity,
		handcraftedClipsQuantity
	} = getCustomInvoiceFieldDefaults(booking, customInvoice);

	return {
		name: booking.name,
		phone: booking.phone,
		accountName: booking.accountName,
		abn: booking.abn,
		email: booking.email,
		bookingMode: "single",
		packageSize: "",
		date: booking.date,
		time: booking.time,
		duration,
		service,
		addons,
		essentialEditQuantity,
		completeEditQuantity,
		clipsPackageQuantity,
		handcraftedClipsQuantity,
		notes: booking.notes ?? ""
	};
}

export function parseSessionForBookingDocument(
	booking: BookingWithClientNotes,
	customInvoice?: Doc<"customInvoices">
) {
	const parsed = bookingSchema.safeParse(getBookingInvoiceParseInput(booking, customInvoice));

	return parsed.success
		? ok(parsed.data)
		: err({ reason: "INVALID_BOOKING_DATA" as const, cause: parsed.error });
}

function getBookingInvoiceService(
	customInvoice: Doc<"customInvoices"> | undefined,
	service: BookingFormValues["service"]
) {
	if (customInvoice && !customInvoice.service) {
		return undefined;
	}

	return service || undefined;
}

export function createBookingInvoiceArtifactsForBooking(
	booking: BookingWithClientNotes,
	createdAt: number,
	options: {
		customInvoice?: Doc<"customInvoices">;
		leadTimeMinutes: number;
		rescheduleUrl?: string;
	}
) {
	const customInvoice = options.customInvoice;

	const parsedBooking = parseSessionForBookingDocument(booking, customInvoice);

	if (parsedBooking.isErr()) {
		return err({ reason: "INVALID_BOOKING_DATA" as const });
	}

	const data = buildBookingInvoiceData({
		bookingId: booking._id,
		name: parsedBooking.value.name,
		phone: parsedBooking.value.phone,
		accountName: parsedBooking.value.accountName,
		abn: parsedBooking.value.abn,
		email: parsedBooking.value.email,
		date: parsedBooking.value.date,
		time: parsedBooking.value.time,
		duration: parsedBooking.value.duration,
		service: getBookingInvoiceService(customInvoice, parsedBooking.value.service),
		addons: parsedBooking.value.addons,
		essentialEditQuantity: parsedBooking.value.essentialEditQuantity || undefined,
		completeEditQuantity: parsedBooking.value.completeEditQuantity || undefined,
		clipsPackageQuantity: parsedBooking.value.clipsPackageQuantity || undefined,
		handcraftedClipsQuantity: parsedBooking.value.handcraftedClipsQuantity || undefined,
		createdAt: customInvoice?.createdAt ?? createdAt,
		dueDate: customInvoice?.dueDate,
		includeDepositLineItem: customInvoice?.includeDepositLineItem,
		invoiceNumber: customInvoice?.invoiceNumber,
		customTotalDueAmount: customInvoice?.customTotalDueAmount,
		leadTimeMinutes: options.leadTimeMinutes,
		rescheduleUrl: options.rescheduleUrl
	});

	return ok({
		artifacts: {
			data,
			pdf: {
				contentType: "application/pdf",
				filename: `booking-invoice-${data.invoice.number.toLowerCase()}.pdf`
			}
		},
		booking: parsedBooking.value
	});
}

export function createBookingReceiptArtifactsForBooking(
	booking: BookingWithClientNotes,
	createdAt: number,
	options: { leadTimeMinutes: number; rescheduleUrl?: string }
) {
	const parsedBooking = parseSessionForBookingDocument(booking);

	if (parsedBooking.isErr()) {
		const failure = { reason: "INVALID_BOOKING_DATA" } as const;

		logError(
			{ operation: "booking.createReceiptArtifacts", bookingId: booking._id, ...failure },
			parsedBooking.error.cause
		);

		return err(failure);
	}

	const receiptNumber = resolveReceiptNumber(booking, bookingReceiptPaidAt(booking, createdAt));

	const data = buildBookingReceiptData({
		bookingId: booking._id,
		name: parsedBooking.value.name,
		phone: parsedBooking.value.phone,
		accountName: parsedBooking.value.accountName,
		abn: parsedBooking.value.abn,
		email: parsedBooking.value.email,
		date: parsedBooking.value.date,
		time: parsedBooking.value.time,
		duration: parsedBooking.value.duration,
		service: parsedBooking.value.service || undefined,
		addons: parsedBooking.value.addons,
		essentialEditQuantity: parsedBooking.value.essentialEditQuantity || undefined,
		completeEditQuantity: parsedBooking.value.completeEditQuantity || undefined,
		clipsPackageQuantity: parsedBooking.value.clipsPackageQuantity || undefined,
		handcraftedClipsQuantity: parsedBooking.value.handcraftedClipsQuantity || undefined,
		createdAt,
		leadTimeMinutes: options.leadTimeMinutes,
		rescheduleUrl: options.rescheduleUrl,
		receiptNumber
	});

	return ok({
		artifacts: {
			data,
			pdf: {
				contentType: "application/pdf",
				filename: `booking-receipt-${data.receipt.number.toLowerCase()}.pdf`
			}
		},
		booking: parsedBooking.value
	});
}

export function renderBookingReceiptEmail(data: BookingReceiptData) {
	return renderEmailHtml(createElement(BookingReceiptEmail, { data }), {
		operation: "email.renderReceipt",
		receiptNumber: data.receipt.number
	});
}

export function createPackageReceiptArtifacts(
	packageRecord: PackageInvoiceInput,
	paidAt: number,
	options: PackageReceiptArtifactOptions
): Result<
	{ artifacts: { data: BookingReceiptData; pdf: { contentType: string; filename: string } } },
	{ reason: "INVALID_BOOKING_DATA" }
> {
	const parsedPackage = packageFormSchema.safeParse({
		name: packageRecord.name,
		phone: packageRecord.phone,
		accountName: packageRecord.accountName,
		abn: packageRecord.abn,
		email: packageRecord.email,
		duration: packageRecord.duration,
		addons: packageRecord.addons,
		essentialEditQuantity: packageRecord.essentialEditQuantity ?? "",
		completeEditQuantity: packageRecord.completeEditQuantity ?? "",
		clipsPackageQuantity: packageRecord.clipsPackageQuantity ?? "",
		handcraftedClipsQuantity: packageRecord.handcraftedClipsQuantity ?? "",
		notes: packageRecord.notes ?? "",
		packageSize: packageRecord.packageSize
	});

	if (!parsedPackage.success) {
		return err({ reason: "INVALID_BOOKING_DATA" as const });
	}

	const receiptNumber = resolveReceiptNumber(packageRecord, paidAt);

	const packageFormData = parsedPackage.data;

	const invoiceLineItems =
		packageRecord.invoiceLineItems ??
		createStoredAmountPackageInvoiceLineItemSnapshot({
			discountAmount: packageRecord.discountAmount,
			discountPercent: packageRecord.discountPercent,
			duration: packageFormData.duration,
			packageSize: packageRecord.packageSize,
			packageSubtotalAmount: packageRecord.packageSubtotalAmount,
			singleSessionAmount: packageRecord.singleSessionAmount
		});

	const data = buildPackageReceiptData({
		packageId: packageRecord._id,
		name: packageFormData.name,
		phone: packageFormData.phone,
		accountName: packageFormData.accountName,
		abn: packageFormData.abn,
		email: packageFormData.email,
		duration: packageFormData.duration,
		addons: packageFormData.addons,
		essentialEditQuantity: packageFormData.essentialEditQuantity || undefined,
		completeEditQuantity: packageFormData.completeEditQuantity || undefined,
		clipsPackageQuantity: packageFormData.clipsPackageQuantity || undefined,
		handcraftedClipsQuantity: packageFormData.handcraftedClipsQuantity || undefined,
		paidAt,
		packageSize: packageRecord.packageSize,
		packageSubtotalAmount: packageRecord.packageSubtotalAmount,
		discountPercent: packageRecord.discountPercent,
		discountAmount: packageRecord.discountAmount,
		totalDueAmount: packageRecord.totalDueAmount,
		invoiceLineItems,
		leadTimeMinutes: options.leadTimeMinutes,
		receiptNumber,
		scheduleExpiresAtLabel: options.scheduleExpiresAtLabel,
		scheduleUrl: options.scheduleUrl
	});

	return ok({
		artifacts: {
			data,
			pdf: {
				contentType: "application/pdf",
				filename: `package-receipt-${data.receipt.number.toLowerCase()}.pdf`
			}
		}
	});
}
