/**
 * Admin list views and search integration.
 *
 * 1. Inbox vs all views
 *    Inbox omits archived bookings and packages while all-views include them.
 *
 * 2. Prefix searches
 *    Finds sessions by phone, date, email, and receipt prefix, and finds packages by email prefix.
 *
 * 3. Unprefixed search and pagination
 *    Keeps requested sort order, continues search and list cursors across pages, and sets refineSearch.
 */
import { describe, expect, test } from "vitest";
import { api } from "#convex/_generated/api";
import { adminIdentity, seedBooking, seedPackage } from "#convex/tests/insertDocumentDefaults";
import { createConvexTest } from "#convex/test.setup";

const adminSearchPaginationOpts = { cursor: null, numItems: 40 };

const listViewPaginationOpts = { cursor: null, numItems: 50 };

describe("admin list views", () => {
	test("sessions inbox omits archived bookings while all view includes them", async () => {
		const t = createConvexTest();

		const visibleId = await seedBooking(t, {
			name: "Inbox Visible",
			email: "inbox-visible@example.com"
		});

		const archivedId = await seedBooking(t, {
			name: "Inbox Hidden",
			email: "inbox-hidden@example.com",
			archived: true
		});

		const admin = t.withIdentity(adminIdentity);

		const inbox = await admin.query(api.sessions.admin.listSessions, {
			paginationOpts: listViewPaginationOpts,
			view: "inbox"
		});

		const all = await admin.query(api.sessions.admin.listSessions, {
			paginationOpts: listViewPaginationOpts,
			view: "all"
		});

		const inboxIds = inbox.page.map((session) => session._id);
		expect(inboxIds).toContain(visibleId);
		expect(inboxIds).not.toContain(archivedId);
		expect(all.page.map((session) => session._id)).toContain(archivedId);
	});

	test("packages inbox omits archived packages while all view includes them", async () => {
		const t = createConvexTest();
		const visibleId = await seedPackage(t, { email: "inbox-visible@example.com" });
		const archivedId = await seedPackage(t, { email: "inbox-hidden@example.com", archived: true });
		const admin = t.withIdentity(adminIdentity);

		const inbox = await admin.query(api.packages.admin.listPackages, {
			paginationOpts: listViewPaginationOpts,
			view: "inbox"
		});

		const all = await admin.query(api.packages.admin.listPackages, {
			paginationOpts: listViewPaginationOpts,
			view: "all"
		});

		const inboxIds = inbox.page.map((packageRecord) => packageRecord._id);
		expect(inboxIds).toContain(visibleId);
		expect(inboxIds).not.toContain(archivedId);
		expect(all.page.map((packageRecord) => packageRecord._id)).toContain(archivedId);
	});
});

