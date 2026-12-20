/**
 * These tests cover reading package sessions, creating package sessions, and checking
 * package availability from a customer scheduling link.
 *
 * 1. Public scheduling-link access
 *    Unknown, unpaid, disabled, and expired links cannot read package scheduling data.
 *
 * 2. Scheduling token validation
 *    Unknown and expired tokens cannot create records, while a valid paid token creates a session.
 *
 * 3. Studio slot conflict enforcement
 *    Package session creation rejects confirmed bookings, email_failed bookings, and active holds
 *    before calling Google Calendar, allows expired holds, and deletes orphan Calendar events when
 *    a conflicting hold appears before the final save.
 *
 * 4. Package availability with active holds
 *    Package busy windows include active Convex reservations within the bookable range and ignore
 *    expired or out-of-range holds.
 */
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import {
	seedBooking,
	seedBookingSettings,
	seedPackage as seedDefaultPackage
} from "#convex/tests/insertDocumentDefaults";
import { mswServer } from "#/tests/mswServer";
import { api } from "#convex/_generated/api";
import { hashToken } from "#convex/shared/lib/crypto/tokens";
import { SLOT_RESERVATION_TTL_MS } from "#convex/sessions/lib/reservations";
import { createConvexTest } from "#convex/test.setup";

const now = Date.parse("2030-01-01T00:00:00.000Z");

// 2030-01-11 10:00 Australia/Sydney (AEDT, UTC+11) = 2030-01-10T23:00:00.000Z
const targetStartAt = Date.parse("2030-01-10T23:00:00.000Z");

const target = {
	date: "2030-01-11",
	time: "10:00",
	service: "Table Setup" as const,
	remotePodcast: false
};

const calendarEventsUrl = "https://www.googleapis.com/calendar/v3/calendars/:calendarId/events";

type TestClient = ReturnType<typeof createConvexTest>;

beforeEach(() => {
	vi.useFakeTimers({ toFake: ["Date"] });
	vi.setSystemTime(now);

	mswServer.use(
		http.get(calendarEventsUrl, () => HttpResponse.json({ items: [] })),
		http.post(calendarEventsUrl, () => HttpResponse.json({ id: "created_event" })),
		http.get(`${calendarEventsUrl}/:eventId`, () => HttpResponse.json({ status: "confirmed" }))
	);
});

afterEach(() => {
	vi.useRealTimers();
});

describe("package scheduling link access", () => {
	test.each([
		{ name: "unknown", seed: false, overrides: {}, expectedReason: "PACKAGE_LINK_INVALID" },
		{
			name: "unpaid",
			seed: true,
			overrides: { status: "pending_payment" as const },
			expectedReason: "PACKAGE_NOT_PAID"
		},
		{
			name: "disabled",
			seed: true,
			overrides: { scheduleLinkStatus: "disabled" as const },
			expectedReason: "PACKAGE_LINK_INACTIVE"
		},
		{
			name: "expired",
			seed: true,
			overrides: { expiresAt: now },
			expectedReason: "PACKAGE_LINK_EXPIRED"
		}
	])("rejects a $name token on the public read path", async (testCase) => {
		const t = createConvexTest();
		const seededPackage = testCase.seed ? await seedPackage(t, testCase.overrides) : null;

		const result = await t.query(api.packages.scheduling.getPackageByToken, {
			token: seededPackage?.token ?? "unknown-token"
		});

		expect(result).toEqual([{ reason: testCase.expectedReason }, null]);
	});
});

describe("package session creation validation", () => {
	test.each([
		{ name: "invalid", seed: false, overrides: {}, expectedReason: "PACKAGE_LINK_INVALID" },
		{
			name: "expired",
			seed: true,
			overrides: { expiresAt: now },
			expectedReason: "PACKAGE_LINK_EXPIRED"
		}
	])("rejects an $name package token without creating records", async (testCase) => {
		const t = createConvexTest();
		const seededPackage = testCase.seed ? await seedPackage(t, testCase.overrides) : null;

		const result = await t.action(api.packages.scheduling.createPackageSession, {
			token: seededPackage?.token ?? "unknown-token",
			...target
		});

		expect(result).toEqual([{ reason: testCase.expectedReason }, null]);
		expect(await readBookings(t)).toEqual([]);
	});

	test("creates a session for a valid paid scheduling token", async () => {
		const t = createConvexTest();
		const validPackage = await seedPackage(t, {}, "valid-schedule-token");
		await seedBookingSettings(t);

		const validResult = await t.action(api.packages.scheduling.createPackageSession, {
			token: validPackage.token,
			...target
		});

		expect(validResult[0]).toBeNull();
		expect(
			await t.query(api.packages.scheduling.getPackageByToken, { token: validPackage.token })
		).toMatchObject([
			null,
			expect.objectContaining({
				sessions: [expect.objectContaining({ date: "2030-01-11", time: "10:00" })]
			})
		]);
	});
});

