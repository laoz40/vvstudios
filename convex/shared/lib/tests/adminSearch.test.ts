/**
 * Admin search helpers.
 *
 * 1. normalizePhone
 *    Strips formatting and normalizes Australian +61 numbers to a leading 0.
 */
import { describe, expect, test } from "vitest";
import { normalizePhone } from "#convex/shared/lib/contactNormalization";

describe("contactNormalization", () => {
	test("normalizePhone", () => {
		expect(normalizePhone("+61 434 367 184")).toBe("0434367184");
		expect(normalizePhone(" 0434 367 184 ")).toBe("0434367184");
		expect(normalizePhone("0434367184")).toBe("0434367184");
	});
});
