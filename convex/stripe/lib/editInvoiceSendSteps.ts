"use node";

import type { PaginationResult } from "convex/server";
import { err, ok, okAsync, type Result, type ResultAsync } from "neverthrow";
import { fromConvexTuple } from "#convex/shared/lib/result";
import { api, internal } from "#convex/_generated/api";
import type { Doc } from "#convex/_generated/dataModel";
import type { ActionCtx } from "#convex/_generated/server";
import type { EditInvoiceContext } from "#convex/stripe/lib/editInvoiceBilling";
import type { EditInvoiceTarget } from "#convex/stripe/lib/editInvoiceDb";
import type { EditInvoiceDraft } from "#convex/stripe/editInvoiceValidators";
import type { syncAdminBookingGoogleCalendarAndDb } from "#convex/googleCalendar/services/adminUpdate";
import type { AdminSessionUpdateResult } from "#convex/sessions/lib/adminEdit";

type PaymentRecord = Doc<"bookings"> | Doc<"packages">;

type BookingDraft = Extract<EditInvoiceDraft, { kind: "booking" }>;

export type SessionEditContext = Omit<
	Parameters<typeof syncAdminBookingGoogleCalendarAndDb>[0],
	"ctx" | "args"
>;

export interface CachePaymentResult {
	id: string;
	reason: string | null;
}

export function quoteRecipientCustomerId(
	needsCustomerEmail: true,
	stripeCustomerId: string | undefined
): Result<string, { reason: "STRIPE_CUSTOMER_NOT_FOUND" }>;
export function quoteRecipientCustomerId(
	needsCustomerEmail: boolean,
	stripeCustomerId: string | undefined
): Result<string | null, { reason: "STRIPE_CUSTOMER_NOT_FOUND" }>;
export function quoteRecipientCustomerId(
	needsCustomerEmail: boolean,
	stripeCustomerId: string | undefined
): Result<string | null, { reason: "STRIPE_CUSTOMER_NOT_FOUND" }> {
	if (!needsCustomerEmail) return ok(null);

	return stripeCustomerId ? ok(stripeCustomerId) : err({ reason: "STRIPE_CUSTOMER_NOT_FOUND" });
}

export function cacheOriginalPaymentMutation(
	ctx: ActionCtx,
	record: PaymentRecord,
	stripeSessionId: string | null,
	amount: number | null
): ResultAsync<null, never> {
	if (stripeSessionId === null || amount === null) return okAsync(null);

	const target: EditInvoiceTarget =
		"packageSize" in record
			? { kind: "package", packageId: record._id }
			: { kind: "booking", bookingId: record._id };

	return fromConvexTuple(
		ctx.runMutation(internal.stripe.editInvoices.cacheOriginalPayment, {
			target,
			amount,
			stripeSessionId
		})
	);
}

export function invoiceDraftTimingArgs(
	draft: BookingDraft,
	{ session, client, settings }: SessionEditContext
) {
	return {
		bypassAvailabilitySettings: session.status !== "failed",
		calendar: client.calendar,
		calendarIds: client.calendarIds,
		existing: session,
		next: draft.values,
		settings,
		timeZone: client.timeZone
	};
}

export function savePackageEditDraft(
	ctx: ActionCtx,
	draft: Extract<EditInvoiceDraft, { kind: "package" }>
): ResultAsync<
	AdminSessionUpdateResult,
	{
		reason:
			| "NOT_AUTHENTICATED"
			| "NOT_AUTHORIZED"
			| "PACKAGE_NOT_FOUND"
			| "INVALID_BOOKING_DATA"
			| "PACKAGE_SIZE_BELOW_BOOKED_SESSIONS"
			| "PACKAGE_INVALID_EXPIRY";
	}
> {
	return fromConvexTuple(
		ctx.runMutation(api.packages.admin.updatePackageFromAdmin, draft.values)
	).map((): AdminSessionUpdateResult => ({}));
}

export function loadInvoiceContext(
	ctx: ActionCtx,
	args: { target: EditInvoiceTarget; draft?: EditInvoiceDraft }
): ResultAsync<
	EditInvoiceContext,
	{
		reason:
			| "BILLING_RECORD_NOT_FOUND"
			| "BOOKING_INVALID_DATE"
			| "BOOKING_INVALID_INPUT"
			| "BOOKING_INVALID_TIME"
			| "INVALID_BOOKING_DATA"
			| "INVALID_ZONED_TIME"
			| "PACKAGE_INVALID_EXPIRY"
			| "PACKAGE_SIZE_BELOW_BOOKED_SESSIONS";
	}
> {
	return fromConvexTuple(ctx.runQuery(internal.stripe.editInvoices.getContext, args));
}

export function backfillCheckoutPaymentsOperation(
	ctx: ActionCtx,
	args: { table: "bookings" | "packages"; cursor: string | null }
): ResultAsync<PaginationResult<Doc<"bookings"> | Doc<"packages">>, never> {
	return fromConvexTuple(ctx.runQuery(internal.stripe.editInvoices.getMissingPayments, args));
}
