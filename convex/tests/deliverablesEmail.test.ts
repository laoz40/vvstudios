/**
 * Editor delivery through the existing client email action and session mutation.
 *
 * 1. Client delivery
 *    The email contains the saved Drive link and client notes. Marking the session
 *    for review saves the notes without scheduling an admin notification.
 *
 * 2. Email failure
 *    Transport and provider failures return the email error and preserve the
 *    session's uploading status and previously saved client notes.
 *
 * 3. Toggleable editor permission
 *    Delivery is disabled by default. Only admins can enable or revoke it, and
 *    editors cannot email clients or mark delivery complete without permission.
 *    Other editing status updates and requesting admin review remain available.
 */
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, test } from "vitest";
import { z } from "zod";
import { api } from "#convex/_generated/api";
import { createConvexTest } from "#convex/test.setup";
import { bookingDocument } from "#convex/tests/insertDocumentDefaults";
import { mswServer } from "#/tests/mswServer";

const editorIdentity = {
	tokenIdentifier: "https://clerk.example|delivery-editor",
	publicMetadata: { role: "editor" }
};

beforeEach(() => {
	mswServer.use(
		http.get("https://www.googleapis.com/drive/v3/files", () =>
			HttpResponse.json({ files: [{ id: "finished-edit", mimeType: "video/mp4" }] })
		),
		http.get("https://www.googleapis.com/drive/v3/files/:fileId/permissions", () =>
			HttpResponse.json({ permissions: [{ id: "public-reader", type: "anyone", role: "reader" }] })
		)
	);
});

async function seedDeliverySession(
	t: ReturnType<typeof createConvexTest>,
	canSendDeliverables?: boolean
) {
	return t.run(async (ctx) => {
		await ctx.db.insert("editorProfiles", {
			tokenIdentifier: editorIdentity.tokenIdentifier,
			displayName: "Delivery Editor",
			email: "editor@example.com",
			isActive: true,
			canSendDeliverables,
			lastAssignedAt: null,
			totalEdits: 0
		});

		const bookingId = await ctx.db.insert(
			"bookings",
			bookingDocument({
				name: "Delivery Customer",
				phone: "0400000000",
				accountName: "Delivery Account",
				email: "delivery@example.com",
				date: "2020-01-10",
				time: "10:00",
				sessionStartAt: Date.parse("2020-01-09T23:00:00.000Z"),
				duration: "1 hour",
				service: "Remote Podcast",
				addons: ["Essential Edit"],
				status: "confirmed",
				archived: false,
				pendingPaymentCreatedAt: Date.parse("2020-01-01T00:00:00.000Z"),
				editStatus: "uploading",
				deliverablesClientNotes: "Previous notes",
				assignedEditorTokenIdentifier: editorIdentity.tokenIdentifier
			})
		);

		const driveClientId = await ctx.db.insert("driveClients", {
			normalizedEmail: "delivery@example.com",
			displayName: "Delivery Customer",
			createdAt: Date.now()
		});

		await ctx.db.insert("driveSessions", {
			bookingId,
			driveClientId,
			deliverablesFolder: {
				id: "delivery-folder",
				url: "https://drive.google.com/drive/folders/delivery-folder"
			},
			createdAt: Date.now(),
			updatedAt: Date.now()
		});

		return bookingId;
	});
}

const emailSchema = z.object({ to: z.array(z.string()), html: z.string() });

