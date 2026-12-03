/**
 * Drive background-job recovery and cancellation safety through registered actions.
 *
 * 1. Partial setup recovery
 *    A failed child creation keeps saved folders and scheduled retry completes them.
 *
 * 2. Lost create response
 *    Scheduled setup finds a folder created by Google after its create response is lost.
 *
 * 3. Missing-folder recovery
 *    Scheduled setup leaves missing saved folders for admins to recreate.
 *    Recreating a missing session also replaces its saved child folders.
 *
 * 4. Stale scheduled timing
 *    An old scheduled job cannot set up a rescheduled booking.
 *
 * 5. Independent access and email failures
 *    Client sharing/email failure does not undo folder setup or block editor access.
 *
 * 6. Cancellation safety
 *    Empty trees are removed, while uploaded media or external failure keeps records.
 */
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, test } from "vitest";
import { z } from "zod";
import { api, internal } from "#convex/_generated/api";
import type { Id } from "#convex/_generated/dataModel";
import { bookingDocument } from "#convex/tests/insertDocumentDefaults";
import { mswServer } from "#convex/tests/mswServer";
import { createConvexTest } from "#convex/test.setup";

const driveFilesUrl = "https://www.googleapis.com/drive/v3/files";

const createFolderBodySchema = z.object({
	name: z.string(),
	appProperties: z.object({ vvWorkspaceMarker: z.string() })
});

const updateFolderBodySchema = z.object({ name: z.string() });

const createPermissionBodySchema = z.object({
	emailAddress: z.string().optional(),
	role: z.string(),
	type: z.string()
});

const missingFolderIds = new Set<string>();

let nextFolder = 0;

function nextCreatedFolder(name: string) {
	return folder(`created-${++nextFolder}`, name);
}

const adminIdentity = { publicMetadata: { role: "admin" } };

const editorTokenIdentifier = "https://clerk.example|drive-editor";

const sessionStartAt = Date.parse("2030-01-09T23:00:00.000Z");

type TestClient = ReturnType<typeof createConvexTest>;

function folder(id: string, name = id) {
	return { id, name, webViewLink: `https://drive.example/${id}` };
}

beforeEach(() => {
	missingFolderIds.clear();
	nextFolder = 0;

	mswServer.use(
		http.get(driveFilesUrl, () => HttpResponse.json({ files: [] })),
		http.get(`${driveFilesUrl}/:fileId`, ({ params }) => {
			const fileId = String(params.fileId);

			if (missingFolderIds.has(fileId)) {
				return HttpResponse.json({ error: "Not found" }, { status: 404 });
			}

			return HttpResponse.json(folder(fileId));
		}),
		http.post(driveFilesUrl, async ({ request }) => {
			const requestBody = createFolderBodySchema.parse(await request.json());

			return HttpResponse.json(nextCreatedFolder(requestBody.name));
		}),
		http.patch(`${driveFilesUrl}/:fileId`, async ({ params, request }) => {
			const fileId = String(params.fileId);
			const requestBody = updateFolderBodySchema.parse(await request.json());

			return HttpResponse.json(folder(fileId, requestBody.name));
		}),
		http.delete(`${driveFilesUrl}/:fileId`, () => new HttpResponse(null, { status: 204 })),
		http.get(`${driveFilesUrl}/:fileId/permissions`, () => HttpResponse.json({ permissions: [] })),
		http.post(`${driveFilesUrl}/:fileId/permissions`, async ({ request }) => {
			const requestBody = createPermissionBodySchema.parse(await request.json());

			return HttpResponse.json({
				id: `permission-${requestBody.emailAddress ?? "anyone"}`,
				...requestBody
			});
		}),
		http.post("https://api.resend.com/emails", () => HttpResponse.json({ id: "email_sent" }))
	);
});

