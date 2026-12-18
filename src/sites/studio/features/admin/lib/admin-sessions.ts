import { isUpcomingBooking } from "#studio/lib/bookingdatetime";
import { type PackageSize } from "#/domain/booking/price-constants";
import type { FunctionReturnType } from "convex/server";
import type { api } from "#convex/_generated/api";
import type { Doc } from "#convex/_generated/dataModel";
import { sessionConsumesPackageCapacity } from "#/domain/booking/package-capacity";
import { DURATION_OPTIONS } from "#/domain/booking/catalog";
import {
	pickBookingAddonQuantities,
	type BookingAddonQuantities
} from "#/domain/booking/addon-quantities";
import { calculateBookingInvoiceAmounts } from "#studio/features/booking-invoice/lib/calculate-booking-invoice-amounts";
import { type BookingFormValues } from "#studio/features/booking-form/lib/booking-form-model";

export type DriveDialogStatus = NonNullable<
	FunctionReturnType<typeof api.sessions.admin.getDriveStatus>[1]
>;

type AdminSessionPage = FunctionReturnType<typeof api.sessions.admin.listSessions>;

export type AdminSessionRow = AdminSessionPage["page"][number];

export interface SessionRecord extends Doc<"bookings"> {
	notes?: string;
	edits?: AdminSessionPage["page"][number]["edits"];
	paidAmount?: number | null;
	assignedEditorDisplayName?: string;
	hasDriveWorkflowFailure?: boolean;
	linkedPackageSize?: PackageSize;
	packageSessionPosition?: number;
	packageStripeCustomerId?: string;
	stripeInvoicesSummary?: { paymentStatus: "paid" | "unpaid"; totalAmount: number } | null;
}

interface SessionPaidBookingAmountInput {
	originalPaidAmount?: SessionRecord["originalPaidAmount"];
	paidRemainingBalance?: SessionRecord["paidRemainingBalance"];
	remainingBalanceAmount?: SessionRecord["remainingBalanceAmount"];
}

export function getSessionPaidBookingAmount(session: SessionPaidBookingAmountInput) {
	if (session.originalPaidAmount === undefined) return null;

	return (
		session.originalPaidAmount +
		(session.paidRemainingBalance ? (session.remainingBalanceAmount ?? 0) : 0)
	);
}

interface LegacySessionPriceInput extends BookingAddonQuantities {
	status: SessionRecord["status"];
	packageId?: SessionRecord["packageId"];
	originalPaidAmount?: number;
	duration: string;
	addons: SessionRecord["addons"];
}

export function getLegacySessionEstimatedPrice(session: LegacySessionPriceInput) {
	if (
		(session.status !== "confirmed" && session.status !== "email_failed") ||
		session.packageId !== undefined ||
		session.originalPaidAmount !== undefined
	) {
		return null;
	}

	const duration = toAdminSessionDuration(formatAdminDashboardDuration(session.duration));

	if (!duration) return null;

	return calculateBookingInvoiceAmounts({
		duration,
		addons: session.addons,
		...pickBookingAddonQuantities(session),
		includeDepositLineItem: false
	}).subtotalAmount;
}

export function toAdminSessionDuration(
	duration: string | undefined
): BookingFormValues["duration"] {
	return DURATION_OPTIONS.find((option) => option === duration) ?? "";
}

export function formatAdminDashboardDuration(duration: string | undefined) {
	if (!duration) {
		return "";
	}

	const normalizedDuration = toAdminSessionDuration(duration);

	if (normalizedDuration) {
		return normalizedDuration;
	}

	const hourMatch = /^(\d+)\s+hours?$/i.exec(duration.trim());

	if (hourMatch) {
		return `${hourMatch[1]}h`;
	}

	return duration;
}

export interface SessionActionDetails {
	canGenerateRescheduleLink: boolean;
	canManageConfirmedSession: boolean;
	isPastSession: boolean;
}

interface PackageSessionProgressInput {
	packageId?: SessionRecord["packageId"];
	status: SessionRecord["status"];
	linkedPackageSize?: SessionRecord["linkedPackageSize"];
	packageSessionPosition?: SessionRecord["packageSessionPosition"];
}

export function getPackageSessionProgressLabel(session: PackageSessionProgressInput) {
	if (!session.packageId) {
		return null;
	}

	if (
		!sessionConsumesPackageCapacity(session) ||
		!session.linkedPackageSize ||
		!session.packageSessionPosition
	) {
		return "Package";
	}

	return `${session.packageSessionPosition}/${session.linkedPackageSize}`;
}

export type SessionSortId = "session" | "createdAt";

export type SessionSorting = { id: SessionSortId; desc: boolean }[];

type SessionListSortDirection = "asc" | "desc";

interface SessionListQuerySort {
	sortBy: SessionSortId;
	sortDirection: SessionListSortDirection;
}

export type AdminSessionsView = "inbox" | "all";

export function toSessionListQuerySort(sorting: SessionSorting): SessionListQuerySort {
	const activeSort = sorting.at(0) ?? { id: "session", desc: false };

	return { sortBy: activeSort.id, sortDirection: activeSort.desc ? "desc" : "asc" };
}

interface SessionArchiveConfirmInput {
	assignedEditorTokenIdentifier?: SessionRecord["assignedEditorTokenIdentifier"];
	editStatus?: SessionRecord["editStatus"];
}

/** Warn before archiving when an editor still has open deliverables work. */
export function shouldConfirmSessionArchive(session: SessionArchiveConfirmInput): boolean {
	if (session.assignedEditorTokenIdentifier === undefined) {
		return false;
	}

	return session.editStatus !== "completed";
}

interface SessionActionDetailsInput {
	date: SessionRecord["date"];
	time: SessionRecord["time"];
	status: SessionRecord["status"];
	bookingFailureCode?: SessionRecord["bookingFailureCode"];
}

export function getSessionActionDetails(
	session: SessionActionDetailsInput,
	now = Date.now()
): SessionActionDetails {
	const isPastSession = !isUpcomingBooking(session.date, session.time, now);

	const canManageConfirmedSession =
		session.status === "confirmed" || session.status === "email_failed";

	return {
		canManageConfirmedSession,
		isPastSession,
		canGenerateRescheduleLink:
			!isPastSession &&
			(canManageConfirmedSession ||
				(session.status === "failed" &&
					(session.bookingFailureCode === "BOOKING_TIME_UNAVAILABLE" ||
						session.bookingFailureCode === "GOOGLE_CALENDAR_CREATE_FAILED")))
	};
}
