"use node";

import { ok, safeTry, type ResultAsync } from "neverthrow";
import { createRescheduleUrlForSession } from "#convex/sessions/lib/rescheduleLinks";

import type { Doc } from "#convex/_generated/dataModel";
import type { ActionCtx } from "#convex/_generated/server";

import type { getGoogleCalendarClient } from "#convex/googleCalendar/lib/googleCalendarClient";

import { type BookingAvailabilitySettings } from "#/domain/booking/availability";
import type { SessionReservation } from "#convex/sessions/lib/reservations";

import { sendBookingReceiptEmailsForBooking } from "#convex/booking/services/receiptEmails";
import { sendSessionReminderEmail } from "#convex/email/services/bookingCustomerEmails";
import {
	buildReminderEmailWindow,
	reminderEmailForWindow,
	reminderRescheduleUrl,
	markBookingConfirmedMutation,
	recordInvoiceEmailFailure,
	sendInvoiceWithRescheduleLinkFailure,
	handleSaveConfirmedBookingFailure,
	recordReceiptNumberAfterEmail
} from "#convex/booking/lib/confirmationWorkflowSteps";

export function sendBookingReminderEmailForSession(ctx: ActionCtx, session: Doc<"bookings">) {
	return safeTry(async function* () {
		const { startDateTime, timeZone } = yield* buildReminderEmailWindow(session);
		const rescheduleUrl = yield* reminderRescheduleUrl(ctx, session);
		yield* sendSessionReminderEmail(
			reminderEmailForWindow(session, timeZone, startDateTime, rescheduleUrl)
		);

		return ok(null);
	});
}

export function saveConfirmedBooking(
	ctx: ActionCtx,
	session: Doc<"bookings">,
	calendarClient: ReturnType<typeof getGoogleCalendarClient>,
	reservation: SessionReservation,
	googleEventId: string | undefined
): ResultAsync<boolean, never> {
	return safeTry(async function* () {
		yield* markBookingConfirmedMutation(ctx, session, calendarClient, reservation, googleEventId);

		return ok(true);
	}).orElse((error) =>
		handleSaveConfirmedBookingFailure(session, googleEventId, calendarClient, error)
	);
}

function sendInvoiceEmailsWithRescheduleUrl(
	ctx: ActionCtx,
	session: Doc<"bookings">,
	settings: BookingAvailabilitySettings,

	rescheduleUrl: string
) {
	return safeTry(async function* () {
		const receipt = yield* sendBookingReceiptEmailsForBooking(session, {
			leadTimeMinutes: settings.leadTimeMinutes,
			rescheduleUrl
		});

		const result = yield* recordReceiptNumberAfterEmail(ctx, session._id, receipt);

		return ok(result);
	}).orElse(() => recordInvoiceEmailFailure(ctx, { bookingId: session._id }));
}

export function sendConfirmedBookingInvoice(
	ctx: ActionCtx,
	session: Doc<"bookings">,
	settings: BookingAvailabilitySettings
): ResultAsync<null, never> {
	return safeTry(async function* () {
		const rescheduleUrl = yield* createRescheduleUrlForSession(ctx, session);
		const result = yield* sendInvoiceEmailsWithRescheduleUrl(ctx, session, settings, rescheduleUrl);

		return ok(result);
	}).orElse((error: { reason: string }) =>
		sendInvoiceWithRescheduleLinkFailure(ctx, session, error)
	);
}
