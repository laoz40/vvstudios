/**
 * Drive setup DB guards before Google Drive is called.
 *
 * 1. Session numbering and cleanup
 *    Allocates standalone session numbers in date order, falls back to email linkage, and clears session folders on cancellation.
 *
 * 2. Session folder idempotency
 *    Repeated session folder saves keep the first folder id on the driveSessions row.
 *
 * 3. Email claim recovery
 *    Stale client and editor failures cannot replace newer successful sends or claim another send.
 */
import { describe, expect, test } from "vitest";
import { seedBooking, seedEditorProfile } from "#convex/tests/insertDocumentDefaults";
import { internal } from "#convex/_generated/api";
import type { Id } from "#convex/_generated/dataModel";
import { getOrCreateDriveClientId } from "#convex/drive/services/setup";
import { createConvexTest } from "#convex/test.setup";

const now = Date.parse("2030-01-01T00:00:00.000Z");

const sessionStartAt = Date.parse("2030-01-09T23:00:00.000Z");

type TestClient = ReturnType<typeof createConvexTest>;

describe("drive setup guards", () => {
	test("allocates standalone client session numbers in date order", async () => {
		const t = createConvexTest();

		const driveClientId = await createDriveClient(t, {
			email: "repeat@example.com",
			displayName: "Repeat customer"
		});

		const earlierSessionStartAt = sessionStartAt;
		const laterSessionStartAt = sessionStartAt + 7 * 24 * 60 * 60 * 1000;

		const earlierBookingId = await seedBooking(t, {
			driveClientId,
			sessionStartAt: earlierSessionStartAt,
			email: "repeat@example.com",
			service: "Remote Podcast",
			pendingPaymentCreatedAt: now
		});

		const laterBookingId = await seedBooking(t, {
			driveClientId,
			sessionStartAt: laterSessionStartAt,
			email: "repeat@example.com",
			service: "Remote Podcast",
			pendingPaymentCreatedAt: now
		});

		expect(
			await t.mutation(internal.sessions.drive.allocateClientSessionNumber, {
				bookingId: laterBookingId
			})
		).toEqual([null, 2]);
		expect(
			await t.mutation(internal.sessions.drive.allocateClientSessionNumber, {
				bookingId: earlierBookingId
			})
		).toEqual([null, 1]);
		expect(
			await t.mutation(internal.sessions.drive.allocateClientSessionNumber, {
				bookingId: earlierBookingId
			})
		).toEqual([null, 1]);
	});

	test("indexes standalone sessions linked by email when driveClientId is missing on the booking", async () => {
		const t = createConvexTest();

		const driveClientId = await createDriveClient(t, {
			email: "legacy@example.com",
			displayName: "Legacy customer"
		});

		await seedBooking(t, {
			driveClientId,
			sessionStartAt,
			email: "legacy@example.com",
			service: "Remote Podcast",
			pendingPaymentCreatedAt: now
		});

		const laterBookingId = await seedBooking(t, {
			sessionStartAt: sessionStartAt + 24 * 60 * 60 * 1000,
			email: "legacy@example.com",
			time: "11:00",
			service: "Remote Podcast",
			pendingPaymentCreatedAt: now
		});

		expect(
			await t.mutation(internal.sessions.drive.allocateClientSessionNumber, {
				bookingId: laterBookingId
			})
		).toEqual([null, 2]);
	});

	test("clears session folder fields and numbers after cancellation cleanup", async () => {
		const t = createConvexTest();

		const driveClientId = await createDriveClient(t, {
			email: "release@example.com",
			displayName: "Release customer"
		});

		const bookingId = await seedBooking(t, {
			driveClientId,
			sessionStartAt,
			email: "release@example.com",
			service: "Remote Podcast",
			pendingPaymentCreatedAt: now
		});

		expect(
			await t.mutation(internal.sessions.drive.allocateClientSessionNumber, { bookingId })
		).toEqual([null, 1]);

		await t.mutation(internal.sessions.drive.saveDriveSessionFolder, {
			bookingId,
			driveClientId,
			folder: {
				id: "session-folder-release",
				name: "1 - 10 Jan 2030 (10:00AM)",
				webViewLink: "https://drive.example/session-release"
			}
		});

		expect(await t.mutation(internal.sessions.drive.clearSessionDriveDb, { bookingId })).toEqual([
			null,
			null
		]);

		const driveSession = await readDriveSession(t, bookingId);

		expect(driveSession?.clientSessionNumber).toBeUndefined();
		expect(driveSession?.sessionFolder).toBeUndefined();
	});

	test("keeps the first saved session folder on repeated saves", async () => {
		const t = createConvexTest();
		const bookingId = await seedBooking(t, { pendingPaymentCreatedAt: now });

		const driveClientId = await createDriveClient(t, {
			email: "customer@example.com",
			displayName: "Test customer"
		});

		const firstFolder = {
			id: "session-folder-1",
			name: "10 Jan 2030 - 10:00 AM",
			webViewLink: "https://drive.example/session-1"
		};

		const secondFolder = {
			id: "session-folder-2",
			name: "10 Jan 2030 - 10:00 AM",
			webViewLink: "https://drive.example/session-2"
		};

		expect(
			await t.mutation(internal.sessions.drive.saveDriveSessionFolder, {
				bookingId,
				driveClientId,
				folder: firstFolder
			})
		).toEqual([null, firstFolder.id]);
		expect(
			await t.mutation(internal.sessions.drive.saveDriveSessionFolder, {
				bookingId,
				driveClientId,
				folder: secondFolder
			})
		).toEqual([null, firstFolder.id]);

		const driveSession = await readDriveSession(t, bookingId);

		expect(driveSession).toMatchObject({
			sessionFolder: { id: firstFolder.id, url: firstFolder.webViewLink }
		});
		expect(await readBooking(t, bookingId)).toMatchObject({ driveClientId });
	});

	test("stale client assets email failure keeps the newer sent result and blocks another claim", async () => {
		const t = createConvexTest();
		const { bookingId } = await seedAssetsEmailSetup(t);
		const firstClaimAt = now;
		const secondClaimAt = firstClaimAt + 15 * 60 * 1000 + 1;

		const [, firstClaim] = await t.mutation(internal.sessions.drive.claimClientAssetsEmail, {
			bookingId,
			attempt: "retry",
			now: firstClaimAt
		});

		if (firstClaim === null) throw new Error("Expected first email claim");

		const [, secondClaim] = await t.mutation(internal.sessions.drive.claimClientAssetsEmail, {
			bookingId,
			attempt: "retry",
			now: secondClaimAt
		});

		if (secondClaim === null) throw new Error("Expected replacement email claim");

		expect(
			await t.mutation(internal.sessions.drive.saveClientAssetsEmailResult, {
				bookingId,
				assetsFolderId: "assets-1",
				claimedAt: secondClaim.claimedAt,
				status: "sent"
			})
		).toEqual([null, null]);
		expect(
			await t.mutation(internal.sessions.drive.saveClientAssetsEmailResult, {
				bookingId,
				assetsFolderId: "assets-1",
				claimedAt: firstClaim.claimedAt,
				status: "failed"
			})
		).toEqual([null, null]);

		const [error, status] = await t.query(internal.sessions.drive.getDriveSetup, { bookingId });

		expect(error).toBeNull();
		expect(status?.driveSession).toMatchObject({
			assetsEmailFolderId: "assets-1",
			assetsEmailStatus: "sent"
		});
		expect(status?.driveSession?.assetsEmailClaimedAt).toBeUndefined();
		expect(
			await t.mutation(internal.sessions.drive.claimClientAssetsEmail, {
				bookingId,
				attempt: "retry",
				now: secondClaimAt + 1
			})
		).toEqual([{ reason: "CLIENT_ASSETS_EMAIL_NOT_SENDABLE" }, null]);
	});

	test("stale editor assignment email failure keeps the newer sent result and blocks another claim", async () => {
		const t = createConvexTest();
		const { bookingId, editorTokenIdentifier } = await seedEditorEmailSetup(t);
		const firstClaimAt = now;
		const secondClaimAt = firstClaimAt + 15 * 60 * 1000 + 1;

		const [, firstClaim] = await t.mutation(internal.sessions.drive.claimEditorAssignmentEmail, {
			bookingId,
			editorTokenIdentifier,
			now: firstClaimAt
		});

		if (firstClaim === null) throw new Error("Expected first editor email claim");

		const [, secondClaim] = await t.mutation(internal.sessions.drive.claimEditorAssignmentEmail, {
			bookingId,
			editorTokenIdentifier,
			now: secondClaimAt
		});

		if (secondClaim === null) throw new Error("Expected replacement editor email claim");

		expect(
			await t.mutation(internal.sessions.drive.saveEditorAssignmentEmailResult, {
				bookingId,
				claimedAt: secondClaim.claimedAt,
				editorTokenIdentifier,
				status: "sent"
			})
		).toEqual([null, null]);
		expect(
			await t.mutation(internal.sessions.drive.saveEditorAssignmentEmailResult, {
				bookingId,
				claimedAt: firstClaim.claimedAt,
				editorTokenIdentifier,
				status: "failed"
			})
		).toEqual([null, null]);

		const [error, status] = await t.query(internal.sessions.drive.getDriveSetup, { bookingId });

		expect(error).toBeNull();
		expect(status?.driveSession).toMatchObject({
			assignmentEmailStatus: "sent",
			assignmentEmailTokenIdentifier: editorTokenIdentifier
		});
		expect(status?.driveSession?.assignmentEmailClaimedAt).toBeUndefined();
		expect(
			await t.mutation(internal.sessions.drive.claimEditorAssignmentEmail, {
				bookingId,
				editorTokenIdentifier,
				now: secondClaimAt + 1
			})
		).toEqual([{ reason: "EDITOR_ASSIGNMENT_EMAIL_NOT_SENDABLE" }, null]);
	});
});