describe("admin list search", () => {
	test("keeps ordinary session pages in the requested descending order", async () => {
		const t = createConvexTest();
		await seedBooking(t, {
			name: "Earlier",
			email: "earlier@example.com",
			sessionStartAt: 4_071_268_800_000
		});
		await seedBooking(t, {
			name: "Latest",
			email: "latest@example.com",
			sessionStartAt: 4_071_441_600_000
		});
		await seedBooking(t, {
			name: "Middle",
			email: "middle@example.com",
			sessionStartAt: 4_071_355_200_000
		});
		const admin = t.withIdentity(adminIdentity);

		const first = await admin.query(api.sessions.admin.listSessions, {
			paginationOpts: { cursor: null, numItems: 2 },
			view: "inbox",
			sortBy: "session",
			sortDirection: "desc"
		});

		expect(first.page.map((row) => row.name)).toEqual(["Latest", "Middle"]);
		expect(first.isDone).toBe(false);

		const last = await admin.query(api.sessions.admin.listSessions, {
			paginationOpts: { cursor: first.continueCursor, numItems: 2 },
			view: "inbox",
			sortBy: "session",
			sortDirection: "desc"
		});

		expect(last.page.map((row) => row.name)).toEqual(["Earlier"]);
		expect(last.isDone).toBe(true);
	});

	test("continues search pages without losing matches and starts a different search at its first page", async () => {
		const t = createConvexTest();
		await seedBooking(t, {
			name: "Cursor first",
			email: "first@example.com",
			notes: "cursorbatch"
		});
		await seedBooking(t, {
			name: "Cursor second",
			email: "second@example.com",
			notes: "cursorbatch"
		});
		await seedBooking(t, {
			name: "Cursor third",
			email: "third@example.com",
			notes: "cursorbatch"
		});
		await seedBooking(t, {
			name: "Different search",
			email: "different@example.com",
			notes: "differentbatch"
		});
		const admin = t.withIdentity(adminIdentity);

		const first = await admin.query(api.sessions.admin.listSessions, {
			paginationOpts: { cursor: null, numItems: 2 },
			view: "inbox",
			searchQuery: "cursorbatch"
		});

		expect(first.page).toHaveLength(2);
		expect(first.isDone).toBe(false);
		expect("refineSearch" in first && first.refineSearch).toBe(true);

		const last = await admin.query(api.sessions.admin.listSessions, {
			paginationOpts: { cursor: first.continueCursor, numItems: 2 },
			view: "inbox",
			searchQuery: "cursorbatch"
		});

		expect(last.page).toHaveLength(1);
		expect(last.isDone).toBe(true);
		expect("refineSearch" in last && last.refineSearch).toBe(false);
		expect([...first.page, ...last.page].map((row) => row.name).toSorted()).toEqual([
			"Cursor first",
			"Cursor second",
			"Cursor third"
		]);

		const changed = await admin.query(api.sessions.admin.listSessions, {
			paginationOpts: { cursor: null, numItems: 2 },
			view: "inbox",
			searchQuery: "differentbatch"
		});

		expect(changed.page.map((row) => row.name)).toEqual(["Different search"]);
		expect(changed.isDone).toBe(true);
		expect("refineSearch" in changed && changed.refineSearch).toBe(false);
	});

	test("phone prefix on sessions", async () => {
		const t = createConvexTest();

		const targetId = await seedBooking(t, {
			name: "Phone target",
			email: "phone-target@example.com",
			phone: "+61 412 345 678"
		});

		await seedBooking(t, { name: "Other", email: "other-phone@example.com", phone: "0400000001" });

		const result = await t
			.withIdentity(adminIdentity)
			.query(api.sessions.admin.listSessions, {
				paginationOpts: adminSearchPaginationOpts,
				view: "inbox",
				searchQuery: "phone:+61 412 345 678"
			});

		expect(result.page.map((session) => session._id)).toEqual([targetId]);
	});

	test("date prefix on sessions", async () => {
		const t = createConvexTest();

		const targetId = await seedBooking(t, {
			name: "Date target",
			email: "date-target@example.com",
			date: "2099-06-15",
			sessionStartAt: 4_085_132_400_000
		});

		await seedBooking(t, { name: "Other day", email: "other-date@example.com" });

		const result = await t
			.withIdentity(adminIdentity)
			.query(api.sessions.admin.listSessions, {
				paginationOpts: adminSearchPaginationOpts,
				view: "inbox",
				searchQuery: "date:15/6/2099"
			});

		expect(result.page.map((session) => session._id)).toEqual([targetId]);
	});

	test("email prefix on sessions", async () => {
		const t = createConvexTest();
		const targetEmail = "search-target@example.com";
		const targetId = await seedBooking(t, { name: "Target", email: targetEmail });
		await seedBooking(t, { name: "Other", email: "other@example.com" });

		const result = await t
			.withIdentity(adminIdentity)
			.query(api.sessions.admin.listSessions, {
				paginationOpts: adminSearchPaginationOpts,
				view: "inbox",
				searchQuery: `email:${targetEmail}`
			});

		expect(result.page.map((session) => session._id)).toEqual([targetId]);
	});

	test("receipt prefix on sessions", async () => {
		const t = createConvexTest();
		const receiptNumber = "VV-RECEIPT-SEARCH-001";

		const targetId = await seedBooking(t, {
			name: "Receipt target",
			email: "receipt-target@example.com",
			receiptNumber
		});

		await seedBooking(t, { name: "Other", email: "other-receipt@example.com" });

		const result = await t
			.withIdentity(adminIdentity)
			.query(api.sessions.admin.listSessions, {
				paginationOpts: adminSearchPaginationOpts,
				view: "inbox",
				searchQuery: `receipt:${receiptNumber}`
			});

		expect(result.page.map((session) => session._id)).toEqual([targetId]);
	});

	test("sets refineSearch false when unprefixed search fills a page exactly", async () => {
		const t = createConvexTest();

		await Promise.all(
			Array.from({ length: 2 }, (_, index) =>
				seedBooking(t, {
					name: `Exact batch ${index}`,
					email: `batch-${index}@example.com`,
					notes: "exactbatch"
				})
			)
		);

		const result = await t
			.withIdentity(adminIdentity)
			.query(api.sessions.admin.listSessions, {
				paginationOpts: { cursor: null, numItems: 2 },
				view: "inbox",
				searchQuery: "exactbatch"
			});

		expect(result.page).toHaveLength(2);
		expect("refineSearch" in result && result.refineSearch).toBe(false);
		expect(result.isDone).toBe(true);
	});

	test("email prefix on packages", async () => {
		const t = createConvexTest();
		const targetEmail = "package-search@example.com";
		const targetId = await seedPackage(t, { email: targetEmail });
		await seedPackage(t, { email: "other-package@example.com" });

		const result = await t
			.withIdentity(adminIdentity)
			.query(api.packages.admin.listPackages, {
				paginationOpts: listViewPaginationOpts,
				view: "inbox",
				searchQuery: `email:${targetEmail}`
			});

		expect(result.page.map((packageRecord) => packageRecord._id)).toEqual([targetId]);
	});
});