describe("package session studio slot conflicts", () => {
	test.each([
		{
			name: "confirmed booking overlapping the buffer",
			bookingOverrides: {
				status: "confirmed" as const,
				sessionStartAt: targetStartAt + 70 * 60 * 1000
			}
		},
		{
			name: "email_failed booking at the same time",
			bookingOverrides: { status: "email_failed" as const, sessionStartAt: targetStartAt }
		},
		{
			name: "active Convex reservation hold",
			bookingOverrides: {
				status: "confirmed" as const,
				sessionStartAt: targetStartAt + 24 * 60 * 60 * 1000,
				reservationCreatedAt: now - 60_000,
				reservationSessionStartAt: targetStartAt + 70 * 60 * 1000,
				reservationDuration: "1h"
			}
		}
	])("rejects a $name before calling Google Calendar", async (testCase) => {
		const t = createConvexTest();
		const validPackage = await seedPackage(t, {}, "conflict-token");
		await seedBookingSettings(t);
		await seedBooking(t, testCase.bookingOverrides);

		let calendarHits = 0;

		mswServer.use(
			http.get(calendarEventsUrl, () => {
				calendarHits += 1;

				return HttpResponse.json({ items: [] });
			}),
			http.post(calendarEventsUrl, () => {
				calendarHits += 1;

				return HttpResponse.json({ id: "created_event" });
			})
		);

		const result = await t.action(api.packages.scheduling.createPackageSession, {
			token: validPackage.token,
			...target
		});

		expect(result).toEqual([{ reason: "BOOKING_TIME_UNAVAILABLE" }, null]);
		expect(calendarHits).toBe(0);
		expect(await readBookings(t)).toHaveLength(1);
	});

	test("allows booking when an overlapping hold has expired", async () => {
		const t = createConvexTest();
		const validPackage = await seedPackage(t, {}, "expired-hold-token");
		await seedBookingSettings(t);

		await seedBooking(t, {
			status: "confirmed",
			sessionStartAt: targetStartAt + 24 * 60 * 60 * 1000,
			reservationCreatedAt: now - SLOT_RESERVATION_TTL_MS,
			reservationSessionStartAt: targetStartAt,
			reservationDuration: "1h"
		});

		const result = await t.action(api.packages.scheduling.createPackageSession, {
			token: validPackage.token,
			...target
		});

		expect(result[0]).toBeNull();
		expect(await readBookings(t)).toHaveLength(2);
	});

	test("rejects on save and deletes the orphan Google Calendar event when a conflict appears mid-flight", async () => {
		const t = createConvexTest();
		const validPackage = await seedPackage(t, {}, "race-conflict-token");
		await seedBookingSettings(t);

		const deletedEventIds: string[] = [];

		mswServer.use(
			http.post(calendarEventsUrl, async () => {
				await seedBooking(t, {
					status: "confirmed",
					sessionStartAt: targetStartAt + 24 * 60 * 60 * 1000,
					reservationCreatedAt: now,
					reservationSessionStartAt: targetStartAt,
					reservationDuration: "1h"
				});

				return HttpResponse.json({ id: "orphan_event" });
			}),
			http.delete(`${calendarEventsUrl}/:eventId`, ({ params }) => {
				deletedEventIds.push(String(params.eventId));

				return new HttpResponse(null, { status: 204 });
			})
		);

		const result = await t.action(api.packages.scheduling.createPackageSession, {
			token: validPackage.token,
			...target
		});

		expect(result).toEqual([{ reason: "BOOKING_TIME_UNAVAILABLE" }, null]);
		expect(deletedEventIds).toEqual(["orphan_event"]);
		expect(await readBookings(t)).toHaveLength(1);
	});

	test("allows only one of two competing package session bookings for the same slot and deletes the loser's Calendar event", async () => {
		const t = createConvexTest();
		const firstPackage = await seedPackage(t, {}, "competing-first-token");
		const secondPackage = await seedPackage(t, {}, "competing-second-token");
		await seedBookingSettings(t);

		let eventCounter = 0;
		const deletedEventIds: string[] = [];

		mswServer.use(
			http.post(calendarEventsUrl, () => {
				eventCounter += 1;

				return HttpResponse.json({ id: `competing_event_${eventCounter}` });
			}),
			http.delete(`${calendarEventsUrl}/:eventId`, ({ params }) => {
				deletedEventIds.push(String(params.eventId));

				return new HttpResponse(null, { status: 204 });
			})
		);

		const results = await Promise.all([
			t.action(api.packages.scheduling.createPackageSession, {
				token: firstPackage.token,
				...target
			}),
			t.action(api.packages.scheduling.createPackageSession, {
				token: secondPackage.token,
				...target
			})
		]);

		const successes = results.filter((entry) => entry[0] === null);
		const failures = results.filter((entry) => entry[0] !== null);

		expect(successes).toHaveLength(1);
		expect(failures).toEqual([[{ reason: "BOOKING_TIME_UNAVAILABLE" }, null]]);
		expect(deletedEventIds).toHaveLength(1);
		expect(await readBookings(t)).toHaveLength(1);
	});
});