async function createDriveClient(t: TestClient, client: { email: string; displayName: string }) {
	return await t.run(async (ctx) => {
		const result = await getOrCreateDriveClientId(ctx, client);

		if (result.isErr()) throw new Error("Expected drive client");

		return result.value;
	});
}

async function seedAssetsEmailSetup(t: TestClient) {
	const driveClientId = await t.run((ctx) =>
		ctx.db.insert("driveClients", {
			normalizedEmail: "customer@example.com",
			displayName: "Test customer - Test account",
			assetsFolder: { id: "assets-1", url: "https://drive.example/assets-1" },
			createdAt: now
		})
	);

	const bookingId = await seedBooking(t, {
		service: "Remote Podcast",
		addons: ["Complete Edit"],
		pendingPaymentCreatedAt: now,
		driveClientId
	});

	await t.run((ctx) =>
		ctx.db.insert("driveSessions", {
			bookingId,
			driveClientId,
			clientDrivePermissionsStatus: "ready",
			createdAt: now,
			updatedAt: now
		})
	);

	return { bookingId, driveClientId };
}

async function seedEditorEmailSetup(t: TestClient) {
	const editorTokenIdentifier = "https://clerk.example|drive-editor";

	const driveClientId = await t.run((ctx) =>
		ctx.db.insert("driveClients", {
			normalizedEmail: "customer@example.com",
			displayName: "Test customer - Test account",
			createdAt: now
		})
	);

	await seedEditorProfile(t, {
		tokenIdentifier: editorTokenIdentifier,
		displayName: "Drive Editor"
	});

	const bookingId = await seedBooking(t, {
		service: "Remote Podcast",
		pendingPaymentCreatedAt: now,
		driveClientId,
		assignedEditorTokenIdentifier: editorTokenIdentifier
	});

	await t.run((ctx) =>
		ctx.db.insert("driveSessions", {
			bookingId,
			driveClientId,
			editorDrivePermissionsStatus: "ready",
			editorDrivePermissionsTokenIdentifier: editorTokenIdentifier,
			createdAt: now,
			updatedAt: now
		})
	);

	return { bookingId, editorTokenIdentifier };
}

async function readBooking(t: TestClient, bookingId: Id<"bookings">) {
	return await t.run((ctx) => ctx.db.get("bookings", bookingId));
}

async function readDriveSession(t: TestClient, bookingId: Id<"bookings">) {
	return await t.run((ctx) =>
		ctx.db
			.query("driveSessions")
			.withIndex("by_bookingId", (query) => query.eq("bookingId", bookingId))
			.unique()
	);
}
