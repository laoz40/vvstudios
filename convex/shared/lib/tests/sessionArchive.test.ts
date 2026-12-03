/**
 * Session auto-archive rules.
 *
 * 1. isSessionEligibleForAutoArchive
 *    Rejects upcoming sessions and sessions with unpaid invoice summaries.
 */
import { describe, expect, test } from "vitest";
import type { Doc } from "#convex/_generated/dataModel";
import { isSessionEligibleForAutoArchive } from "#convex/sessions/lib/archive";

const pastStartAt = Date.parse("2020-01-01T00:00:00.000Z");

const now = Date.parse("2025-06-01T00:00:00.000Z");

type SessionAutoArchiveFields = Pick<Doc<"bookings">, "status" | "sessionStartAt" | "editStatus">;

function booking(overrides: Partial<SessionAutoArchiveFields> = {}): SessionAutoArchiveFields {
	return {
		status: "confirmed",
		sessionStartAt: pastStartAt,
		editStatus: "completed",
		...overrides
	};
}

describe("isSessionEligibleForAutoArchive", () => {
	test("rejects upcoming sessions and unpaid invoice summaries", () => {
		expect(
			isSessionEligibleForAutoArchive(
				booking({ sessionStartAt: Date.parse("2099-01-01T00:00:00.000Z") }),
				null,
				now
			)
		).toBe(false);

		expect(
			isSessionEligibleForAutoArchive(booking(), { paymentStatus: "unpaid", totalAmount: 50 }, now)
		).toBe(false);
	});
});