describe("package calendar availability with active holds", () => {
	test("includes active Convex reservations within the bookable range and ignores expired or out-of-range holds", async () => {
		const t = createConvexTest();
		const validPackage = await seedPackage(t, {}, "availability-holds-token");

		await seedBooking(t, {
			status: "confirmed",
			sessionStartAt: targetStartAt + 24 * 60 * 60 * 1000,
			reservationCreatedAt: now - 1_000,
			reservationSessionStartAt: targetStartAt,
			reservationDuration: "1h"
		});

		await seedBooking(t, {
			status: "confirmed",
			sessionStartAt: targetStartAt + 48 * 60 * 60 * 1000,
			reservationCreatedAt: now - SLOT_RESERVATION_TTL_MS,
			reservationSessionStartAt: targetStartAt + 3 * 60 * 60 * 1000,
			reservationDuration: "1h"
		});

		await seedBooking(t, {
			status: "confirmed",
			sessionStartAt: Date.parse("2030-01-24T23:00:00.000Z"),
			reservationCreatedAt: now - 1_000,
			reservationSessionStartAt: Date.parse("2030-01-25T23:00:00.000Z"),
			reservationDuration: "1h"
		});

		const result = await t.action(api.packages.schedulingCalendar.getPackageBusyWindows, {
			token: validPackage.token,
			rateLimitKey: "availability-holds-client"
		});

		expect(result[0]).toBeNull();
		expect(result[1]?.busyWindowsByMonth).toEqual({
			"2030-01": [
				expect.objectContaining({
					date: "2030-01-11",
					busyPeriods: [
						expect.objectContaining({
							startAt: targetStartAt,
							endAt: targetStartAt + 60 * 60 * 1000
						})
					]
				})
			]
		});
	});
});

async function seedPackage(
	t: TestClient,
	overrides: {
		expiresAt?: number;
		scheduleLinkStatus?: "active" | "disabled";
		status?: "paid" | "pending_payment";
	} = {},
	token = "package-scheduling-token"
) {
	const scheduleTokenHash = await hashToken(token);

	const packageId = await seedDefaultPackage(t, {
		addons: ["4K UHD Recording"],
		singleSessionAmount: 100,
		packageSubtotalAmount: 400,
		discountPercent: 10,
		discountAmount: 40,
		totalDueAmount: 360,
		status: overrides.status ?? "paid",
		createdAt: now - 1_000,
		paidAt: now - 100,
		expiresAt: overrides.expiresAt ?? Date.parse("2030-01-20T00:00:00.000Z"),
		receiptEmailStatus: "sent",
		scheduleTokenHash,
		scheduleLinkStatus: overrides.scheduleLinkStatus ?? "active"
	});

	return { packageId, token };
}

async function readBookings(t: TestClient) {
	return await t.run((ctx) => ctx.db.query("bookings").collect());
}
