/**
 * Stripe checkout line item adapter.
 *
 * 1. Cents conversion
 *    AUD list prices map to Stripe unit_amount in cents.
 *
 * 2. Zero-quantity omission
 *    Quantity-tracked add-ons with no quantity are excluded from checkout lines.
 *
 * 3. Invalid duration
 *    Returns BOOKING_INVALID_DURATION for unknown session or package durations.
 */
import { err, ok } from "neverthrow";
import { describe, expect, test } from "vitest";
import {
	buildPackageCheckoutLineItems,
	buildSessionCheckoutLineItems
} from "#studio/features/booking-invoice/lib/stripe-checkout-line-items";

describe("buildSessionCheckoutLineItems", () => {
	test("converts AUD prices to Stripe cents", () => {
		const result = buildSessionCheckoutLineItems({ duration: "1h", addons: [] });

		expect(result.map((items) => items[0]?.price_data)).toEqual(
			ok({ currency: "aud", unit_amount: 20_000, product_data: { name: "Studio Hire (1h)" } })
		);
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

	test("rejects an invalid duration", () => {
		const result = buildSessionCheckoutLineItems({ duration: "4h", addons: [] });

		expect(result).toEqual(err({ reason: "BOOKING_INVALID_DURATION" }));
	});
});

describe("buildPackageCheckoutLineItems", () => {
	test("rejects an invalid duration", () => {
		const result = buildPackageCheckoutLineItems({ duration: "4h", packageSize: 4, addons: [] });

		expect(result).toEqual(err({ reason: "BOOKING_INVALID_DURATION" }));
	});
});
