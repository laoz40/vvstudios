/**
 * Admin session save outcomes through saveAdminSessionUpdate.
 *
 * 1. Timing edits
 *    Date, time, and duration updates persist and clear reminder email state.
 *
 * 2. Non-timing edits
 *    Name and notes update without touching reminder fields.
 *
 * 3. Expired reservation
 *    Stale reservations return BOOKING_TIME_UNAVAILABLE without mutating the booking.
 *
 * 4. Failed to confirmed
 *    confirmBooking promotes failed bookings to confirmed and clears failure codes.
 */
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { seedBooking } from "#convex/tests/insertDocumentDefaults";
import { internal } from "#convex/_generated/api";
import type { Id } from "#convex/_generated/dataModel";
import type { BookingAddon } from "#/domain/booking/catalog";
import { SLOT_RESERVATION_TTL_MS } from "#convex/sessions/lib/reservations";
import { createConvexTest } from "#convex/test.setup";

const now = Date.parse("2030-01-01T00:00:00.000Z");

const originalSessionStartAt = Date.parse("2030-01-09T23:00:00.000Z");

const rescheduledSessionStartAt = Date.parse("2030-01-10T23:00:00.000Z");

type TestClient = ReturnType<typeof createConvexTest>;

beforeEach(() => {
	vi.useFakeTimers();
	vi.setSystemTime(now);
});

afterEach(() => {
	vi.useRealTimers();
});

describe("saveAdminSessionUpdate", () => {
	test("persists timing edits and clears reminder fields", async () => {
		const t = createConvexTest();

		const bookingId = await seedBooking(t, {
			pendingPaymentCreatedAt: now,
			reminderEmailClaimedAt: now - 60_000,
			reminderEmailSentAt: now - 30_000,
			reminderEmailFailureCode: "SEND_FAILED"
		});

		const result = await saveAdminUpdate(t, bookingId, {
			date: "2030-01-11",
			time: "10:00",
			duration: "2h"
		});

		const booking = await readBooking(t, bookingId);

		expect(result).toEqual([null, null]);
		expect(booking).toMatchObject({
			date: "2030-01-11",
			time: "10:00",
			duration: "2h",
			sessionStartAt: rescheduledSessionStartAt
		});
		expect(booking?.reminderEmailClaimedAt).toBeUndefined();
		expect(booking?.reminderEmailSentAt).toBeUndefined();
		expect(booking?.reminderEmailFailureCode).toBeUndefined();
	});

	test("updates non-timing fields without clearing reminder state", async () => {
		const t = createConvexTest();

		const bookingId = await seedBooking(t, {
			pendingPaymentCreatedAt: now,
			reminderEmailClaimedAt: now - 60_000,
			reminderEmailSentAt: now - 30_000
		});

		const result = await saveAdminUpdate(t, bookingId, {
			name: "Updated name",
			notes: "Updated notes"
		});

		const booking = await readBooking(t, bookingId);

		expect(result).toEqual([null, null]);
		expect(booking).toMatchObject({
			name: "Updated name",
			notes: "Updated notes",
			date: "2030-01-10",
			time: "10:00",
			duration: "1h",
			sessionStartAt: originalSessionStartAt,
			reminderEmailClaimedAt: now - 60_000,
			reminderEmailSentAt: now - 30_000
		});
	});

	test("rejects an expired reservation without changing the booking", async () => {
		const t = createConvexTest();
		const staleReservedAt = now - SLOT_RESERVATION_TTL_MS - 1;

		const bookingId = await seedBooking(t, {
			pendingPaymentCreatedAt: now,
			reservationCreatedAt: staleReservedAt,
			reservationSessionStartAt: rescheduledSessionStartAt,
			reservationDuration: "2h"
		});

		const before = await readBooking(t, bookingId);

		const result = await saveAdminUpdate(
			t,
			bookingId,
			{ date: "2030-01-11", time: "10:00", duration: "2h" },
			{
				reservation: {
					reservedAt: staleReservedAt,
					sessionStartAt: rescheduledSessionStartAt,
					duration: "2h"
				}
			}
		);

		expect(result).toEqual([{ reason: "BOOKING_TIME_UNAVAILABLE" }, null]);
		expect(await readBooking(t, bookingId)).toEqual(before);
	});

	test("promotes a failed booking to confirmed when confirmBooking is set", async () => {
		const t = createConvexTest();

		const bookingId = await seedBooking(t, {
			pendingPaymentCreatedAt: now,
			status: "failed",
			bookingFailureCode: "GOOGLE_CALENDAR_CREATE_FAILED"
		});

		const result = await saveAdminUpdate(
			t,
			bookingId,
			{},
			{ confirmBooking: true, googleCalendarId: "cal-1", googleEventId: "evt-1" }
		);

		const booking = await readBooking(t, bookingId);

		expect(result).toEqual([null, null]);
		expect(booking).toMatchObject({
			status: "confirmed",
			googleCalendarId: "cal-1",
			googleEventId: "evt-1",
			bookingConfirmedAt: now
		});
		expect(booking?.bookingFailureCode).toBeUndefined();
	});
});

interface AdminUpdateOverrides {
	name?: string;
	phone?: string;
	accountName?: string;
	email?: string;
	date?: string;
	time?: string;
	duration?: string;
	service?: string;
	addons?: BookingAddon[];
	essentialEditQuantity?: string;
	notes?: string;
}

interface SaveOptions {
	confirmBooking?: boolean;
	googleCalendarId?: string;
	googleEventId?: string;
	reservation?: { reservedAt: number; sessionStartAt: number; duration: string };
}

async function saveAdminUpdate(
	t: TestClient,
	bookingId: Id<"bookings">,
	overrides: AdminUpdateOverrides,
	options: SaveOptions = {}
) {
	return await t.mutation(internal.sessions.scheduling.saveAdminSessionUpdate, {
		bookingId,
		name: overrides.name ?? "Test customer",
		phone: overrides.phone ?? "0400000000",
		accountName: overrides.accountName ?? "Test account",
		email: overrides.email ?? "customer@example.com",
		date: overrides.date ?? "2030-01-10",
		time: overrides.time ?? "10:00",
		duration: overrides.duration ?? "1h",
		service: overrides.service ?? "Table Setup",
		addons: overrides.addons ?? [],
		essentialEditQuantity: overrides.essentialEditQuantity,
		notes: overrides.notes,
		confirmBooking: options.confirmBooking,
		googleCalendarId: options.googleCalendarId,
		googleEventId: options.googleEventId,
		reservation: options.reservation
	});
}

async function readBooking(t: TestClient, bookingId: Id<"bookings">) {
	const [, booking] = await t.query(internal.sessions.admin.getSessionById, { bookingId });

	return booking;
}