async function seedBooking(t: TestClient, withEditor = false) {
	return await t.run(async (ctx) => {
		if (withEditor) {
			await ctx.db.insert("editorProfiles", {
				tokenIdentifier: editorTokenIdentifier,
				displayName: "Drive Editor",
				email: "editor@example.com",
				isActive: true,
				lastAssignedAt: null,
				totalEdits: 0
			});
		}

		return await ctx.db.insert(
			"bookings",
			bookingDocument({
				name: "Drive Customer",
				phone: "0400000000",
				accountName: "Drive account",
				email: "customer@example.com",
				date: "2030-01-10",
				time: "10:00",
				sessionStartAt,
				duration: "1h",
				service: "Table Setup",
				addons: ["Complete Edit"],
				status: "confirmed",
				archived: false,
				pendingPaymentCreatedAt: sessionStartAt - 86400000,
				assignedEditorTokenIdentifier: withEditor ? editorTokenIdentifier : undefined
			})
		);
	});
}

async function seedSavedFolders(t: TestClient, bookingId: Id<"bookings">) {
	const [, client] = await t.mutation(internal.sessions.drive.saveDriveClientFolder, {
		normalizedEmail: "customer@example.com",
		displayName: "Drive Customer - Drive account",
		folder: folder("client")
	});

	if (client === null) throw new Error("Expected a saved Drive client");

	await t.mutation(internal.sessions.drive.saveDriveClientAssetsFolder, {
		driveClientId: client.driveClientId,
		folder: folder("assets")
	});
	await t.mutation(internal.sessions.drive.saveDriveSessionFolder, {
		bookingId,
		driveClientId: client.driveClientId,
		folder: folder("session")
	});
	await t.mutation(internal.sessions.drive.allocateClientSessionNumber, { bookingId });
	await t.mutation(internal.sessions.drive.saveDriveChildFolder, {
		bookingId,
		name: "Raw Media",
		folder: folder("raw")
	});
	await t.mutation(internal.sessions.drive.saveDriveChildFolder, {
		bookingId,
		name: "Deliverables",
		folder: folder("deliverables")
	});
}

async function readStatus(t: TestClient, bookingId: Id<"bookings">) {
	const [error, status] = await t
		.withIdentity(adminIdentity)
		.query(api.sessions.admin.getDriveStatus, { bookingId });

	if (error !== null) throw new Error(error.reason);

	return status;
}

function runScheduledSetup(t: TestClient, bookingId: Id<"bookings">, startAt = sessionStartAt) {
	return t.action(internal.googleCalendar.calendar.runScheduledDriveSetup, {
		bookingId,
		sessionStartAt: startAt,
		duration: "1h"
	});
}

