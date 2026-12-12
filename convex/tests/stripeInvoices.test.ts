/**
 * These tests cover persisting Stripe invoices, sending admin Stripe invoices, and marking them paid.
 *
 * 1. Credits
 *    Credit lines must leave a positive invoice total in whole cents.
 *
 * 2. Idempotent record
 *    Re-recording the same requestId or stripeInvoiceId must not create duplicates.
 *
 * 3. Mark paid
 *    invoice.paid handling marks a stored invoice paid once and ignores unknown ids.
 *
 * 4. Adjustment invoice record
 *    Marking a package adjustment invoice sent also stores one stripeInvoices row.
 *
 * 5. Admin Stripe invoicing
 *    Missing booking or package Stripe customers are rejected; valid customers persist sent invoices.
 */
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { adminIdentity, seedBooking, seedPackage } from "#convex/tests/insertDocumentDefaults";
import { api, internal } from "#convex/_generated/api";
import { createConvexTest } from "#convex/test.setup";
import { mswServer } from "#/tests/mswServer";

const now = Date.parse("2030-01-10T00:00:00.000Z");

beforeEach(() => {
	vi.useFakeTimers();
	vi.setSystemTime(now);
});

afterEach(() => {
	vi.useRealTimers();
});

describe("stripe invoice persistence", () => {
	test.each([-0.3, -0.4])(
		"rejects credits that leave a nonpositive invoice total (%s)",
		async (credit) => {
			const t = createConvexTest();
			const bookingId = await seedBooking(t, { stripeCustomerId: "cus_test_booking" });

			const result = await t
				.withIdentity(adminIdentity)
				.action(api.stripe.invoicing.sendBookingStripeInvoice, {
					bookingId,
					lineItems: [
						{ description: "Item A", amount: 0.1 },
						{ description: "Item B", amount: 0.2 },
						{ description: "Credit", amount: credit }
					],
					requestId: "req_zero_total"
				});

			expect(result[0]).toEqual({ reason: "INVALID_LINE_ITEMS" });
		}
	);

	test("reuses a booking invoice record when its requestId already exists", async () => {
		const t = createConvexTest();
		const bookingId = await seedBooking(t, { stripeCustomerId: "cus_test_booking" });

		const firstRecord = await t.mutation(
			internal.stripe.invoiceRecords.recordBookingStripeInvoice,
			{
				bookingId,
				stripeInvoiceId: "in_request_first",
				lineItems: [{ description: "Extra editing", amount: 120 }],
				requestId: "req_booking_reused"
			}
		);

		const retryRecord = await t.mutation(
			internal.stripe.invoiceRecords.recordBookingStripeInvoice,
			{
				bookingId,
				stripeInvoiceId: "in_request_retry",
				lineItems: [{ description: "Different line", amount: 50 }],
				requestId: "req_booking_reused"
			}
		);

		expect(firstRecord[0]).toBeNull();
		expect(firstRecord[1]).toMatchObject({ created: true });
		expect(retryRecord).toEqual([
			null,
			{ created: false, stripeInvoiceRecordId: firstRecord[1]?.stripeInvoiceRecordId }
		]);

		const [error, invoices] = await t
			.withIdentity(adminIdentity)
			.query(api.stripe.invoiceRecords.listStripeInvoicesForBooking, { bookingId });

		expect(error).toBeNull();
		expect(invoices).toMatchObject([
			{
				stripeInvoiceId: "in_request_first",
				lineItems: [{ description: "Extra editing", amount: 120 }],
				totalAmount: 120,
				requestId: "req_booking_reused"
			}
		]);
	});

	test("reuses a booking invoice record when its Stripe invoice ID already exists", async () => {
		const t = createConvexTest();
		const bookingId = await seedBooking(t, { stripeCustomerId: "cus_test_booking" });

		const firstRecord = await t.mutation(
			internal.stripe.invoiceRecords.recordBookingStripeInvoice,
			{
				bookingId,
				stripeInvoiceId: "in_stripe_reused",
				lineItems: [{ description: "Extra editing", amount: 120 }],
				requestId: "req_booking_first"
			}
		);

		const retryRecord = await t.mutation(
			internal.stripe.invoiceRecords.recordBookingStripeInvoice,
			{
				bookingId,
				stripeInvoiceId: "in_stripe_reused",
				lineItems: [{ description: "Different line", amount: 50 }],
				requestId: "req_booking_retry"
			}
		);

		expect(firstRecord[0]).toBeNull();
		expect(firstRecord[1]).toMatchObject({ created: true });
		expect(retryRecord).toEqual([
			null,
			{ created: false, stripeInvoiceRecordId: firstRecord[1]?.stripeInvoiceRecordId }
		]);

		const [error, invoices] = await t
			.withIdentity(adminIdentity)
			.query(api.stripe.invoiceRecords.listStripeInvoicesForBooking, { bookingId });

		expect(error).toBeNull();
		expect(invoices).toMatchObject([
			{
				stripeInvoiceId: "in_stripe_reused",
				lineItems: [{ description: "Extra editing", amount: 120 }],
				totalAmount: 120,
				requestId: "req_booking_first"
			}
		]);
	});

	test("marks a stored invoice paid once and ignores unknown ids", async () => {
		const t = createConvexTest();
		const bookingId = await seedBooking(t, { stripeCustomerId: "cus_test_booking" });
		const paidAt = now + 60 * 60 * 1000;

		await t.mutation(internal.stripe.invoiceRecords.recordBookingStripeInvoice, {
			bookingId,
			stripeInvoiceId: "in_test_booking",
			lineItems: [{ description: "Extra editing", amount: 120 }],
			requestId: "req_booking_1"
		});

		expect(
			await t.mutation(internal.stripe.invoiceRecords.markStripeInvoicePaid, {
				stripeInvoiceId: "in_test_booking",
				paidAt
			})
		).toEqual([null, { outcome: "completed" }]);
		expect(
			await t.mutation(internal.stripe.invoiceRecords.markStripeInvoicePaid, {
				stripeInvoiceId: "in_test_booking",
				paidAt: paidAt + 1
			})
		).toEqual([null, { outcome: "already_completed" }]);
		expect(
			await t.mutation(internal.stripe.invoiceRecords.markStripeInvoicePaid, {
				stripeInvoiceId: "in_test_missing",
				paidAt
			})
		).toEqual([null, { outcome: "not_found" }]);
	});

	test("stores one stripe invoice when a package adjustment invoice is sent", async () => {
		const t = createConvexTest();

		const packageId = await seedPackage(t, {
			stripeCustomerId: "cus_test_package",
			expiresAt: now
		});

		const adjustmentId = await t.run((ctx) =>
			ctx.db.insert("packageAdjustments", {
				outcome: "invoice_required",
				packageId,
				trigger: "package_expired",
				remotePodcastBookingIds: [],
				quantity: 2,
				rate: 75,
				totalAmount: 150,
				invoiceNumber: "TEST-ADJ-1",
				createdAt: now,
				invoiceDueAt: now + 7 * 24 * 60 * 60 * 1000,
				invoiceEmailStatus: "pending",
				invoiceEmailClaimedAt: now,
				paymentStatus: "unpaid"
			})
		);

		expect(
			await t.mutation(internal.packages.adjustments.markPackageAdjustmentInvoiceEmailSent, {
				adjustmentId,
				claimedAt: now,
				stripeInvoiceId: "in_test_adjustment"
			})
		).toEqual([null, { updated: true }]);

		const [error, invoices] = await t
			.withIdentity(adminIdentity)
			.query(api.stripe.invoiceRecords.listStripeInvoicesForPackage, { packageId });

		expect(error).toBeNull();
		expect(invoices).toHaveLength(1);
		expect(invoices?.[0]).toMatchObject({
			kind: "package_adjustment",
			packageId,
			packageAdjustmentId: adjustmentId,
			stripeInvoiceId: "in_test_adjustment",
			totalAmount: 150,
			paymentStatus: "unpaid"
		});
	});
});

