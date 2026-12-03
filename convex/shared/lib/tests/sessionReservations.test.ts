/**
 * Session reservation matching and overlap checks.
 *
 * 1. sessionHasReservation
 *    Uses session field fallbacks and rejects duration mismatches.
 *
 * 2. doSessionWindowsOverlap
 *    Detects direct overlaps and non-overlapping buffered gaps.
 */
import { describe, expect, test } from "vitest";
import { doSessionWindowsOverlap } from "#convex/sessions/lib/calendarTime";
import {
	sessionHasReservation,
	type SessionReservation,
	type SessionReservationBooking
} from "#convex/sessions/lib/reservations";

const now = Date.parse("2030-01-01T00:00:00.000Z");

const sessionStartAt = Date.parse("2030-01-10T23:00:00.000Z");

const MILLISECONDS_PER_HOUR = 60 * 60 * 1000;

const eventBufferMinutes = 15;

const reservation: SessionReservation = { reservedAt: now, sessionStartAt, duration: "1h" };

function bookingWithReservation(
	overrides: Partial<SessionReservationBooking> = {}
): SessionReservationBooking {
	return {
		sessionStartAt,
		duration: "1h",
		reservationCreatedAt: reservation.reservedAt,
		reservationSessionStartAt: reservation.sessionStartAt,
		reservationDuration: reservation.duration,
		...overrides
	};
}

describe("sessionHasReservation", () => {
	test("returns true when reservation fields fall back to the session time and duration", () => {
		const session = bookingWithReservation({
			reservationSessionStartAt: undefined,
			reservationDuration: undefined
		});

		expect(sessionHasReservation(session, reservation, now)).toBe(true);
	});

	test("returns false when the reserved duration changed", () => {
		expect(
			sessionHasReservation(bookingWithReservation(), { ...reservation, duration: "2h" }, now)
		).toBe(false);
	});
});

describe("doSessionWindowsOverlap", () => {
	test("returns false when buffered session windows are far apart", () => {
		const overlaps = doSessionWindowsOverlap({
			firstDuration: "1h",
			firstStartAt: sessionStartAt,
			secondDuration: "1h",
			secondStartAt: sessionStartAt + 2 * MILLISECONDS_PER_HOUR,
			eventBufferMinutes
		});

		expect(overlaps).toBe(false);
	});

	test("returns true when session windows overlap directly", () => {
		const overlaps = doSessionWindowsOverlap({
			firstDuration: "1h",
			firstStartAt: sessionStartAt,
			secondDuration: "1h",
			secondStartAt: sessionStartAt + MILLISECONDS_PER_HOUR / 2,
			eventBufferMinutes
		});

		expect(overlaps).toBe(true);
	});
});
