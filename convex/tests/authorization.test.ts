/**
 * These tests check admin and editor authorization boundaries.
 *
 * 1. Reading admin data
 *    Signed-out users, customers, and editors must not read sensitive booking or package lists.
 *    Admins must be able to read both lists.
 *
 * 2. Representative admin mutation denial
 *    A representative admin-only mutation rejects signed-out users, customers, and active editors
 *    without side effects. Every admin mutation uses the same requirePermission guard.
 *
 * 3. Editor profile access resolution
 *    Reports signed-out, admin, active editor, and unauthorized editor access.
 *
 * 4. Restricted editor sessions query
 *    Rejects signed-out callers and inactive editor profiles.
 */
import type { UserIdentity } from "convex/server";
import {
	adminIdentity,
	seedBooking,
	seedEditorProfile,
	seedPackage
} from "#convex/tests/insertDocumentDefaults";
import { describe, expect, test } from "vitest";
import { api } from "#convex/_generated/api";
import type { Id } from "#convex/_generated/dataModel";
import { createConvexTest } from "#convex/test.setup";
import { PERMISSIONS, ROLE_PERMISSIONS } from "#/lib/permissions";

const paginationOpts = { cursor: null, numItems: 10 };

const identities = [
	{ label: "anonymous users", identity: null, reason: "NOT_AUTHENTICATED" },
	{
		label: "non-admin users",
		identity: { publicMetadata: { role: "customer" } },
		reason: "NOT_AUTHORIZED"
	}
] as const;

describe("admin list authorization", () => {
	test.each(identities)("rejects $label from listSessions", async ({ identity, reason }) => {
		const t = createConvexTest();
		const client = identity === null ? t : t.withIdentity(identity);

		await expect(
			client.query(api.sessions.admin.listSessions, { paginationOpts })
		).rejects.toMatchObject({ data: { reason } });
	});

	test("rejects active editors from sensitive booking and package lists", async () => {
		const t = createConvexTest();
		await seedEditorProfile(t, { tokenIdentifier: editorMetadataIdentity.tokenIdentifier });
		const editor = t.withIdentity(editorMetadataIdentity);

		await expect(
			editor.query(api.sessions.admin.listSessions, { paginationOpts })
		).rejects.toMatchObject({ data: { reason: "NOT_AUTHORIZED" } });
		await expect(
			editor.query(api.packages.admin.listPackages, { paginationOpts })
		).rejects.toMatchObject({ data: { reason: "NOT_AUTHORIZED" } });
	});

	test.each(identities)("rejects $label from listPackages", async ({ identity, reason }) => {
		const t = createConvexTest();
		const client = identity === null ? t : t.withIdentity(identity);

		await expect(
			client.query(api.packages.admin.listPackages, { paginationOpts })
		).rejects.toMatchObject({ data: { reason } });
	});

	test("allows an admin to read bookings and packages", async () => {
		const t = createConvexTest();
		const admin = t.withIdentity(adminIdentity);
		const bookingId = await seedBooking(t);

		const packageId = await seedPackage(t, { name: "Package customer" });

		const [bookings, packages] = await Promise.all([
			admin.query(api.sessions.admin.listSessions, { paginationOpts }),
			admin.query(api.packages.admin.listPackages, { paginationOpts })
		]);

		expect(bookings.page).toEqual([
			expect.objectContaining({ _id: bookingId, name: "Test customer" })
		]);
		expect(packages.page).toEqual([
			expect.objectContaining({ _id: packageId, name: "Package customer", totalDueAmount: 720 })
		]);
	});
});

type TestClient = ReturnType<typeof createConvexTest>;

describe.each(identities)("admin mutation authorization rejects $label", ({ identity, reason }) => {
	test("from a representative admin-only mutation without side effects", async () => {
		const t = createConvexTest();
		const bookingId = await seedBooking(t);
		const before = await readBooking(t, bookingId);
		const client = identity === null ? t : t.withIdentity(identity);

		const result = await client.mutation(api.sessions.admin.archiveSession, {
			bookingId,
			archived: true
		});

		expect(result).toEqual([{ reason }, null]);
		expect(await readBooking(t, bookingId)).toEqual(before);
	});
});

