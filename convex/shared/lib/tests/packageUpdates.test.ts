/**
 * Package admin update pricing snapshots from buildPackageUpdatePatch.
 *
 * 1. Twelve-session discount tier
 *    Applies the 15% discount and produces invoice line items summing to totalDueAmount.
 */
import { describe, expect, test } from "vitest";
import { buildPackageUpdatePatch, parsePackageUpdate } from "#convex/packages/lib/updates";
import { testPackageId } from "#convex/shared/lib/tests/testIds";

const packageId = testPackageId("package-1");

function buildPatchFromArgs(args: Parameters<typeof parsePackageUpdate>[0]) {
	const parsed = parsePackageUpdate(args);

	if (parsed.isErr()) {
		throw new Error("Expected valid package update args");
	}

	return buildPackageUpdatePatch(args, parsed.value);
}

function sumLineItems(lineItems: { amount: number }[] | undefined) {
	return lineItems?.reduce((total, item) => total + item.amount, 0) ?? 0;
}

describe("buildPackageUpdatePatch", () => {
	test("applies a fifteen percent discount on a twelve-session one-hour package", () => {
		const patch = buildPatchFromArgs({
			packageId,
			name: "Package customer",
			phone: "0400000000",
			accountName: "Account",
			email: "customer@example.com",
			duration: "1h",
			addons: [],
			packageSize: 12
		});

		expect(patch.discountPercent).toBe(15);
		expect(patch.discountAmount).toBe(360);
		expect(patch.totalDueAmount).toBe(2040);
		expect(sumLineItems(patch.invoiceLineItems)).toBe(2040);
	});
});