describe("editor client delivery", () => {
	test("emails the client their Drive link and notes, then marks the session for review", async () => {
		const t = createConvexTest();
		const bookingId = await seedDeliverySession(t, true);
		const editor = t.withIdentity(editorIdentity);
		const sentEmails: z.infer<typeof emailSchema>[] = [];

		mswServer.use(
			http.post("https://api.resend.com/emails", async ({ request }) => {
				sentEmails.push(emailSchema.parse(await request.json()));

				return HttpResponse.json({ id: "sent" });
			})
		);

		const sent = await editor.action(api.editor.deliverablesEmail.sendSessionDeliverablesEmail, {
			bookingId,
			editorNotes: "  Please check the opening title.  "
		});

		expect(sent).toEqual([null, null]);
		expect(sentEmails).toHaveLength(1);
		expect(sentEmails[0]?.to).toEqual(["delivery@example.com"]);
		expect(sentEmails[0]?.html).toContain("https://drive.google.com/drive/folders/delivery-folder");
		expect(sentEmails[0]?.html).toContain("Please check the opening title.");

		const updated = await editor.mutation(api.sessions.admin.updateSessionEditStatus, {
			bookingId,
			editStatus: "review",
			deliverablesClientNotes: "  Please check the opening title.  "
		});

		expect(updated).toEqual([null, null]);

		const session = await t.run((ctx) => ctx.db.get("bookings", bookingId));
		expect(session).toMatchObject({
			editStatus: "review",
			deliverablesClientNotes: "Please check the opening title."
		});
		expect(await t.run((ctx) => ctx.db.system.query("_scheduled_functions").collect())).toEqual([]);
	});

	test.each([
		{ reason: "EMAIL_REQUEST_FAILED", respond: () => HttpResponse.error() },
		{
			reason: "EMAIL_RESPONSE_FAILED",
			respond: () => new HttpResponse("Email rejected", { status: 503 })
		}
	] as const)(
		"preserves the session status and saved notes on $reason",
		async ({ reason, respond }) => {
			const t = createConvexTest();
			const bookingId = await seedDeliverySession(t, true);
			mswServer.use(http.post("https://api.resend.com/emails", respond));

			const result = await t
				.withIdentity(editorIdentity)
				.action(api.editor.deliverablesEmail.sendSessionDeliverablesEmail, {
					bookingId,
					editorNotes: "New notes"
				});

			expect(result).toEqual([{ reason }, null]);

			const session = await t.run((ctx) => ctx.db.get("bookings", bookingId));
			expect(session).toMatchObject({
				editStatus: "uploading",
				deliverablesClientNotes: "Previous notes"
			});
		}
	);

	test("denies client delivery by default while permitting edits and admin review", async () => {
		const t = createConvexTest();
		const bookingId = await seedDeliverySession(t);
		const editor = t.withIdentity(editorIdentity);

		mswServer.use(
			http.post("https://api.resend.com/emails", () => HttpResponse.json({ id: "sent" }))
		);

		const initialAccess = await editor.query(api.shared.auth.getCurrentUserAccess, {});
		expect(initialAccess[1]?.permissions).toEqual(["view:sessions", "update:deliverables"]);
		expect(
			await editor.action(api.editor.deliverablesEmail.sendSessionDeliverablesEmail, { bookingId })
		).toEqual([{ reason: "NOT_AUTHORIZED" }, null]);

		expect(
			await editor.mutation(api.sessions.admin.updateSessionEditStatus, {
				bookingId,
				editStatus: "completed"
			})
		).toEqual([{ reason: "NOT_AUTHORIZED" }, null]);

		expect(await t.run((ctx) => ctx.db.get("bookings", bookingId))).toMatchObject({
			editStatus: "uploading"
		});
		expect(
			await editor.mutation(api.sessions.admin.updateSessionEditStatus, {
				bookingId,
				editStatus: "editing"
			})
		).toEqual([null, null]);
		expect(await t.run((ctx) => ctx.db.get("bookings", bookingId))).toMatchObject({
			editStatus: "editing"
		});

		expect(
			await editor.mutation(api.sessions.admin.updateSessionEditStatus, {
				bookingId,
				editStatus: "review"
			})
		).toEqual([null, null]);
		expect(await t.run((ctx) => ctx.db.get("bookings", bookingId))).toMatchObject({
			editStatus: "review"
		});
	});

	test("only admins can enable delivery, and revocation blocks further delivery", async () => {
		const t = createConvexTest();
		const bookingId = await seedDeliverySession(t);
		const editor = t.withIdentity(editorIdentity);
		const admin = t.withIdentity({ publicMetadata: { role: "admin" } });

		mswServer.use(
			http.post("https://api.resend.com/emails", () => HttpResponse.json({ id: "sent" }))
		);

		const permissionArgs = {
			tokenIdentifier: editorIdentity.tokenIdentifier,
			canSendDeliverables: true
		};

		expect(
			await editor.mutation(
				api.contractors.admin.updateContractorDeliveryPermission,
				permissionArgs
			)
		).toEqual([{ reason: "NOT_AUTHORIZED" }, null]);
		expect(
			await admin.mutation(api.contractors.admin.updateContractorDeliveryPermission, permissionArgs)
		).toEqual([null, null]);

		const enabledAccess = await editor.query(api.shared.auth.getCurrentUserAccess, {});
		expect(enabledAccess[1]?.permissions).toEqual([
			"view:sessions",
			"update:deliverables",
			"send:deliverables-email"
		]);
		expect(
			await editor.action(api.editor.deliverablesEmail.sendSessionDeliverablesEmail, { bookingId })
		).toEqual([null, null]);
		expect(
			await editor.mutation(api.sessions.admin.updateSessionEditStatus, {
				bookingId,
				editStatus: "review"
			})
		).toEqual([null, null]);

		expect(
			await admin.mutation(api.contractors.admin.updateContractorDeliveryPermission, {
				...permissionArgs,
				canSendDeliverables: false
			})
		).toEqual([null, null]);

		const revokedAccess = await editor.query(api.shared.auth.getCurrentUserAccess, {});
		expect(revokedAccess[1]?.permissions).toEqual(["view:sessions", "update:deliverables"]);
		expect(
			await editor.action(api.editor.deliverablesEmail.sendSessionDeliverablesEmail, { bookingId })
		).toEqual([{ reason: "NOT_AUTHORIZED" }, null]);
		expect(
			await editor.mutation(api.sessions.admin.updateSessionEditStatus, {
				bookingId,
				editStatus: "completed"
			})
		).toEqual([{ reason: "NOT_AUTHORIZED" }, null]);
		expect(await t.run((ctx) => ctx.db.get("bookings", bookingId))).toMatchObject({
			editStatus: "review"
		});
	});
});