describe("Drive action recovery", () => {
	test("scheduled retry completes partial setup without replacing saved folders", async () => {
		const t = createConvexTest();
		const bookingId = await seedBooking(t);
		let failDeliverables = true;

		mswServer.use(
			http.post(driveFilesUrl, async ({ request }) => {
				const requestBody = createFolderBodySchema.parse(await request.json());

				if (
					failDeliverables &&
					requestBody.appProperties.vvWorkspaceMarker.endsWith(":deliverables")
				) {
					return HttpResponse.json({ error: { message: "Drive unavailable" } }, { status: 400 });
				}

				return HttpResponse.json(nextCreatedFolder(requestBody.name));
			})
		);

		expect(await runScheduledSetup(t, bookingId)).toEqual([null, null]);
		const failed = await readStatus(t, bookingId);
		expect(failed).toMatchObject({
			status: "incomplete",
			driveSetupFailureCode: "GOOGLE_DRIVE_FOLDER_CREATE_FAILED",
			folders: [
				{ name: "Assets", url: "https://drive.example/created-2" },
				{ name: "Session", url: "https://drive.example/created-3" },
				{ name: "Raw Media", url: "https://drive.example/created-4" },
				{ name: "Deliverables" }
			]
		});

		failDeliverables = false;
		expect(await runScheduledSetup(t, bookingId)).toEqual([null, null]);
		const recovered = await readStatus(t, bookingId);
		expect(recovered.driveSetupFailureCode).toBeUndefined();
		expect(recovered).toMatchObject({
			status: "ready",
			folders: [
				{ name: "Assets", url: "https://drive.example/created-2" },
				{ name: "Session", url: "https://drive.example/created-3" },
				{ name: "Raw Media", url: "https://drive.example/created-4" },
				{ name: "Deliverables", url: "https://drive.example/created-5" }
			]
		});
	});

	test("scheduled setup recovers a folder after Google loses its create response", async () => {
		const t = createConvexTest();
		const bookingId = await seedBooking(t);

		const externallyCreatedFolders = new Map<
			string,
			{ id: string; name: string; webViewLink: string }
		>();

		let loseFirstResponse = true;
		let createCount = 0;

		mswServer.use(
			http.post(driveFilesUrl, async ({ request }) => {
				createCount += 1;
				const requestBody = createFolderBodySchema.parse(await request.json());
				const created = nextCreatedFolder(requestBody.name);
				externallyCreatedFolders.set(requestBody.appProperties.vvWorkspaceMarker, created);

				if (loseFirstResponse) {
					loseFirstResponse = false;

					return HttpResponse.json(
						{ error: { message: "Google created the folder but the response was lost" } },
						{ status: 400 }
					);
				}

				return HttpResponse.json(created);
			}),
			http.get(driveFilesUrl, ({ request }) => {
				const q = new URL(request.url).searchParams.get("q") ?? "";
				const marker = /value='([^']+)'/.exec(q)?.[1];

				const createdFolder =
					marker === undefined ? undefined : externallyCreatedFolders.get(marker);

				return HttpResponse.json({
					files:
						createdFolder === undefined
							? []
							: [{ ...createdFolder, mimeType: "application/vnd.google-apps.folder" }]
				});
			})
		);

		expect(await runScheduledSetup(t, bookingId)).toEqual([null, null]);
		expect(await readStatus(t, bookingId)).toMatchObject({
			status: "ready",
			folders: [
				{ name: "Assets", url: "https://drive.example/created-2" },
				{ name: "Session", url: "https://drive.example/created-3" },
				{ name: "Raw Media", url: "https://drive.example/created-4" },
				{ name: "Deliverables", url: "https://drive.example/created-5" }
			]
		});
		expect(createCount).toBe(5);
	});

	test("only admin retry recreates a missing saved folder", async () => {
		const t = createConvexTest();
		const bookingId = await seedBooking(t);
		await seedSavedFolders(t, bookingId);
		missingFolderIds.add("raw");

		expect(await runScheduledSetup(t, bookingId)).toEqual([null, null]);
		expect(await readStatus(t, bookingId)).toMatchObject({
			driveSetupFailureCode: "GOOGLE_DRIVE_FOLDER_MISSING",
			folders: [
				{ name: "Assets", url: "https://drive.example/assets" },
				{ name: "Session", url: "https://drive.example/session" },
				{ name: "Raw Media", url: "https://drive.example/raw" },
				{ name: "Deliverables", url: "https://drive.example/deliverables" }
			]
		});

		expect(
			await t
				.withIdentity(adminIdentity)
				.action(api.googleCalendar.calendar.retryDriveSetup, { bookingId })
		).toEqual([null, null]);
		const recovered = await readStatus(t, bookingId);
		expect(recovered.driveSetupFailureCode).toBeUndefined();
		expect(recovered).toMatchObject({
			status: "ready",
			folders: [
				{ name: "Assets", url: "https://drive.example/assets" },
				{ name: "Session", url: "https://drive.example/session" },
				{ name: "Raw Media", url: "https://drive.example/created-1" },
				{ name: "Deliverables", url: "https://drive.example/deliverables" }
			]
		});
	});

	test("admin retry replaces children when their saved session folder is missing", async () => {
		const t = createConvexTest();
		const bookingId = await seedBooking(t);
		await seedSavedFolders(t, bookingId);
		missingFolderIds.add("session");

		expect(
			await t
				.withIdentity(adminIdentity)
				.action(api.googleCalendar.calendar.retryDriveSetup, { bookingId })
		).toEqual([null, null]);
		expect(await readStatus(t, bookingId)).toMatchObject({
			status: "ready",
			folders: [
				{ name: "Assets", url: "https://drive.example/assets" },
				{ name: "Session", url: "https://drive.example/created-1" },
				{ name: "Raw Media", url: "https://drive.example/created-2" },
				{ name: "Deliverables", url: "https://drive.example/created-3" }
			]
		});
	});

	test("stale scheduled timing leaves the current booking untouched", async () => {
		const t = createConvexTest();
		const bookingId = await seedBooking(t);
		const before = await readStatus(t, bookingId);
		expect(await runScheduledSetup(t, bookingId, sessionStartAt - 3600000)).toEqual([null, null]);
		expect(await readStatus(t, bookingId)).toEqual(before);
	});

	test.each([
		{
			failure: "permissions",
			expectedClientPermissions: { status: "failed", assetsEmailStatus: "not_sent" },
			registerHandler: () => {
				mswServer.use(
					http.post(`${driveFilesUrl}/:fileId/permissions`, async ({ request }) => {
						const requestBody = createPermissionBodySchema.parse(await request.json());

						if (requestBody.emailAddress === "customer@example.com") {
							return HttpResponse.json(
								{ error: { message: "Sharing unavailable" } },
								{ status: 400 }
							);
						}

						return HttpResponse.json({
							id: `permission-${requestBody.emailAddress ?? "anyone"}`,
							...requestBody
						});
					})
				);
			}
		},
		{
			failure: "email",
			expectedClientPermissions: { status: "ready", assetsEmailStatus: "failed" },
			registerHandler: () => {
				mswServer.use(
					http.post("https://api.resend.com/emails", async ({ request }) => {
						const body = await request.text();

						return HttpResponse.json(
							{ id: "email_sent" },
							{ status: body.includes("customer@example.com") ? 500 : 200 }
						);
					})
				);
			}
		}
	] as const)(
		"client $failure failure leaves folders ready and still grants editor access",
		async ({ expectedClientPermissions, registerHandler }) => {
			const t = createConvexTest();
			const bookingId = await seedBooking(t, true);
			registerHandler();

			expect(
				await t
					.withIdentity(adminIdentity)
					.action(api.googleCalendar.calendar.setupDrive, { bookingId })
			).toEqual([null, null]);
			const status = await readStatus(t, bookingId);
			expect(status.driveSetupFailureCode).toBeUndefined();
			expect(status).toMatchObject({
				status: "ready",
				clientDrivePermissions: expectedClientPermissions,
				editorDrivePermissions: { status: "ready", assignmentEmailStatus: "sent" }
			});
		}
	);
});

