/**
 * Package adjustment math and invoice claim guards.
 *
 * 1. evaluatePackageAdjustment
 *    Rejects unrecognized session durations.
 *
 * 2. validatePackageAdjustmentEmailClaim
 *    Rejects wrong status for automatic vs retry attempts and allows stalled failed retries after timeout.
 */
import { describe, expect, test } from "vitest";
import type { Doc } from "#convex/_generated/dataModel";
import {
	evaluatePackageAdjustment,
	PACKAGE_ADJUSTMENT_EMAIL_CLAIM_TIMEOUT_MS,
	PACKAGE_ADJUSTMENT_PAYMENT_DUE_MS,
	REMOTE_PODCAST_ADJUSTMENT_RATE,
	validatePackageAdjustmentEmailClaim,
	type PackageAdjustmentSession
} from "#convex/packages/lib/adjustments";
import {
	testBookingId,
	testPackageAdjustmentId,
	testPackageId
} from "#convex/shared/lib/tests/testIds";
import type { BookingAddon } from "#/domain/booking/catalog";

const now = Date.parse("2030-01-10T00:00:00.000Z");

const MILLISECONDS_PER_HOUR = 60 * 60 * 1000;

const completedSessionStartAt = now - 2 * MILLISECONDS_PER_HOUR;

function packageSession(
	id: string,
	sessionStartAt: number,
	duration: string,
	addons: BookingAddon[] = []
): PackageAdjustmentSession {
	return { _id: testBookingId(id), sessionStartAt, duration, addons };
}

function invoiceAdjustment(
	overrides: Partial<Extract<Doc<"packageAdjustments">, { outcome: "invoice_required" }>> = {}
): Extract<Doc<"packageAdjustments">, { outcome: "invoice_required" }> {
	return {
		_id: testPackageAdjustmentId("adj-1"),
		_creationTime: now,
		outcome: "invoice_required",
		packageId: testPackageId("package1"),
		trigger: "package_expired",
		remotePodcastBookingIds: [],
		quantity: 1,
		rate: REMOTE_PODCAST_ADJUSTMENT_RATE,
		totalAmount: REMOTE_PODCAST_ADJUSTMENT_RATE,
		invoiceNumber: "TEST-ADJ-1",
		createdAt: now,
		invoiceDueAt: now + PACKAGE_ADJUSTMENT_PAYMENT_DUE_MS,
		invoiceEmailStatus: "pending",
		paymentStatus: "unpaid",
		...overrides
	};
}

describe("evaluatePackageAdjustment", () => {
	test("returns invalid_duration when a session duration is unrecognized", () => {
		const evaluation = evaluatePackageAdjustment(
			[packageSession("booking-bad-duration", completedSessionStartAt, "90m")],
			now
		);

		expect(evaluation).toEqual({ kind: "invalid_duration" });
	});
});

describe("validatePackageAdjustmentEmailClaim", () => {
	test("rejects automatic claims unless the invoice email is pending", () => {
		const result = validatePackageAdjustmentEmailClaim(
			invoiceAdjustment({ invoiceEmailStatus: "failed" }),
			{ attempt: "automatic", now }
		);

		expect(result.isErr()).toBe(true);

		if (result.isErr()) {
			expect(result.error).toEqual({ reason: "PACKAGE_ADJUSTMENT_EMAIL_NOT_SENDABLE" });
		}
	});

	test("rejects retry claims unless the invoice email failed", () => {
		const result = validatePackageAdjustmentEmailClaim(
			invoiceAdjustment({ invoiceEmailStatus: "pending" }),
			{ attempt: "retry", now }
		);

		expect(result.isErr()).toBe(true);

		if (result.isErr()) {
			expect(result.error).toEqual({ reason: "PACKAGE_ADJUSTMENT_EMAIL_NOT_SENDABLE" });
		}
	});

	test("allows retry claims on failed invoices after the claim timeout", () => {
		const adjustment = invoiceAdjustment({
			invoiceEmailStatus: "failed",
			invoiceEmailClaimedAt: now - PACKAGE_ADJUSTMENT_EMAIL_CLAIM_TIMEOUT_MS - 1
		});

		const result = validatePackageAdjustmentEmailClaim(adjustment, { attempt: "retry", now });

		expect(result.isOk()).toBe(true);

		if (result.isOk()) {
			expect(result.value).toEqual(adjustment);
		}
	});
});
