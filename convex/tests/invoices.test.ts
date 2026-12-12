/**
 * These tests protect custom invoice creation and invoice/receipt PDF downloads.
 *
 * 1. Custom invoice creation
 *    Rejects negative or non-finite totals without creating an invoice, and stores final numbered invoices for valid bookings.
 *
 * 2. Invoice downloads
 *    Public session and package receipt downloads enforce record existence, lifecycle state, and
 *    the one-hour access window. Successful downloads return PDF bytes, and admin downloads
 *    remain available after that window.
 */
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import {
	adminIdentity,
	seedBooking as seedDefaultBooking,
	seedPackage as seedDefaultPackage
} from "#convex/tests/insertDocumentDefaults";
import { api } from "#convex/_generated/api";
import type { BookingAddon } from "#/domain/booking/catalog";
import { createConvexTest } from "#convex/test.setup";

const now = Date.parse("2030-01-10T00:00:00.000Z");

const oneHour = 60 * 60 * 1000;

type TestClient = ReturnType<typeof createConvexTest>;

beforeEach(() => {
	vi.useFakeTimers();
	vi.setSystemTime(now);
});

afterEach(() => {
	vi.useRealTimers();
});

describe("custom invoice creation", () => {
	test.each([-1, Number.POSITIVE_INFINITY, Number.NaN])(
		"rejects invalid custom total %s without creating an invoice",
		async (customTotalDueAmount) => {
			const t = createConvexTest();
			const bookingId = await seedBooking(t);

			const result = await t
				.withIdentity(adminIdentity)
				.mutation(api.stripe.customInvoices.createCustomInvoice, {
					bookingId,
					addons: [],
					includeDepositLineItem: true,
					customTotalDueAmount
				});

			expect(result).toEqual([{ reason: "INVALID_CUSTOM_TOTAL_DUE_AMOUNT" }, null]);
			expect(await readCustomInvoices(t)).toEqual([]);
		}
	);

	test("stores final numbered custom invoices for valid session sources", async () => {
		const t = createConvexTest();
		const bookingId = await seedBooking(t);
		const admin = t.withIdentity(adminIdentity);

		const bookingResult = await admin.mutation(api.stripe.customInvoices.createCustomInvoice, {
			bookingId,
			addons: ["Teleprompter"],
			includeDepositLineItem: false,
			customTotalDueAmount: 321
		});

		const invoices = await t
			.withIdentity(adminIdentity)
			.query(api.stripe.customInvoices.listCustomInvoicesForBooking, { bookingId });

		expect(bookingResult[0]).toBeNull();
		expect(invoices).toMatchObject([
			null,
			[expect.objectContaining({ bookingId, customTotalDueAmount: 321 })]
		]);
		expect(invoices[1]?.[0]?.invoiceNumber).toMatch(/^VV-20300110-/);
	});
});

