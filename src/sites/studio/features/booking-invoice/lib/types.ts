import { type BOOKING_INVOICE_CURRENCY } from "#/domain/booking/price-constants";
import type { GenericId } from "convex/values";
import type { BookingAddon, BookingDuration, BookingService } from "#/domain/booking/catalog";
import type { BookingAddonQuantities } from "#/domain/booking/addon-quantities";

export interface BookingDocumentCustomer {
	abn?: string;
	accountName: string;
	email: string;
	name: string;
	phone: string;
}

interface BookingDocumentBuilderBaseInput extends BookingAddonQuantities, BookingDocumentCustomer {
	bookingId: GenericId<"bookings"> | GenericId<"packages">;
	date: string;
	time: string;
	duration: BookingDuration;
	service?: BookingService;
	addons: BookingAddon[];
	leadTimeMinutes: number;
	createdAt?: number;
	rescheduleUrl?: string;
}

export interface BookingInvoiceBuilderInput extends BookingDocumentBuilderBaseInput {
	dueDate?: string;
	includeDepositLineItem?: boolean;
	invoiceNumber?: string;
	customTotalDueAmount?: number;
}

export interface BookingInvoiceMoneyAmounts {
	addonsAmount: number;
	baseAmount: number;
	currency: typeof BOOKING_INVOICE_CURRENCY;
	depositAmount: number;
	subtotalAmount: number;
	totalDueAmount: number;
}

export interface BookingInvoiceLineItem {
	amount: number;
	description: string;
	quantity: number;
	rate: number;
}

export interface BookingReceiptBuilderInput extends BookingDocumentBuilderBaseInput {
	receiptNumber: string;
}

export interface BookingReceiptMoneyAmounts {
	addonsAmount: number;
	baseAmount: number;
	currency: typeof BOOKING_INVOICE_CURRENCY;
	subtotalAmount: number;
	totalPaidAmount: number;
}

export interface PackageReceiptBuilderInput
	extends BookingAddonQuantities, BookingDocumentCustomer {
	packageId: GenericId<"packages">;
	duration: BookingDuration;
	addons: BookingAddon[];
	paidAt: number;
	packageSize: number;
	packageSubtotalAmount: number;
	discountPercent: number;
	discountAmount: number;
	totalDueAmount: number;
	invoiceLineItems: BookingInvoiceLineItem[];
	leadTimeMinutes: number;
	receiptNumber: string;
	scheduleExpiresAtLabel?: string;
	scheduleUrl?: string;
}

export interface StudioDocumentData {
	booking: {
		addons: BookingAddon[];
		addonsSummary: string;
		bookingDate: string;
		bookingDateLabel: string;
		duration: BookingDuration;
		service?: BookingService;
		time: string;
	};
	branding: {
		businessName: string;
		contactEmail: string;
		locationAddress: string;
		locationLabel: string;
		locationUrl: string;
		logoUrl?: string;
		ownerName: string;
		websiteLabel?: string;
		websiteUrl?: string;
	};
	customer: BookingDocumentCustomer;
	lineItems: BookingInvoiceLineItem[];
	notes: { cancellationPolicy: string };
}

interface BookingReceiptSharedData extends StudioDocumentData {
	amounts: BookingReceiptMoneyAmounts;
	receipt: { number: string; receiptDate: string; receiptDateLabel: string; title: string };
}

interface SessionBookingReceiptData extends BookingReceiptSharedData {
	kind: "booking";
	rescheduleUrl?: string;
}

interface PackageBookingReceiptData extends BookingReceiptSharedData {
	kind: "package";
	leadTimeMinutes: number;
	package: { size: number; discountAmount: number };
	scheduleExpiresAtLabel?: string;
	scheduleUrl?: string;
}

export type BookingReceiptData = SessionBookingReceiptData | PackageBookingReceiptData;

export interface BookingInvoiceData extends StudioDocumentData {
	amounts: BookingInvoiceMoneyAmounts;
	invoice: {
		dueDate: string;
		dueDateLabel: string;
		invoiceDate: string;
		invoiceDateLabel: string;
		number: string;
		title: string;
	};
	notes: { cancellationPolicy: string; paymentNote: string };
	payment: {
		accountNumber: string;
		bankTransferLabel: string;
		bsb: string;
		payId: string;
		payIdLabel: string;
	};
	package?: { size: number; discountAmount: number };
	rescheduleUrl?: string;
}
