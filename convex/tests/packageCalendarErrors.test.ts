/**
 * Package Calendar actions preserve add-on quantity details and recover missing events.
 *
 * 1. Calendar creation and update
 *    Successful writes carry every add-on quantity in the event description.
 *
 * 2. Missing and cancelled Calendar events
 *    Updates recreate events deleted before lookup or patch, and replace cancelled events.
 */
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { z } from "zod";
import { internal } from "#convex/_generated/api";
import type { BookingAddon } from "#/domain/booking/catalog";
import { createConvexTest } from "#convex/test.setup";
import { mswServer } from "#convex/tests/mswServer";

const calendarEventBodySchema = z.object({ description: z.string().optional() });

const calendarBaseUrl = "https://www.googleapis.com/calendar/v3/calendars/:calendarId/events";

const calendarEventRequestBodies: z.infer<typeof calendarEventBodySchema>[] = [];

const details = {
	date: "2030-01-10",
	time: "10:00",
	duration: "1h" as const,
	email: "customer@example.com",
	name: "Customer",
	service: "Table Setup" as const,
	addons: [],
	eventBufferMinutes: 15
};

const quantityDetails = {
	...details,
	addons: [
		"Essential Edit",
		"Complete Edit",
		"Clip Volume Pack",
		"Handcrafted Clips"
	] satisfies BookingAddon[],
	essentialEditQuantity: "2",
	completeEditQuantity: "3",
	clipsPackageQuantity: "4",
	handcraftedClipsQuantity: "5"
};

const expectedAddonsLine =
	"Add-ons: 2 x Rough Cut, 3 x Complete Edit, 4 x Clip Volume Pack, 5 x Handcrafted Clips";

const session = {
	date: "2030-01-10",
	time: "10:00",
	duration: "1h",
	email: "customer@example.com",
	name: "Customer",
	googleCalendarId: "calendar",
	googleEventId: "event"
};

beforeEach(() => {
	vi.stubEnv("GOOGLE_CALENDAR_ID", "package-calendar-test");
	vi.stubEnv("GOOGLE_CALENDAR_TIMEZONE", "Australia/Sydney");
	calendarEventRequestBodies.length = 0;

	mswServer.use(
		http.get(calendarBaseUrl, () => HttpResponse.json({ items: [] })),
		http.get(`${calendarBaseUrl}/:eventId`, () => HttpResponse.json({ status: "confirmed" })),
		http.post(calendarBaseUrl, async ({ request }) => {
			calendarEventRequestBodies.push(calendarEventBodySchema.parse(await request.json()));

			return HttpResponse.json({ id: "new_event" });
		}),
		http.patch(`${calendarBaseUrl}/:eventId`, async ({ request }) => {
			calendarEventRequestBodies.push(calendarEventBodySchema.parse(await request.json()));

			return HttpResponse.json({});
		})
	);
});

afterEach(() => {
	vi.unstubAllEnvs();
});

describe("package Calendar behavior", () => {
	test("includes every add-on quantity in a created Calendar event", async () => {
		const t = createConvexTest();

		const result = await t.action(
			internal.packages.schedulingCalendar.createPackageSessionCalendarEvent,
			{ session: null, details: quantityDetails }
		);

		expect(result).toEqual([
			null,
			{ googleCalendarId: "package-calendar-test", googleEventId: "new_event" }
		]);
		expect(calendarEventRequestBodies).toHaveLength(1);
		expect(calendarEventRequestBodies[0]?.description).toContain(expectedAddonsLine);
	});

	test("includes every add-on quantity in an updated Calendar event", async () => {
		const t = createConvexTest();

		const result = await t.action(
			internal.packages.schedulingCalendar.updatePackageSessionCalendarEvent,
			{ session, details: quantityDetails }
		);

		expect(result).toEqual([null, { googleCalendarId: "calendar", googleEventId: "event" }]);
		expect(calendarEventRequestBodies).toHaveLength(1);
		expect(calendarEventRequestBodies[0]?.description).toContain(expectedAddonsLine);
	});

	test("recreates an event missing during lookup", async () => {
		const t = createConvexTest();

		mswServer.use(
			http.get(`${calendarBaseUrl}/:eventId`, () =>
				HttpResponse.json({ error: "Not Found" }, { status: 404 })
			)
		);

		expect(
			await t.action(internal.packages.schedulingCalendar.updatePackageSessionCalendarEvent, {
				session,
				details
			})
		).toEqual([null, { googleCalendarId: "package-calendar-test", googleEventId: "new_event" }]);
	});

	test("recreates an event missing during patch", async () => {
		const t = createConvexTest();

		mswServer.use(
			http.patch(`${calendarBaseUrl}/:eventId`, () =>
				HttpResponse.json({ error: "Not Found" }, { status: 404 })
			)
		);

		expect(
			await t.action(internal.packages.schedulingCalendar.updatePackageSessionCalendarEvent, {
				session,
				details
			})
		).toEqual([null, { googleCalendarId: "package-calendar-test", googleEventId: "new_event" }]);
	});

	test("replaces a cancelled Calendar event", async () => {
		const t = createConvexTest();

		mswServer.use(
			http.get(`${calendarBaseUrl}/:eventId`, () => HttpResponse.json({ status: "cancelled" }))
		);

		expect(
			await t.action(internal.packages.schedulingCalendar.updatePackageSessionCalendarEvent, {
				session,
				details
			})
		).toEqual([null, { googleCalendarId: "package-calendar-test", googleEventId: "new_event" }]);
	});
});
