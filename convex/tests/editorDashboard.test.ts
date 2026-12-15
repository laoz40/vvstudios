/**
 * Editor dashboard tests:
 *
 * 1. Editor session PII redaction
 *    The restricted editor sessions query returns useful row fields without phone, email,
 *    payment, or calendar identifiers. Imported notes retain their order and text.
 *
 * 2. Archived session assignment
 *    Admins can assign archived confirmed sessions and the editor sees the saved notes.
 *
 * 3. Archived session visibility
 *    Editors continue to see assigned sessions after an admin archives them.
 */
import type { UserIdentity } from "convex/server";
import {
	adminIdentity,
	seedBooking as seedDefaultBooking,
	seedEditorProfile
} from "#convex/tests/insertDocumentDefaults";
import { describe, expect, test } from "vitest";
import { api, internal } from "#convex/_generated/api";
import type { Id } from "#convex/_generated/dataModel";
import { createConvexTest } from "#convex/test.setup";

type TestClient = ReturnType<typeof createConvexTest>;

const paginationOpts = { cursor: null, numItems: 20 };

const editorIdentity: UserIdentity = {
	tokenIdentifier: "https://clerk.example|editor-one",
	subject: "editor-one",
	issuer: "https://clerk.example",
	publicMetadata: { role: "editor" }
};

async function seedBooking(t: TestClient, name: string): Promise<Id<"bookings">> {
	return await seedDefaultBooking(t, {
		name,
		phone: "0400 000 000",
		accountName: `${name} Pty Ltd`,
		abn: "12 345 678 901",
		email: `${name.toLowerCase().replaceAll(" ", ".")}@example.com`,
		instagramHandle: `@${name.toLowerCase().replaceAll(" ", "")}`,
		date: "2030-02-03",
		time: "10:30",
		sessionStartAt: Date.parse("2030-02-02T23:30:00.000Z"),
		duration: "1 hour",
		service: "Remote Podcast",
		addons: [
			"Essential Edit",
			"Clip Volume Pack",
			"Teleprompter",
			"4K UHD Recording",
			"Remote Podcast"
		],
		essentialEditQuantity: "2",
		completeEditQuantity: "3",
		clipsPackageQuantity: "3",
		handcraftedClipsQuantity: "4",
		notes: `${name} production notes`,
		pendingPaymentCreatedAt: Date.parse("2030-01-01T00:00:00.000Z"),
		paidRemainingBalance: false,
		remainingBalanceAmount: 150,
		editStatus: "editing",
		stripeSessionId: `stripe-${name}`,
		stripePaymentIntentId: `payment-${name}`,
		googleEventId: `event-${name}`,
		googleCalendarId: `calendar-${name}`
	});
}

async function assignBooking(t: TestClient, bookingId: Id<"bookings">) {
	return await t
		.withIdentity(adminIdentity)
		.mutation(api.sessions.admin.assignSessionEditor, {
			bookingId,
			editorTokenIdentifier: editorIdentity.tokenIdentifier,
			adminNotes: "Use the wide camera angle"
		});
}

