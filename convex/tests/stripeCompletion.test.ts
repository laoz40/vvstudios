/**
 * These tests cover Stripe payment claims and the stored state they protect.
 *
 * 1. First claim wins
 *    Calling the payment claim twice must keep the first Stripe event details and paid amount.
 *
 * 2. Stale confirmation failure
 *    A delayed confirmation failure must not regress a booking that already reached a later state.
 *
 * 3. Booking claim rejection
 *    Mismatched Stripe sessions and invalid booking states cannot write payment details.
 *
 * 4. Package checkout claim
 *    Repeated package checkout webhooks only let one handler claim payment completion.
 *
 * 5. Package claim rejection
 *    Mismatched Stripe sessions and invalid package states cannot write payment details.
 *
 * 6. Completed booking replay
 *    A claimed booking already confirmed completes without settings or external work.
 *
 * 7. Unclaimed booking
 *    Calendar completion preserves the genuine missing-claim error.
 *
 * 8. Invoice email failure status guard
 *    Email failures may only move confirmed bookings into the recoverable email-failed state.
 */
import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { bookingDocument, packageDocument } from "#convex/tests/insertDocumentDefaults";
import { internal } from "#convex/_generated/api";
import type { Id } from "#convex/_generated/dataModel";
import { createConvexTest } from "#convex/test.setup";

const now = Date.parse("2030-01-01T00:00:00.000Z");

const sessionStartAt = Date.parse("2030-01-09T23:00:00.000Z");

const bookingDate = "2030-01-10";

const bookingTime = "10:00";

type TestClient = ReturnType<typeof createConvexTest>;

// Load the registered action and its SDK dependencies before the test timeout starts.
beforeAll(async () => {
	await import("#convex/googleCalendar/calendar");
});

beforeEach(() => {
	vi.useFakeTimers();
	vi.setSystemTime(now);
});

afterEach(() => {
	vi.useRealTimers();
});

