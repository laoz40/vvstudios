/**
 * These tests cover reading package sessions from a customer scheduling link.
 *
 * 1. Public scheduling-link access
 *    Unknown, unpaid, disabled, and expired links cannot read package scheduling data.
 *
 * 2. Scheduling token validation
 *    Unknown and expired tokens cannot create records, while a valid paid token creates a session.
 */
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { packageDocument } from "#convex/tests/insertDocumentDefaults";
import { mswServer } from "#convex/tests/mswServer";
import { api } from "#convex/_generated/api";
import { hashRescheduleToken } from "#convex/sessions/lib/rescheduleLinks";
import { createConvexTest } from "#convex/test.setup";

const now = Date.parse("2030-01-01T00:00:00.000Z");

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
		await seedSettings(t);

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

async function seedPackage(
	t: TestClient,
	overrides: {
		expiresAt?: number;
		scheduleLinkStatus?: "active" | "disabled";
		status?: "paid" | "pending_payment";
	} = {},
	token = "package-scheduling-token"
) {
	const scheduleTokenHash = await hashRescheduleToken(token);

	const packageId = await t.run((ctx) =>
		ctx.db.insert(
			"packages",
			packageDocument({
				name: "Test customer",
				phone: "0400000000",
				accountName: "Test account",
				email: "customer@example.com",
				duration: "1h",
				addons: ["4K UHD Recording"],
				packageSize: 4,
				singleSessionAmount: 100,
				packageSubtotalAmount: 400,
				discountPercent: 10,
				discountAmount: 40,
				totalDueAmount: 360,
				status: overrides.status ?? "paid",
				archived: false,
				createdAt: now - 1_000,
				paidAt: now - 100,
				expiresAt: overrides.expiresAt ?? Date.parse("2030-01-20T00:00:00.000Z"),
				receiptEmailStatus: "sent",
				scheduleTokenHash,
				scheduleLinkStatus: overrides.scheduleLinkStatus ?? "active"
			})
		)
	);

	return { packageId, token };
}

async function readBookings(t: TestClient) {
	return await t.run((ctx) => ctx.db.query("bookings").collect());
}

async function seedSettings(t: TestClient) {
	await t.run((ctx) =>
		ctx.db.insert("bookingSettings", {
			key: "main",
			leadTimeMinutes: 60,
			eventBufferMinutes: 15,
			maxDaysAhead: 30,
			weekSchedule: Array.from({ length: 7 }, () => ({ startTime: "09:00", endTime: "17:00" })),
			updatedAt: now
		})
	);
}
