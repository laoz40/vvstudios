import { type PackageSize } from "#/domain/booking/price-constants";
import { Check, ClockAlert, DollarSign, MailWarning, type LucideIcon } from "lucide-react";
import { exhaustiveCheck } from "#/lib/result";
import type { Doc } from "#convex/_generated/dataModel";
import type { BookingAddon } from "#/domain/booking/catalog";

type AdminPackageStatus = Doc<"packages">["status"];

interface AdminPackageAdjustmentStatus {
	invoiceDueAt: number;
	invoiceEmailStatus: "pending" | "sent" | "failed";
	paymentStatus: "unpaid" | "paid";
}

interface AdminPackageAdjustment extends AdminPackageAdjustmentStatus {
	id: Doc<"packageAdjustments">["_id"];
	totalAmount: number;
}

export interface AdminPackageRecord extends Doc<"packages"> {
	paidAmount?: number | null;
	bookedSessions?: number;
	areSessionsComplete: boolean;
	adjustment?: {
		_id: Doc<"packageAdjustments">["_id"];
		totalAmount: number;
		invoiceDueAt: number;
		invoiceEmailStatus: "pending" | "sent" | "failed";
		paymentStatus: "unpaid" | "paid";
	} | null;
	customStripeInvoicesSummary?: { paymentStatus: "paid" | "unpaid"; totalAmount: number } | null;
}

export interface AdminPackageRow {
	id: Doc<"packages">["_id"];
	customerName: string;
	customerEmail: string;
	customerPhone: string;
	accountName: string;
	abn?: string;
	instagramHandle?: string;
	notes?: string;
	packageSize: PackageSize;
	bookedSessions: number;
	duration: string;
	addons: BookingAddon[];
	clipsPackageQuantity?: string;
	completeEditQuantity?: string;
	essentialEditQuantity?: string;
	handcraftedClipsQuantity?: string;
	totalDueAmount: number;
	originalPaidAmount?: number;
	paidAmount?: number | null;
	adjustment: AdminPackageAdjustment | null;
	customStripeInvoices: { totalAmount: number; paymentStatus: "paid" | "unpaid" } | null;
	isPaid: boolean;
	areSessionsComplete: boolean;
	expiresAt?: number;
	createdAt: number;
	status: AdminPackageStatus;
	receiptNumber?: string;
	stripeCustomerId?: string;
	stripePaymentIntentId?: string;
	archived: boolean;
}

export type AdminPackageDashboardDate =
	| { kind: "adjustment_due"; timestamp: number }
	| { kind: "package_expiry"; timestamp: number }
	| { kind: "missing_package_expiry" };

export interface AdminPackageSort {
	isDescending: boolean;
}

type PackageListSortDirection = "asc" | "desc";

interface PackageListQuerySort {
	sortDirection: PackageListSortDirection;
}

export function toPackageListQuerySort(sort: AdminPackageSort): PackageListQuerySort {
	return { sortDirection: sort.isDescending ? "desc" : "asc" };
}

export type AdminPackagePendingAction = "archive" | "receiptDownload" | null;

const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

const PAYMENT_REMINDER_DAYS_BEFORE_DUE = 2;

const PACKAGE_EXPIRY_REMINDER_DAYS_PER_REMAINING_SESSION = 7;

export type AdminPackagesView = "inbox" | "all";

interface AdminPackageStatusDisplay {
	className: string;
	icon: LucideIcon;
	label: string;
}

interface AdminPackageExpiryInput {
	expiresAt?: number;
	isPaid: boolean;
}

interface AdminPackageStatusInput extends AdminPackageExpiryInput {
	status: AdminPackageStatus;
	adjustment: AdminPackageAdjustmentStatus | null;
}

export function getAdminPackageStatusDisplay(
	packageRow: AdminPackageStatusInput,
	now = Date.now()
): AdminPackageStatusDisplay {
	if (packageRow.adjustment?.invoiceEmailStatus === "failed") {
		return {
			className: "size-5 text-destructive",
			icon: MailWarning,
			label: "Adjustment invoice failed"
		};
	}

	if (
		packageRow.adjustment?.paymentStatus === "unpaid" &&
		now > packageRow.adjustment.invoiceDueAt
	) {
		return { className: "size-5 text-destructive", icon: ClockAlert, label: "Overdue" };
	}

	if (packageRow.adjustment?.paymentStatus === "unpaid") {
		return { className: "size-5 text-primary", icon: DollarSign, label: "Adjustment pending" };
	}

	if (isAdminPackageExpired(packageRow, now)) {
		return { className: "size-5 text-destructive", icon: ClockAlert, label: "Expired" };
	}

	switch (packageRow.status) {
		case "pending_payment":
			return { className: "size-5 text-primary", icon: DollarSign, label: "Pending" };

		case "paid":
			return { className: "size-5 text-green", icon: Check, label: "Paid" };

		case "schedule_email_failed":
			return {
				className: "size-5 text-destructive",
				icon: MailWarning,
				label: "Receipt and scheduling email failed"
			};

		case "abandoned":
			return { className: "size-5 text-muted-foreground", icon: ClockAlert, label: "Abandoned" };

		case "expired":
			return { className: "size-5 text-destructive", icon: ClockAlert, label: "Expired" };
		default:
			return exhaustiveCheck(packageRow.status);
	}
}