describe("booking payment completion", () => {
	test("returns already completed for a confirmed claimed booking", async () => {
		const t = createConvexTest();
		const bookingId = await seedBooking(t);
		await claimBooking(t, bookingId, "evt-first");
		await t.run((ctx) => ctx.db.patch("bookings", bookingId, { status: "confirmed" }));

		expect(
			await t.action(internal.googleCalendar.calendar.completeClaimedSession, { bookingId })
		).toEqual([null, { outcome: "already_completed" }]);
	});

	test("rejects calendar completion for an unclaimed booking", async () => {
		const t = createConvexTest();
		const bookingId = await seedBooking(t);

		expect(
			await t.action(internal.googleCalendar.calendar.completeClaimedSession, { bookingId })
		).toEqual([{ reason: "BOOKING_CONFIRMATION_NOT_CLAIMED" }, null]);
	});

	test("claims a Stripe completion once without overwriting the first claim", async () => {
		const t = createConvexTest();
		const bookingId = await seedBooking(t);

		const firstClaim = await claimBooking(t, bookingId, "evt-first");
		const duplicateClaim = await claimBooking(t, bookingId, "evt-duplicate");
		const replayedClaim = await claimBooking(t, bookingId, "evt-first");

		expect(firstClaim).toMatchObject([null, { outcome: "claimed" }]);
		expect(duplicateClaim).toEqual([null, { outcome: "already_claimed" }]);
		expect(replayedClaim).toEqual([null, { outcome: "already_claimed" }]);
		expect(await readBookingPaymentState(t, bookingId)).toEqual({
			status: "pending_payment",
			bookingConfirmationClaimedAt: now,
			bookingConfirmationEventId: "evt-first",
			paymentCompletedAt: now,
			stripePaymentIntentId: "pi-1",
			originalPaidAmount: 200,
			stripeSessionId: "cs-1"
		});
	});

	test("rejects a claim for a different Stripe session without changing payment state", async () => {
		const t = createConvexTest();
		const bookingId = await seedBooking(t);

		expect(await claimBooking(t, bookingId, "evt-mismatch", "cs-other")).toEqual([
			{ reason: "STRIPE_SESSION_MISMATCH" },
			null
		]);
		expect(await readBookingPaymentState(t, bookingId)).toEqual({
			status: "pending_payment",
			stripeSessionId: "cs-1",
			bookingConfirmationClaimedAt: undefined,
			bookingConfirmationEventId: undefined,
			paymentCompletedAt: undefined,
			stripePaymentIntentId: undefined,
			originalPaidAmount: undefined
		});
	});

	test.each([
		["cancelled", { reason: "BOOKING_INVALID_STATUS", status: "cancelled" }],
		["abandoned", { reason: "BOOKING_INVALID_STATUS", status: "abandoned" }],
		["expired", { reason: "BOOKING_EXPIRED" }],
		["failed", { reason: "BOOKING_FAILED" }]
	] as const)(
		"rejects a claim for a %s booking without changing payment state",
		async (status, error) => {
			const t = createConvexTest();
			const bookingId = await seedBooking(t);
			await t.run((ctx) => ctx.db.patch("bookings", bookingId, { status }));

			expect(await claimBooking(t, bookingId, "evt-invalid")).toEqual([error, null]);
			expect(await readBookingPaymentState(t, bookingId)).toEqual({
				status,
				stripeSessionId: "cs-1",
				bookingConfirmationClaimedAt: undefined,
				bookingConfirmationEventId: undefined,
				paymentCompletedAt: undefined,
				stripePaymentIntentId: undefined,
				originalPaidAmount: undefined
			});
		}
	);

	test("ignores a stale confirmation failure after the booking has moved on", async () => {
		const t = createConvexTest();
		const bookingId = await seedBooking(t);
		await t.run((ctx) =>
			ctx.db.patch("bookings", bookingId, { status: "confirmed", bookingFailureCode: undefined })
		);

		const result = await t.mutation(internal.booking.confirmation.markBookingConfirmationFailed, {
			bookingId,
			failureCode: "GOOGLE_CALENDAR_CREATE_FAILED"
		});

		expect(result).toEqual([null, null]);
		expect(await readBooking(t, bookingId)).toMatchObject({ status: "confirmed" });
	});

	test("only records an invoice email failure for a confirmed booking", async () => {
		const t = createConvexTest();
		const confirmedBookingId = await seedBooking(t, "confirmed@example.com");
		const cancelledBookingId = await seedBooking(t, "cancelled@example.com");
		await t.run(async (ctx) => {
			await ctx.db.patch("bookings", confirmedBookingId, { status: "confirmed" });
			await ctx.db.patch("bookings", cancelledBookingId, { status: "cancelled" });
		});

		const confirmedResult = await t.mutation(
			internal.booking.confirmation.markSessionInvoiceEmailFailed,
			{ bookingId: confirmedBookingId }
		);

		const cancelledResult = await t.mutation(
			internal.booking.confirmation.markSessionInvoiceEmailFailed,
			{ bookingId: cancelledBookingId }
		);

		expect(confirmedResult).toEqual([null, null]);
		expect(cancelledResult).toEqual([null, null]);
		expect(await readBooking(t, confirmedBookingId)).toMatchObject({
			status: "email_failed",
			bookingFailureCode: "BOOKING_INVOICE_EMAIL_FAILED"
		});
		expect(await readBooking(t, cancelledBookingId)).toMatchObject({ status: "cancelled" });
	});
});

describe("package payment completion", () => {
	test("claims a Stripe completion once without letting a second handler run completion", async () => {
		const t = createConvexTest();
		const packageId = await seedPendingPackage(t);

		const firstClaim = await claimPackage(t, packageId);
		const duplicateClaim = await claimPackage(t, packageId);

		expect(firstClaim).toMatchObject([null, { outcome: "claimed" }]);
		expect(duplicateClaim).toMatchObject([null, { outcome: "already_claimed" }]);
		expect(await readPackagePaymentState(t, packageId)).toEqual({
			status: "pending_payment",
			packageCheckoutClaimedAt: now,
			stripePaymentIntentId: "pi-1",
			originalPaidAmount: 200,
			stripeSessionId: "cs-1"
		});
	});

	test("rejects a claim for a different Stripe session without changing payment state", async () => {
		const t = createConvexTest();
		const packageId = await seedPendingPackage(t);

		expect(await claimPackage(t, packageId, "cs-other")).toEqual([
			{ reason: "STRIPE_SESSION_MISMATCH" },
			null
		]);
		expect(await readPackagePaymentState(t, packageId)).toEqual({
			status: "pending_payment",
			stripeSessionId: "cs-1",
			packageCheckoutClaimedAt: undefined,
			stripePaymentIntentId: undefined,
			originalPaidAmount: undefined
		});
	});

	test.each(["abandoned", "expired"] as const)(
		"rejects a claim for an %s package without changing payment state",
		async (status) => {
			const t = createConvexTest();
			const packageId = await seedPendingPackage(t);
			await t.run((ctx) => ctx.db.patch("packages", packageId, { status }));

			expect(await claimPackage(t, packageId)).toEqual([
				{ reason: "STRIPE_SESSION_MISMATCH" },
				null
			]);
			expect(await readPackagePaymentState(t, packageId)).toEqual({
				status,
				stripeSessionId: "cs-1",
				packageCheckoutClaimedAt: undefined,
				stripePaymentIntentId: undefined,
				originalPaidAmount: undefined
			});
		}
	);
});

