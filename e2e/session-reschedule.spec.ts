/**
 * Local-only E2E for the customer reschedule happy path after a real checkout.
 * Uses live Stripe, Convex, Google Calendar, and Resend (no seeding, no dev scenarios).
 *
 * Prerequisites
 * `E2E_RESEND_API_KEY` or `RESEND_API_KEY` in `.env.local` (same Resend account Convex uses to send).
 * Convex `STRIPE_CHECKOUT_RETURN_URL` origin must be `http://localhost:3000` so invoice links open in Playwright.
 * Run with `bun run test:e2e:session-reschedule` (`--workers=1` avoids parallel payment tests colliding on slots).
 *
 * 1. Book, pay, and reschedule via invoice link
 *    Fill the booking form, complete Stripe checkout, poll Resend for the invoice reschedule URL,
 *    reschedule through the UI, and read back the updated date or time on `/reschedule-complete`.
 *    Slot indices rotate across runs so reruns are less likely to hit the same Google Calendar window.
 */
import { test } from "@playwright/test";
import { localE2eUrl } from "./helpers/local-url";
import {
	agreeToTerms,
	closePaymentModal,
	completeStripePayment,
	expectBookingConfirmed,
	expectPaymentModal,
	expectTermsDialog,
	fillSingleSessionBookingForm,
	getE2eBookingSlotOffset,
	submitBookingForm
} from "./helpers/booking-form";
import { waitForInvoiceRescheduleUrl } from "./helpers/resend";
import {
	completeReschedule,
	expectRescheduleComplete,
	readExistingBookingSummary
} from "./helpers/reschedule-form";

const resendApiKey = process.env.E2E_RESEND_API_KEY ?? process.env.RESEND_API_KEY;

test.describe("session reschedule", () => {
	test.describe.configure({ mode: "serial" });

	test("book, pay, and reschedule via invoice link", async ({ page }) => {
		test.skip(
			!resendApiKey,
			"Set E2E_RESEND_API_KEY or RESEND_API_KEY in .env.local (same Resend account Convex uses to send)."
		);

		const startedAt = new Date();
		const bookingSlot = getE2eBookingSlotOffset(test.info().parallelIndex);

		await page.goto("/book");

		try {
			const contactDetails = await fillSingleSessionBookingForm(page, bookingSlot);

			await submitBookingForm(page);
			await expectTermsDialog(page);
			await agreeToTerms(page);
			await expectPaymentModal(page);
			await completeStripePayment(page);
			await expectBookingConfirmed(page);

			const rescheduleUrl = await waitForInvoiceRescheduleUrl({
				apiKey: resendApiKey!,
				recipient: contactDetails.email,
				since: startedAt
			});

			await page.goto(localE2eUrl(rescheduleUrl));

			const previousBooking = await readExistingBookingSummary(page);
			await completeReschedule(page, {
				monthOffset: bookingSlot.monthOffset,
				startingDayIndex: bookingSlot.startingDayIndex + 1
			});
			await expectRescheduleComplete(page, {
				previousDate: previousBooking.date,
				previousTime: previousBooking.time
			});
		} finally {
			if (page.url().includes("/book")) {
				await closePaymentModal(page);
			}
		}
	});
});
