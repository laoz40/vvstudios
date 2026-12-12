/**
 * Upfront payment totals must match between Stripe checkout and booking receipts, and session invoices must balance.
 *
 * 1. Single session parity
 *    Receipt total paid must equal the Stripe checkout total for the same booking.
 *
 * 2. Session with quantity add-ons
 *    Essential edit quantity must charge the same amount at checkout and on the receipt, and zero-quantity add-ons are omitted.
 *
 * 3. Package checkout parity
 *    Package checkout totals must match stored package pricing for the same configuration.
 *
 * 4. Balanced session invoice
 *    Duration, add-ons, editing quantities, deposit, and a manual override produce a balanced invoice.
 */
import { ok } from "neverthrow";
import { describe, expect, test } from "vitest";
import { calculatePackageAmounts } from "#/domain/booking/pricing";
import type { BookingAddon } from "#/domain/booking/catalog";
import { buildBookingInvoiceData } from "#studio/features/booking-invoice/lib/build-booking-invoice-data";
import { SAMPLE_BOOKING_INVOICE_INPUT } from "#studio/features/booking-invoice/lib/sample-booking-invoice-input";
import {
	buildPackageCheckoutLineItems,
	buildSessionCheckoutLineItems,
	type PackageCheckoutLineItems,
	type SessionCheckoutLineItem
} from "#studio/features/booking-invoice/lib/stripe-checkout-line-items";
import { calculateBookingReceiptAmounts } from "#studio/features/booking-invoice/lib/calculate-booking-receipt-amounts";

const SESSION_1H_TOTAL_DOLLARS = 200;

const SESSION_1H_WITH_ESSENTIAL_EDIT_TOTAL_DOLLARS = 300;

const PACKAGE_8_SESSION_TOTAL_DOLLARS = 3225.6;

function sessionCheckoutTotalDollars(lineItems: SessionCheckoutLineItem[]) {
	return lineItems.reduce((total, item) => {
		return total + (item.price_data.unit_amount * item.quantity) / 100;
	}, 0);
}

function packageCheckoutTotalDollars(checkout: PackageCheckoutLineItems) {
	const subtotal = checkout.lineItems.reduce((total, item) => {
		return total + (item.price_data.unit_amount * item.quantity) / 100;
	}, 0);

	return subtotal - checkout.discount.amount;
}

describe("session receipt and checkout totals", () => {
	test("charges $200 for a one-hour session at checkout and on the receipt", () => {
		const checkout = buildSessionCheckoutLineItems({ duration: "1h", addons: [] });
		const receipt = calculateBookingReceiptAmounts({ duration: "1h", addons: [] });

		expect(checkout.map(sessionCheckoutTotalDollars)).toEqual(ok(SESSION_1H_TOTAL_DOLLARS));

		expect(receipt.totalPaidAmount).toBe(SESSION_1H_TOTAL_DOLLARS);
	});

	test("charges $300 for a one-hour session with one essential edit", () => {
		const checkout = buildSessionCheckoutLineItems({
			duration: "1h",
			addons: ["Essential Edit"] satisfies BookingAddon[],
			essentialEditQuantity: "1"
		});

		const receipt = calculateBookingReceiptAmounts({
			duration: "1h",
			addons: ["Essential Edit"] satisfies BookingAddon[],
			essentialEditQuantity: "1"
		});

		expect(checkout.map(sessionCheckoutTotalDollars)).toEqual(
			ok(SESSION_1H_WITH_ESSENTIAL_EDIT_TOTAL_DOLLARS)
		);

		expect(receipt.totalPaidAmount).toBe(SESSION_1H_WITH_ESSENTIAL_EDIT_TOTAL_DOLLARS);
	});

	test("omits add-ons with zero quantity", () => {
		const result = buildSessionCheckoutLineItems({
			duration: "1h",
			addons: ["Essential Edit", "Teleprompter"]
		});

		expect(result.map((items) => items.map((item) => item.price_data.product_data.name))).toEqual(
			ok(["Studio Hire (1h)", "Teleprompter"])
		);
	});
});

describe("package checkout and stored pricing totals", () => {
	test("charges $3225.60 for an eight-session package with 4K recording", () => {
		const packageInput = {
			duration: "3h" as const,
			packageSize: 8 as const,
			addons: ["4K UHD Recording"] satisfies BookingAddon[]
		};

		const checkout = buildPackageCheckoutLineItems(packageInput);
		const packageAmounts = calculatePackageAmounts(packageInput);

		expect(checkout.map(packageCheckoutTotalDollars)).toEqual(ok(PACKAGE_8_SESSION_TOTAL_DOLLARS));

		expect(packageAmounts.totalDueAmount).toBe(PACKAGE_8_SESSION_TOTAL_DOLLARS);
	});
});

describe("session invoice balancing", () => {
	test("builds a balanced session invoice from quantities, deposit, and an admin override", () => {
		const data = buildBookingInvoiceData({
			bookingId: SAMPLE_BOOKING_INVOICE_INPUT.bookingId,
			name: "Test customer",
			phone: "0400000000",
			accountName: "Test account",
			email: "customer@example.com",
			date: "2030-01-20",
			time: "10:00",
			duration: "2h",
			service: "Table Setup",
			addons: ["Teleprompter", "Essential Edit", "Clip Volume Pack"],
			essentialEditQuantity: "2",
			clipsPackageQuantity: "3",
			leadTimeMinutes: 60,
			createdAt: Temporal.Instant.from("2030-01-10T00:00:00.000Z").epochMilliseconds,
			customTotalDueAmount: 700
		});

		expect(data.amounts).toMatchObject({
			baseAmount: 299,
			addonsAmount: 469,
			depositAmount: 50,
			subtotalAmount: 750,
			totalDueAmount: 700
		});
		expect(data.lineItems).toEqual(
			expect.arrayContaining([
				expect.objectContaining({ description: "Rough Cut", quantity: 2, amount: 200 }),
				expect.objectContaining({ description: "Clip Volume Pack", quantity: 3, amount: 240 }),
				expect.objectContaining({ description: "Deposit paid", amount: -50 }),
				expect.objectContaining({ description: "Manual price adjustment", amount: -18 })
			])
		);
		expect(data.lineItems.reduce((total, item) => total + item.amount, 0)).toBe(
			data.amounts.totalDueAmount
		);
	});
});