describe("sendStripeInvoice without stripeCustomerId", () => {
	beforeEach(() => {
		mswServer.use(
			http.post("https://api.stripe.com/v1/invoices", () =>
				HttpResponse.json({ id: "in_admin_draft" })
			),
			http.post("https://api.stripe.com/v1/invoiceitems", () =>
				HttpResponse.json({ id: "ii_admin_1" })
			),
			http.post("https://api.stripe.com/v1/invoices/in_admin_draft/finalize", () =>
				HttpResponse.json({ id: "in_admin_finalized" })
			),
			http.post("https://api.stripe.com/v1/invoices/in_admin_finalized/send", () =>
				HttpResponse.json({ id: "in_admin_finalized" })
			)
		);
	});

	test("rejects a booking invoice when the booking has no Stripe customer", async () => {
		const t = createConvexTest();
		const bookingId = await seedBooking(t);
		const admin = t.withIdentity(adminIdentity);

		const result = await admin.action(api.stripe.invoicing.sendBookingStripeInvoice, {
			bookingId,
			lineItems: [{ description: "Extra editing", amount: 120 }],
			requestId: "req_booking_missing_customer"
		});

		expect(result).toEqual([{ reason: "STRIPE_CUSTOMER_NOT_FOUND" }, null]);

		const [error, invoices] = await admin.query(
			api.stripe.invoiceRecords.listStripeInvoicesForBooking,
			{ bookingId }
		);

		expect(error).toBeNull();
		expect(invoices).toEqual([]);

		const validBookingId = await seedBooking(t, { stripeCustomerId: "cus_booking_valid" });

		const validResult = await admin.action(api.stripe.invoicing.sendBookingStripeInvoice, {
			bookingId: validBookingId,
			lineItems: [{ description: "Extra editing", amount: 120 }],
			requestId: "req_booking_valid"
		});

		expect(validResult).toEqual([null, { stripeInvoiceId: "in_admin_finalized" }]);

		const [validError, validInvoices] = await admin.query(
			api.stripe.invoiceRecords.listStripeInvoicesForBooking,
			{ bookingId: validBookingId }
		);

		expect(validError).toBeNull();
		expect(validInvoices).toMatchObject([
			{
				kind: "booking",
				bookingId: validBookingId,
				stripeInvoiceId: "in_admin_finalized",
				totalAmount: 120,
				paymentStatus: "unpaid",
				requestId: "req_booking_valid",
				createdBy: "admin@example.com"
			}
		]);
	});

	test("rejects a package invoice when the package has no Stripe customer", async () => {
		const t = createConvexTest();
		const packageId = await seedPackage(t);
		const admin = t.withIdentity(adminIdentity);

		const result = await admin.action(api.stripe.invoicing.sendPackageStripeInvoice, {
			packageId,
			lineItems: [{ description: "Extra package charge", amount: 80 }],
			requestId: "req_package_missing_customer"
		});

		expect(result).toEqual([{ reason: "STRIPE_CUSTOMER_NOT_FOUND" }, null]);

		const [error, invoices] = await admin.query(
			api.stripe.invoiceRecords.listStripeInvoicesForPackage,
			{ packageId }
		);

		expect(error).toBeNull();
		expect(invoices).toEqual([]);

		const validPackageId = await seedPackage(t, { stripeCustomerId: "cus_package_valid" });

		const validResult = await admin.action(api.stripe.invoicing.sendPackageStripeInvoice, {
			packageId: validPackageId,
			lineItems: [{ description: "Extra package charge", amount: 80 }],
			requestId: "req_package_valid"
		});

		expect(validResult).toEqual([null, { stripeInvoiceId: "in_admin_finalized" }]);

		const [validError, validInvoices] = await admin.query(
			api.stripe.invoiceRecords.listStripeInvoicesForPackage,
			{ packageId: validPackageId }
		);

		expect(validError).toBeNull();
		expect(validInvoices).toMatchObject([
			{ stripeInvoiceId: "in_admin_finalized", totalAmount: 80, paymentStatus: "unpaid" }
		]);
	});
});