function isAdminPackageExpired(packageRow: AdminPackageExpiryInput, now = Date.now()) {
	return packageRow.isPaid && packageRow.expiresAt !== undefined && now > packageRow.expiresAt;
}

interface AdminPackageRowDimmingInput extends AdminPackageExpiryInput {
	areSessionsComplete: boolean;
}

export function isAdminPackageRowDimmed(packageRow: AdminPackageRowDimmingInput) {
	return isAdminPackageExpired(packageRow) || (packageRow.isPaid && packageRow.areSessionsComplete);
}

export function isAdminPackagePaymentDueClose(packageRow: {
	adjustment: { invoiceDueAt: number; paymentStatus: "unpaid" | "paid" } | null;
}) {
	const dueAt = packageRow.adjustment?.invoiceDueAt;

	if (dueAt === undefined || packageRow.adjustment?.paymentStatus !== "unpaid") {
		return false;
	}

	const millisecondsUntilDue = dueAt - Date.now();

	return (
		millisecondsUntilDue >= 0 &&
		millisecondsUntilDue <= PAYMENT_REMINDER_DAYS_BEFORE_DUE * MILLISECONDS_PER_DAY
	);
}

interface AdminPackageExpiryCloseInput extends AdminPackageExpiryInput {
	bookedSessions: number;
	packageSize: PackageSize;
}

export function isAdminPackageExpiryClose(packageRow: AdminPackageExpiryCloseInput) {
	if (!packageRow.isPaid || packageRow.expiresAt === undefined) {
		return false;
	}

	const remainingSessions = packageRow.packageSize - packageRow.bookedSessions;
	const millisecondsUntilExpiry = packageRow.expiresAt - Date.now();

	return (
		remainingSessions > 0 &&
		millisecondsUntilExpiry >= 0 &&
		millisecondsUntilExpiry <=
			remainingSessions * PACKAGE_EXPIRY_REMINDER_DAYS_PER_REMAINING_SESSION * MILLISECONDS_PER_DAY
	);
}

interface AdminPackageDashboardDateInput extends AdminPackageExpiryInput {
	adjustment: { invoiceDueAt: number } | null;
}

export function getAdminPackageDashboardDate(
	packageRow: AdminPackageDashboardDateInput
): AdminPackageDashboardDate {
	if (packageRow.adjustment) {
		return { kind: "adjustment_due", timestamp: packageRow.adjustment.invoiceDueAt };
	}

	if (!packageRow.isPaid || packageRow.expiresAt === undefined) {
		return { kind: "missing_package_expiry" };
	}

	return { kind: "package_expiry", timestamp: packageRow.expiresAt };
}

export function getPackageArchiveActionLabel(
	packageRow: { archived: boolean },
	pendingAction: AdminPackagePendingAction
) {
	if (pendingAction === "archive") {
		return "Updating archive...";
	}

	if (!packageRow.archived) {
		return "Archive";
	}

	return "Unarchive";
}

export function mapPackageToAdminRow(packageRecord: AdminPackageRecord): AdminPackageRow {
	const bookedSessions = packageRecord.bookedSessions ?? 0;

	return {
		id: packageRecord._id,
		customerName: packageRecord.name,
		customerEmail: packageRecord.email,
		customerPhone: packageRecord.phone,
		accountName: packageRecord.accountName,
		abn: packageRecord.abn,
		instagramHandle: packageRecord.instagramHandle,
		notes: packageRecord.notes,
		packageSize: packageRecord.packageSize,
		bookedSessions,
		duration: packageRecord.duration,
		addons: packageRecord.addons,
		clipsPackageQuantity: packageRecord.clipsPackageQuantity,
		completeEditQuantity: packageRecord.completeEditQuantity,
		essentialEditQuantity: packageRecord.essentialEditQuantity,
		handcraftedClipsQuantity: packageRecord.handcraftedClipsQuantity,
		totalDueAmount: packageRecord.totalDueAmount,
		originalPaidAmount: packageRecord.originalPaidAmount,
		paidAmount: packageRecord.paidAmount,
		adjustment: packageRecord.adjustment
			? {
					id: packageRecord.adjustment._id,
					totalAmount: packageRecord.adjustment.totalAmount,
					invoiceDueAt: packageRecord.adjustment.invoiceDueAt,
					invoiceEmailStatus: packageRecord.adjustment.invoiceEmailStatus,
					paymentStatus: packageRecord.adjustment.paymentStatus
				}
			: null,
		customStripeInvoices: packageRecord.customStripeInvoicesSummary
			? {
					totalAmount: packageRecord.customStripeInvoicesSummary.totalAmount,
					paymentStatus: packageRecord.customStripeInvoicesSummary.paymentStatus
				}
			: null,
		isPaid: packageRecord.status === "paid" || packageRecord.status === "schedule_email_failed",
		areSessionsComplete: packageRecord.areSessionsComplete,
		expiresAt: packageRecord.expiresAt,
		createdAt: packageRecord.createdAt,
		status: packageRecord.status,
		receiptNumber: packageRecord.receiptNumber,
		stripeCustomerId: packageRecord.stripeCustomerId,
		stripePaymentIntentId: packageRecord.stripePaymentIntentId,
		archived: packageRecord.archived
	};
}