describe("admin mutation authorization rejects editors", () => {
	test.each([
		{ label: "inactive editors", isActive: false },
		{ label: "active editors", isActive: true }
	])(
		"rejects $label from a representative admin-only mutation without side effects",
		async ({ isActive }) => {
			const t = createConvexTest();
			await seedEditorProfile(t, {
				tokenIdentifier: editorMetadataIdentity.tokenIdentifier,
				isActive
			});
			const bookingId = await seedBooking(t);
			const before = await readBooking(t, bookingId);

			const result = await t
				.withIdentity(editorMetadataIdentity)
				.mutation(api.sessions.admin.archiveSession, { bookingId, archived: true });

			expect(result).toEqual([{ reason: "NOT_AUTHORIZED" }, null]);
			expect(await readBooking(t, bookingId)).toEqual(before);
		}
	);
});

async function readBooking(t: TestClient, bookingId: Id<"bookings">) {
	return await t.run((ctx) => ctx.db.get("bookings", bookingId));
}

const editorMetadataIdentity: UserIdentity = {
	tokenIdentifier: "https://clerk.example|editor",
	subject: "editor",
	issuer: "https://clerk.example",
	publicMetadata: { role: "editor" }
};

describe("editor profile access resolution", () => {
	test("reports signed-out access without a role or permissions", async () => {
		const result = await createConvexTest().query(api.shared.auth.getCurrentUserAccess, {});

		expect(result).toEqual([{ reason: "NOT_AUTHENTICATED" }, null]);
	});

	test("reports an admin's real role and complete permissions without a profile", async () => {
		const result = await createConvexTest()
			.withIdentity(adminIdentity)
			.query(api.shared.auth.getCurrentUserAccess, {});

		expect(result).toEqual([
			null,
			{ role: "admin", permissions: PERMISSIONS, editorProfile: null }
		]);
	});

	test("reports an active editor's real role and restricted permissions", async () => {
		const t = createConvexTest();
		await seedEditorProfile(t, { tokenIdentifier: editorMetadataIdentity.tokenIdentifier });

		const result = await t
			.withIdentity(editorMetadataIdentity)
			.query(api.shared.auth.getCurrentUserAccess, {});

		expect(result).toEqual([null, { role: "editor", permissions: ROLE_PERMISSIONS.editor }]);
	});

	test("denies an authenticated identity without an active editor profile", async () => {
		const t = createConvexTest();
		await seedEditorProfile(t, {
			tokenIdentifier: editorMetadataIdentity.tokenIdentifier,
			isActive: false
		});

		const inactiveResult = await t
			.withIdentity(editorMetadataIdentity)
			.query(api.shared.auth.getCurrentUserAccess, {});

		expect(inactiveResult).toEqual([{ reason: "NOT_AUTHORIZED" }, null]);

		const missingProfileResult = await createConvexTest()
			.withIdentity(editorMetadataIdentity)
			.query(api.shared.auth.getCurrentUserAccess, {});

		expect(missingProfileResult).toEqual([{ reason: "NOT_AUTHORIZED" }, null]);
	});
});

describe("restricted editor sessions authorization", () => {
	test("rejects signed-out callers", async () => {
		await expect(
			createConvexTest().query(api.sessions.admin.listEditorSessions, { paginationOpts })
		).rejects.toMatchObject({ data: { reason: "NOT_AUTHENTICATED" } });
	});

	test("rejects callers without an active editor profile", async () => {
		const t = createConvexTest();
		await seedEditorProfile(t, {
			tokenIdentifier: editorMetadataIdentity.tokenIdentifier,
			isActive: false
		});

		await expect(
			t
				.withIdentity(editorMetadataIdentity)
				.query(api.sessions.admin.listEditorSessions, { paginationOpts })
		).rejects.toMatchObject({ data: { reason: "NOT_AUTHORIZED" } });
	});
});