describe("cancelled Drive cleanup", () => {
	test("removes an empty nested tree and clears session folders", async () => {
		const t = createConvexTest();
		const bookingId = await seedBooking(t);
		await seedSavedFolders(t, bookingId);
		mswServer.use(
			http.get(driveFilesUrl, ({ request }) => {
				const q = new URL(request.url).searchParams.get("q") ?? "";

				return HttpResponse.json({
					files: q.startsWith("'session'")
						? [{ id: "raw", mimeType: "application/vnd.google-apps.folder" }]
						: []
				});
			})
		);

		expect(
			await t.action(internal.googleCalendar.calendar.cleanupCancelledSessionDrive, { bookingId })
		).toEqual([null, null]);
		expect((await readStatus(t, bookingId)).folders).toEqual([
			{ name: "Assets", url: "https://drive.example/assets" },
			{ name: "Session" },
			{ name: "Raw Media" },
			{ name: "Deliverables" }
		]);
	});

	test.each([
		{
			condition: "uploaded media",
			registerHandler: () => {
				mswServer.use(
					http.get(driveFilesUrl, ({ request }) => {
						const q = new URL(request.url).searchParams.get("q") ?? "";

						return HttpResponse.json({
							files: q.startsWith("'session'")
								? [{ id: "raw", mimeType: "application/vnd.google-apps.folder" }]
								: [{ id: "recording", mimeType: "video/mp4" }]
						});
					})
				);
			}
		},
		{
			condition: "delete failure",
			registerHandler: () => {
				mswServer.use(
					http.delete(`${driveFilesUrl}/:fileId`, () =>
						HttpResponse.json({ error: { message: "Drive unavailable" } }, { status: 400 })
					)
				);
			}
		}
	] as const)("keeps session records after $condition", async ({ registerHandler }) => {
		const t = createConvexTest();
		const bookingId = await seedBooking(t);
		await seedSavedFolders(t, bookingId);
		const before = await readStatus(t, bookingId);
		registerHandler();

		expect(
			await t.action(internal.googleCalendar.calendar.cleanupCancelledSessionDrive, { bookingId })
		).toEqual([null, null]);
		expect(await readStatus(t, bookingId)).toEqual(before);
	});
});
