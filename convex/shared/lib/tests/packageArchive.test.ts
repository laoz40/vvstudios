/**
 * Package auto-archive rules.
 *
 * 1. isPackageEligibleForAutoArchive
 *    Rejects packages before expiry or with unresolved adjustments.
 */
import { describe, expect, test } from "vitest";
import type { Doc, Id } from "#convex/_generated/dataModel";
import { isPackageEligibleForAutoArchive } from "#convex/packages/lib/archive";

const now = Date.parse("2030-06-01T00:00:00.000Z");

const pastSessionStartAt = Date.parse("2030-01-01T10:00:00.000Z");

type PackageAutoArchiveFields = Pick<Doc<"packages">, "status" | "expiresAt" | "packageSize">;

function packageRecord(
	overrides: Partial<PackageAutoArchiveFields> = {}
): PackageAutoArchiveFields {
	return { status: "paid", expiresAt: pastSessionStartAt, packageSize: 4, ...overrides };
}

const completedSession = {
	// SAFETY: unit test fixture id; evaluatePackageAdjustment only reads duration and session times.
	_id: "10000;bookings" as Id<"bookings">,
	duration: "1h" as const,
	sessionStartAt: pastSessionStartAt,
	addons: []
};

describe("isPackageEligibleForAutoArchive", () => {
	test("rejects packages before expiry with unresolved adjustments", () => {
		expect(
			isPackageEligibleForAutoArchive(
				packageRecord({ expiresAt: Date.parse("2099-01-01T00:00:00.000Z") }),
				[completedSession],
				null,
				null,
				now
			)
		).toBe(false);

		expect(
			isPackageEligibleForAutoArchive(
				packageRecord(),
				[completedSession],
				{ outcome: "invoice_required", paymentStatus: "unpaid" },
				null,
				now
			)
		).toBe(false);
	});
});