describe("restricted editor session query", () => {
	test("returns useful row fields without restricted booking data", async () => {
		const t = createConvexTest();
		await seedEditorProfile(t, {
			tokenIdentifier: editorIdentity.tokenIdentifier,
			displayName: editorIdentity.subject,
			email: `${editorIdentity.subject}@example.com`
		});
		const bookingId = await seedBooking(t, "Safe Projection Customer");
		await t.run((ctx) =>
			ctx.db.patch("bookings", bookingId, {
				adminNotes: "Legacy instructions\nKeep both lines.",
				editorNotes: "Editor-only context",
				deliverablesClientNotes: "Client delivery context",
				deliverablesDriveLink: "https://drive.google.com/drive/folders/test"
			})
		);

		const editor = t.withIdentity(editorIdentity);
		const [denied] = await editor.query(api.sessions.messages.list, { bookingId });

		expect(denied?.reason).toBe("SESSION_NOT_ASSIGNED_TO_EDITOR");
		await t.mutation(internal.sessions.migrations.backfillSessionMessages, {
			cursor: null,
			batchSize: 50
		});
		await t.mutation(internal.sessions.migrations.backfillSessionMessages, {
			cursor: null,
			batchSize: 50
		});

		await assignBooking(t, bookingId);
		const [, history] = await editor.query(api.sessions.messages.list, { bookingId });

		expect(history?.slice(0, 3)).toEqual([
			{
				sequence: 1,
				role: "client",
				sender: "Client notes",
				text: "Safe Projection Customer production notes",
				isOwn: false,
				isUnread: false
			},
			{
				sequence: 2,
				role: "admin",
				sender: "Admin",
				text: "Legacy instructions\nKeep both lines.",
				isOwn: false,
				isUnread: false
			},
			{
				sequence: 3,
				role: "editor",
				sender: "Editor",
				text: "Editor-only context",
				isOwn: false,
				isUnread: false
			}
		]);

		const result = await t
			.withIdentity(editorIdentity)
			.query(api.sessions.admin.listEditorSessions, { paginationOpts });

		expect(result).toMatchObject({
			page: [
				{
					_id: bookingId,
					name: "Safe Projection Customer",
					accountName: "Safe Projection Customer Pty Ltd",
					conversation: { count: 4, latest: { role: "admin", text: "Use the wide camera angle" } },
					editorDueDate: "2030-02-09",
					deliverablesClientNotes: "Client delivery context",
					deliverablesDriveLink: "https://drive.google.com/drive/folders/test",
					date: "2030-02-03",
					time: "10:30",
					duration: "1 hour",
					service: "Remote Podcast",
					addons: [
						"Essential Edit",
						"Clip Volume Pack",
						"Teleprompter",
						"4K UHD Recording",
						"Remote Podcast"
					],
					essentialEditQuantity: "2",
					completeEditQuantity: "3",
					clipsPackageQuantity: "3",
					handcraftedClipsQuantity: "4",
					driveFolders: null,
					editStatus: "to_edit"
				}
			]
		});
		expect(result.page).toHaveLength(1);
		const session = result.page.at(0);

		if (session === undefined) throw new Error("Expected one editor session");
		expect(Object.keys(session).toSorted()).toEqual(
			[
				"_id",
				"accountName",
				"addons",
				"conversation",
				"clipsPackageQuantity",
				"completeEditQuantity",
				"date",
				"deliverablesClientNotes",
				"deliverablesDriveLink",
				"driveFolders",
				"duration",
				"edits",
				"editStatus",
				"editorDueDate",
				"essentialEditQuantity",
				"handcraftedClipsQuantity",
				"name",
				"service",
				"time"
			].toSorted()
		);

		const serializedResult = JSON.stringify(result);

		for (const restrictedValue of [
			"0400 000 000",
			"12 345 678 901",
			"safe.projection.customer@example.com",
			"@safeprojectioncustomer",
			"stripe-Safe Projection Customer",
			"payment-Safe Projection Customer",
			"event-Safe Projection Customer",
			"calendar-Safe Projection Customer",
			"remainingBalanceAmount",
			"paidRemainingBalance",
			"packageId"
		]) {
			expect(serializedResult).not.toContain(restrictedValue);
		}
	});

	test("still lists assigned sessions after admin archives them", async () => {
		const t = createConvexTest();
		await seedEditorProfile(t, {
			tokenIdentifier: editorIdentity.tokenIdentifier,
			displayName: editorIdentity.subject,
			email: `${editorIdentity.subject}@example.com`
		});
		const bookingId = await seedBooking(t, "Archived Assignment Customer");
		await assignBooking(t, bookingId);
		await t.run((ctx) => ctx.db.patch("bookings", bookingId, { archived: true }));

		const result = await t
			.withIdentity(editorIdentity)
			.query(api.sessions.admin.listEditorSessions, { paginationOpts });

		expect(result.page.map((session) => session._id)).toContain(bookingId);
	});

	test("allows assigning an editor to an admin-archived confirmed session", async () => {
		const t = createConvexTest();
		await seedEditorProfile(t, {
			tokenIdentifier: editorIdentity.tokenIdentifier,
			displayName: editorIdentity.subject,
			email: `${editorIdentity.subject}@example.com`
		});
		const bookingId = await seedBooking(t, "Archived Assign Target");
		await t.run((ctx) => ctx.db.patch("bookings", bookingId, { archived: true }));

		const [error] = await t
			.withIdentity(adminIdentity)
			.mutation(api.sessions.admin.assignSessionEditor, {
				bookingId,
				editorTokenIdentifier: editorIdentity.tokenIdentifier,
				adminNotes: "Finish deliverables after filing"
			});

		expect(error).toBeNull();

		const result = await t
			.withIdentity(editorIdentity)
			.query(api.sessions.admin.listEditorSessions, { paginationOpts });

		expect(
			result.page.find((session) => session._id === bookingId)?.conversation.latest?.text
		).toBe("Finish deliverables after filing");
	});
});
