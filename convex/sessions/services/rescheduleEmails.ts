"use node";

import { ok, okAsync, safeTry } from "neverthrow";
import type { Doc, Id } from "#convex/_generated/dataModel";
import type { ActionCtx } from "#convex/_generated/server";
import { parseSessionForBookingDocument } from "#convex/booking/lib/bookingArtifacts";
import { formatBookingInvoiceNumber } from "#studio/features/booking-invoice/lib/build-booking-invoice-data";
import { bookingReceiptPaidAt } from "#studio/features/booking-invoice/lib/receipt-number";
import { buildSessionHostDetailsEmailArgs } from "#convex/shared/lib/email/hostEmailArgs";
import type { AdminSessionUpdateResult } from "#convex/sessions/lib/adminEdit";
import { getSessionFromQuery } from "#convex/sessions/services/lookup";
import { sendBookingRescheduledCustomerEmail } from "#convex/email/services/bookingCustomerEmails";
import { sendSessionHostDetailsEmail } from "#convex/email/services/hostBookingEmails";
import { bookingRescheduledCustomerEmailArgs } from "#convex/sessions/lib/rescheduleEmails";

interface BookingWithClientNotes extends Doc<"bookings"> {
	notes?: string;
}

export function sendBookingRescheduledEmailsForBooking(
	booking: BookingWithClientNotes,
	options: { originalDate: string; originalTime: string; rescheduleUrl?: string }
) {
	return safeTry(async function* () {
		yield* sendBookingRescheduledCustomerEmail(
			bookingRescheduledCustomerEmailArgs(booking, options)
		);

		const result = yield* sendSessionHostRescheduleEmailForBooking(booking, {
			originalDate: options.originalDate,
			originalTime: options.originalTime
		});

		return ok(result);
	});
}

function sendSessionHostRescheduleEmailForBooking(
	booking: BookingWithClientNotes,
	reschedule: { originalDate: string; originalTime: string }
) {
	return safeTry(async function* () {
		const parsedBooking = yield* parseSessionForBookingDocument(booking);
		const invoiceNumber = formatBookingInvoiceNumber(booking._id, bookingReceiptPaidAt(booking));

		yield* sendSessionHostDetailsEmail(
			buildSessionHostDetailsEmailArgs(booking._id, parsedBooking, invoiceNumber, { reschedule })
		);

		return ok(null);
	}).orElse(() => okAsync(null));
}

export function notifyHostOfAdminSessionReschedule(
	ctx: ActionCtx,
	args: {
		bookingId: Id<"bookings">;
		originalDate: string;
		originalTime: string;
		result: AdminSessionUpdateResult;
	}
) {
	return safeTry(async function* () {
		const updatedSession = yield* getSessionFromQuery(ctx, args.bookingId);

		yield* sendSessionHostRescheduleEmailForBooking(updatedSession, {
			originalDate: args.originalDate,
			originalTime: args.originalTime
		});

		return ok(args.result);
	});
}