async function seedBooking(t: TestClient, email = "customer@example.com") {
	return await t.run(async (ctx) => {
		await seedBookingSettingsIfMissing(ctx);

		return await ctx.db.insert(
			"bookings",
			bookingDocument({
				name: "Test customer",
				phone: "0400000000",
				accountName: "Test account",
				email,
				date: bookingDate,
				time: bookingTime,
				sessionStartAt,
				duration: "1h",
				service: "Remote Podcast",
				addons: [],
				status: "pending_payment",
				archived: false,
				pendingPaymentCreatedAt: now,
				stripeSessionId: "cs-1"
			})
		);
	});
}

async function claimBooking(
	t: TestClient,
	bookingId: Id<"bookings">,
	stripeEventId: string,
	stripeSessionId = "cs-1"
) {
	return await t.mutation(internal.booking.confirmation.claimBookingConfirmation, {
		bookingId,
		stripeSessionId,
		stripePaymentIntentId: "pi-1",
		originalPaidAmount: 200,
		stripeEventId
	});
}

async function readBooking(t: TestClient, bookingId: Id<"bookings">) {
	const [error, booking] = await t.query(internal.sessions.admin.getSessionById, { bookingId });
	expect(error).toBeNull();

	return booking;
}

async function readBookingPaymentState(t: TestClient, bookingId: Id<"bookings">) {
	const booking = await readBooking(t, bookingId);

	if (booking === null) throw new Error("Expected booking to exist");

	return {
		status: booking.status,
		stripeSessionId: booking.stripeSessionId,
		bookingConfirmationClaimedAt: booking.bookingConfirmationClaimedAt,
		bookingConfirmationEventId: booking.bookingConfirmationEventId,
		paymentCompletedAt: booking.paymentCompletedAt,
		stripePaymentIntentId: booking.stripePaymentIntentId,
		originalPaidAmount: booking.originalPaidAmount
	};
}

async function seedPendingPackage(t: TestClient) {
	return await t.run((ctx) =>
		ctx.db.insert(
			"packages",
			packageDocument({
				name: "Test customer",
				phone: "0400000000",
				accountName: "Test account",
				email: "customer@example.com",
				duration: "1h",
				addons: [],
				packageSize: 4,
				singleSessionAmount: 100,
				packageSubtotalAmount: 400,
				discountPercent: 0,
				discountAmount: 0,
				totalDueAmount: 400,
				status: "pending_payment",
				archived: false,
				createdAt: now,
				receiptEmailStatus: "sent",
				stripeSessionId: "cs-1"
			})
		)
	);
}

async function claimPackage(t: TestClient, packageId: Id<"packages">, stripeSessionId = "cs-1") {
	return await t.mutation(internal.packages.checkout.claimPackageCheckoutPayment, {
		packageId,
		stripeSessionId,
		stripePaymentIntentId: "pi-1",
		originalPaidAmount: 200
	});
}

async function readPackage(t: TestClient, packageId: Id<"packages">) {
	const packageRecord = await t.query(internal.packages.admin.getPackageById, { packageId });

	if (packageRecord === null) throw new Error("Expected package to exist");

	return packageRecord;
}

async function readPackagePaymentState(t: TestClient, packageId: Id<"packages">) {
	const packageRecord = await readPackage(t, packageId);

	return {
		status: packageRecord.status,
		stripeSessionId: packageRecord.stripeSessionId,
		packageCheckoutClaimedAt: packageRecord.packageCheckoutClaimedAt,
		stripePaymentIntentId: packageRecord.stripePaymentIntentId,
		originalPaidAmount: packageRecord.originalPaidAmount
	};
}

async function seedBookingSettingsIfMissing(ctx: Parameters<Parameters<TestClient["run"]>[0]>[0]) {
	const existing = await ctx.db
		.query("bookingSettings")
		.withIndex("by_key", (query) => query.eq("key", "main"))
		.unique();

	if (existing) return;

	await ctx.db.insert("bookingSettings", {
		key: "main",
		leadTimeMinutes: 60,
		eventBufferMinutes: 15,
		maxDaysAhead: 30,
		weekSchedule: Array.from({ length: 7 }, () => ({ startTime: "09:00", endTime: "17:00" })),
		updatedAt: now
	});
}
