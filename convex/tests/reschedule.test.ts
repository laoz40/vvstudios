/**
 * These tests cover reschedule link eligibility.
 *
 * 1. Link and booking eligibility
 *    Unknown, used, expired, past-session, and unsupported booking links must be rejected,
 *    while links for every supported booking state remain accessible.
 */
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { seedBooking, seedBookingSettings } from "#convex/tests/insertDocumentDefaults";
import { internal } from "#convex/_generated/api";
import type { Id } from "#convex/_generated/dataModel";
import { createConvexTest } from "#convex/test.setup";

const now = Date.parse("2030-01-01T00:00:00.000Z");

const originalSessionStartAt = Date.parse("2030-01-09T23:00:00.000Z");

type TestClient = ReturnType<typeof createConvexTest>;

beforeEach(() => {
	vi.useFakeTimers();
	vi.setSystemTime(now);
});

afterEach(() => {
	vi.useRealTimers();
});

describe("customer booking rescheduling", () => {
	test("rejects invalid links and bookings while accepting supported booking states", async () => {
		const rejectedCases = [
			{ kind: "unknown", expectedReason: "RESCHEDULE_LINK_NOT_FOUND" },
			{ kind: "used", expectedReason: "RESCHEDULE_LINK_USED" },
			{ kind: "expired", expectedReason: "RESCHEDULE_LINK_EXPIRED" },
			{ kind: "past-session", expectedReason: "RESCHEDULE_LINK_EXPIRED" },
			{ kind: "unsupported-status", expectedReason: "BOOKING_NOT_RESCHEDULABLE" }
		] as const;

		await Promise.all(
			rejectedCases.map(async (testCase) => {
				const t = createConvexTest();
				const seeded = await seedReschedulableSession(t);
				let token = seeded.token;

				if (testCase.kind === "unknown") {
					token = "unknown-reschedule-token";
				} else {
					await t.run(async (ctx) => {
						if (testCase.kind === "used") {
							await ctx.db.patch("bookingRescheduleLinks", seeded.linkId, {
								status: "used",
								usedAt: now
							});
						}

						if (testCase.kind === "expired") {
							await ctx.db.patch("bookingRescheduleLinks", seeded.linkId, { status: "expired" });
						}

						if (testCase.kind === "past-session") {
							await ctx.db.patch("bookings", seeded.bookingId, { sessionStartAt: now - 1 });
						}

						if (testCase.kind === "unsupported-status") {
							await ctx.db.patch("bookings", seeded.bookingId, { status: "cancelled" });
						}
					});
				}

				const bookingBefore = await readBooking(t, seeded.bookingId);

				const result = await t.query(
					internal.sessions.reschedule.getValidRescheduleLinkAndSession,
					{ token, now }
				);

				expect(result).toEqual([{ reason: testCase.expectedReason }, null]);
				expect(await readBooking(t, seeded.bookingId)).toEqual(bookingBefore);
			})
		);

		const supportedCases = [
			{ status: "confirmed" as const },
			{ status: "email_failed" as const },
			{ status: "failed" as const, bookingFailureCode: "BOOKING_TIME_UNAVAILABLE" as const },
			{ status: "failed" as const, bookingFailureCode: "GOOGLE_CALENDAR_CREATE_FAILED" as const }
		];

		await Promise.all(
			supportedCases.map(async (bookingState) => {
				const t = createConvexTest();
				const seeded = await seedReschedulableSession(t);
				await t.run((ctx) => ctx.db.patch("bookings", seeded.bookingId, bookingState));

				const result = await t.query(
					internal.sessions.reschedule.getValidRescheduleLinkAndSession,
					{ token: seeded.token, now }
				);

				expect(result[0]).toBeNull();
				expect(result[1]?.session._id).toBe(seeded.bookingId);
			})
		);
	});
});

async function readBooking(t: TestClient, bookingId: Id<"bookings">) {
	return await t.run((ctx) => ctx.db.get("bookings", bookingId));
}

async function seedReschedulableSession(t: TestClient) {
	await seedBookingSettings(t);

	const bookingId = await seedBooking(t, {
		sessionStartAt: originalSessionStartAt,
		service: "Remote Podcast",
		pendingPaymentCreatedAt: now,
		googleCalendarId: "primary-calendar",
		googleEventId: "original-event",
		reminderEmailClaimedAt: now - 3,
		reminderEmailSentAt: now - 2,
		reminderEmailFailureCode: "SEND_FAILED"
	});

	const linkResult = await t.mutation(internal.sessions.reschedule.createActiveRescheduleLink, {
		bookingId,
		expiresAt: originalSessionStartAt,
		now
	});

	if (linkResult[0] !== null) throw new Error("Failed to seed reschedule link");

	return { bookingId, linkId: linkResult[1].linkId, token: linkResult[1].token };
}