describe("invoice download access", () => {
	test("rejects missing, unconfirmed, and expired public session invoices", async () => {
		const t = createConvexTest();

		const missing = await t.action(api.stripe.invoices.getBookingInvoicePdfByStripeSessionId, {
			stripeSessionId: "missing"
		});

		await seedBooking(t, { status: "pending_payment", stripeSessionId: "pending" });

		await seedBooking(t, {
			status: "confirmed",
			stripeSessionId: "expired",
			paymentCompletedAt: now - oneHour - 1
		});

		expect(missing).toEqual([{ reason: "BOOKING_NOT_FOUND" }, null]);
		expect(
			await t.action(api.stripe.invoices.getBookingInvoicePdfByStripeSessionId, {
				stripeSessionId: "pending"
			})
		).toEqual([{ reason: "BOOKING_NOT_CONFIRMED" }, null]);
		expect(
			await t.action(api.stripe.invoices.getBookingInvoicePdfByStripeSessionId, {
				stripeSessionId: "expired"
			})
		).toEqual([{ reason: "INVOICE_DOWNLOAD_EXPIRED" }, null]);
	});

	test("allows current public downloads for confirmed and email-failed sessions", async () => {
		const t = createConvexTest();
		await seedBooking(t, { status: "confirmed", stripeSessionId: "confirmed" });
		await seedBooking(t, { status: "email_failed", stripeSessionId: "email-failed" });

		await Promise.all(
			["confirmed", "email-failed"].map(async (stripeSessionId) => {
				const [error, payload] = await t.action(
					api.stripe.invoices.getBookingInvoicePdfByStripeSessionId,
					{ stripeSessionId }
				);

				expect(error).toBeNull();
				expect(payload).toMatchObject({ contentType: "application/pdf" });
				const pdf = new TextDecoder().decode(payload?.content);
				expect(pdf.startsWith("%PDF-")).toBe(true);
				expect(pdf.trimEnd().endsWith("%%EOF")).toBe(true);
			})
		);
	});

	test("allows current public receipt downloads for confirmed and email-failed sessions", async () => {
		const t = createConvexTest();
		await seedBooking(t, { status: "confirmed", stripeSessionId: "confirmed-receipt" });
		await seedBooking(t, { status: "email_failed", stripeSessionId: "email-failed-receipt" });

		await Promise.all(
			["confirmed-receipt", "email-failed-receipt"].map(async (stripeSessionId) => {
				const [error, payload] = await t.action(
					api.stripe.invoices.getBookingReceiptPdfByStripeSessionId,
					{ stripeSessionId }
				);

				expect(error).toBeNull();
				expect(payload).toMatchObject({ contentType: "application/pdf" });
				expect(payload?.filename).toMatch(/^booking-receipt-/);
				const pdf = new TextDecoder().decode(payload?.content);
				expect(pdf.startsWith("%PDF-")).toBe(true);
				expect(pdf.trimEnd().endsWith("%%EOF")).toBe(true);
			})
		);
	});

	test("allows current public receipt downloads for paid packages", async () => {
		const t = createConvexTest();
		const paidPackageId = await seedPackage(t, { createdAt: now, paidAt: now, status: "paid" });

		const scheduleFailedPackageId = await seedPackage(t, {
			createdAt: now,
			paidAt: now,
			status: "schedule_email_failed"
		});

		const unpaidPackageId = await seedPackage(t, { createdAt: now });

		expect(
			await t.action(api.stripe.invoices.getPackageReceiptPdfById, { packageId: unpaidPackageId })
		).toEqual([{ reason: "PACKAGE_NOT_PAID" }, null]);

		await Promise.all(
			[paidPackageId, scheduleFailedPackageId].map(async (packageId) => {
				const [error, payload] = await t.action(api.stripe.invoices.getPackageReceiptPdfById, {
					packageId
				});

				expect(error).toBeNull();
				expect(payload).toMatchObject({ contentType: "application/pdf" });
				expect(payload?.filename).toMatch(/^package-receipt-/);
				const pdf = new TextDecoder().decode(payload?.content);
				expect(pdf.startsWith("%PDF-")).toBe(true);
				expect(pdf.trimEnd().endsWith("%%EOF")).toBe(true);
			})
		);
	});

	test("expires public package receipt downloads while keeping admin download available", async () => {
		const t = createConvexTest();
		const expiredPaidAt = now - oneHour - 1;

		const expiredPackageId = await seedPackage(t, {
			createdAt: expiredPaidAt,
			paidAt: expiredPaidAt,
			status: "paid"
		});

		expect(
			await t.action(api.stripe.invoices.getPackageReceiptPdfById, { packageId: expiredPackageId })
		).toEqual([{ reason: "INVOICE_DOWNLOAD_EXPIRED" }, null]);

		const [adminError, adminPayload] = await t
			.withIdentity(adminIdentity)
			.action(api.stripe.invoices.getAdminPackageReceiptPdfById, { packageId: expiredPackageId });

		expect(adminError).toBeNull();
		expect(adminPayload).toMatchObject({ contentType: "application/pdf" });
		expect(adminPayload?.filename).toMatch(/^package-receipt-/);
		const pdf = new TextDecoder().decode(adminPayload?.content);
		expect(pdf.startsWith("%PDF-")).toBe(true);
		expect(pdf.trimEnd().endsWith("%%EOF")).toBe(true);
	});

	test("allows admin booking receipt downloads for confirmed sessions", async () => {
		const t = createConvexTest();
		const bookingId = await seedBooking(t, { status: "confirmed" });

		const [error, payload] = await t
			.withIdentity(adminIdentity)
			.action(api.stripe.invoices.getAdminBookingReceiptPdfByBookingId, { bookingId });

		expect(error).toBeNull();
		expect(payload).toMatchObject({ contentType: "application/pdf" });
		expect(payload?.filename).toMatch(/^booking-receipt-/);
		const pdf = new TextDecoder().decode(payload?.content);
		expect(pdf.startsWith("%PDF-")).toBe(true);
		expect(pdf.trimEnd().endsWith("%%EOF")).toBe(true);
	});
});

async function seedBooking(
	t: TestClient,
	overrides: {
		email?: string;
		paymentCompletedAt?: number;
		status?: "pending_payment" | "confirmed" | "email_failed";
		stripeSessionId?: string;
	} = {}
) {
	const status = overrides.status ?? "confirmed";

	return await seedDefaultBooking(t, {
		email: overrides.email ?? "customer@example.com",
		date: "2030-01-20",
		time: "10:00",
		sessionStartAt: Date.parse("2030-01-19T23:00:00.000Z"),
		status,
		pendingPaymentCreatedAt: now,
		paymentCompletedAt: overrides.paymentCompletedAt ?? now,
		stripeSessionId: overrides.stripeSessionId,
		receiptNumber: status === "pending_payment" ? undefined : "VV-TEST-BOOK-001"
	});
}

function packageFields(createdAt: number) {
	return {
		name: "Package customer",
		phone: "0400000000",
		accountName: "Package account",
		email: "package@example.com",
		duration: "1h",
		addons: [] satisfies BookingAddon[],
		packageSize: 4 as const,
		singleSessionAmount: 250,
		packageSubtotalAmount: 912.34,
		discountPercent: 12.5,
		discountAmount: 123.45,
		totalDueAmount: 876.54,
		invoiceLineItems: [
			{ amount: 999.99, description: "Stored studio package", quantity: 4, rate: 249.9975 },
			{ amount: -123.45, description: "Stored package discount", quantity: 1, rate: -123.45 }
		],
		status: "pending_payment" as const,
		archived: false,
		createdAt,
		receiptNumber: "VV-STORED-001",
		receiptEmailStatus: "sent" as const
	};
}

async function seedPackage(
	t: TestClient,
	options: {
		createdAt: number;
		paidAt?: number;
		status?: "pending_payment" | "paid" | "schedule_email_failed";
	}
) {
	return await seedDefaultPackage(t, {
		...packageFields(options.createdAt),
		status: options.status ?? "pending_payment",
		paidAt: options.paidAt
	});
}

async function readCustomInvoices(t: TestClient) {
	return await t.run((ctx) => ctx.db.query("customInvoices").collect());
}
