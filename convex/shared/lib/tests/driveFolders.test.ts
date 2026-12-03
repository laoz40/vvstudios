/**
 * Drive setup validation helpers.
 *
 * 1. validateDriveSetup
 *    Rejects missing or ineligible bookings before Drive work starts.
 *
 * 2. validateSavedDriveSetupFolders
 *    Treats setup as complete only when every required folder id is stored on the client and session rows.
 */
import { describe, expect, test } from "vitest";
import type { Id } from "#convex/_generated/dataModel";
import {
	validateDriveSetup,
	validateSavedDriveSetupFolders,
	type DriveSetupInfo
} from "#convex/drive/lib/sessionFolders/driveSetupInfo";
import { testBookingId, testPackageId } from "#convex/shared/lib/tests/testIds";

const sessionStartAt = Date.parse("2030-01-09T23:00:00.000Z");

const bookingId = testBookingId("booking-1");

// SAFETY: Convex ids are opaque strings at runtime; unit tests never persist these values.
const driveClientId = "drive-client-1" as Id<"driveClients">;

// SAFETY: Convex ids are opaque strings at runtime; unit tests never persist these values.
const driveSessionId = "drive-session-1" as Id<"driveSessions">;

function savedFolder(id: string) {
	return { id, url: `https://drive.example/${id}` };
}

function completeDriveSetupInfo(overrides: Partial<DriveSetupInfo> = {}): DriveSetupInfo {
	const folder = savedFolder("folder-1");

	return {
		booking: {
			_id: bookingId,
			name: "Test customer",
			accountName: "Acme",
			email: "customer@example.com",
			sessionStartAt,
			duration: "1h",
			status: "confirmed"
		},
		packageRecord: null,
		driveClient: {
			_id: driveClientId,
			normalizedEmail: "customer@example.com",
			displayName: "Test customer",
			folderId: "client-folder",
			assetsFolder: folder
		},
		driveSession: {
			_id: driveSessionId,
			sessionFolder: folder,
			rawMediaFolder: folder,
			deliverablesFolder: folder
		},
		...overrides
	};
}

function setupInfo(
	overrides: Partial<{
		status: "confirmed" | "cancelled" | "email_failed";
		sessionStartAt: number;
		duration: string;
	}> = {}
) {
	return {
		booking: {
			_id: bookingId,
			name: "Test customer",
			accountName: "Acme",
			email: "customer@example.com",
			sessionStartAt,
			duration: "1h",
			status: "confirmed" as const,
			...overrides
		},
		packageRecord: null,
		driveClient: null,
		driveSession: null
	};
}

describe("validateDriveSetup", () => {
	test("rejects a missing booking", () => {
		const result = validateDriveSetup(null);

		expect(result.isErr()).toBe(true);

		if (result.isErr()) {
			expect(result.error).toEqual({ reason: "BOOKING_NOT_FOUND" });
		}
	});

	test("rejects ineligible booking statuses", () => {
		const result = validateDriveSetup(setupInfo({ status: "cancelled" }));

		expect(result.isErr()).toBe(true);

		if (result.isErr()) {
			expect(result.error).toEqual({ reason: "BOOKING_NOT_ELIGIBLE" });
		}
	});
});

describe("validateSavedDriveSetupFolders", () => {
	test("accepts when single-session folders are all saved", () => {
		expect(validateSavedDriveSetupFolders(completeDriveSetupInfo()).isOk()).toBe(true);
	});

	test("rejects when raw media or deliverables folders are missing", () => {
		const folder = savedFolder("session-folder");

		const result = validateSavedDriveSetupFolders(
			completeDriveSetupInfo({
				driveSession: { _id: driveSessionId, sessionFolder: folder, deliverablesFolder: folder }
			})
		);

		expect(result.isErr()).toBe(true);

		if (result.isErr()) {
			expect(result.error).toEqual({ reason: "DRIVE_FOLDERS_INCOMPLETE" });
		}
	});

	test("rejects package bookings without a package folder reference", () => {
		const result = validateSavedDriveSetupFolders(
			completeDriveSetupInfo({
				packageRecord: {
					_id: testPackageId("package-1"),
					packageSize: 4,
					createdAt: sessionStartAt
				}
			})
		);

		expect(result.isErr()).toBe(true);

		if (result.isErr()) {
			expect(result.error).toEqual({ reason: "DRIVE_FOLDERS_INCOMPLETE" });
		}
	});

	test("accepts package bookings with a shared package folder", () => {
		const result = validateSavedDriveSetupFolders(
			completeDriveSetupInfo({
				packageRecord: {
					_id: testPackageId("package-1"),
					packageSize: 4,
					createdAt: sessionStartAt
				},
				sharedPackageFolder: savedFolder("package-folder")
			})
		);

		expect(result.isOk()).toBe(true);
	});
});
