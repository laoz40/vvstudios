import { v } from "convex/values";
import { tupleErr, tupleOk } from "#/lib/result";
import { internalMutation, internalQuery } from "#convex/_generated/server";
import * as clientAccess from "#convex/drive/services/clientAccess";
import {
	getDeliverablesFolder as getDeliverablesFolderService,
	getDriveSetup as getDriveSetupService
} from "#convex/drive/services/driveSetupQuery";
import * as editorPermissions from "#convex/drive/services/editorPermissions";
import * as driveSetup from "#convex/drive/services/setup";
import { drivePermissionValidator } from "#convex/shared/lib/driveValidators";

const savedDriveFolderValidator = v.object({
	id: v.string(),
	name: v.string(),
	webViewLink: v.string()
});

export const getDriveSetup = internalQuery({
	args: { bookingId: v.id("bookings") },
	handler: (ctx, args) => getDriveSetupService(ctx, args.bookingId).match(tupleOk, tupleErr)
});

export const getDeliverablesFolder = internalQuery({
	args: { bookingId: v.id("bookings") },
	handler: (ctx, args) => getDeliverablesFolderService(ctx, args.bookingId).match(tupleOk, tupleErr)
});

export const saveDriveClientFolder = internalMutation({
	args: { normalizedEmail: v.string(), displayName: v.string(), folder: savedDriveFolderValidator },
	handler: (ctx, args) => driveSetup.saveDriveClientFolder(ctx, args).match(tupleOk, tupleErr)
});

export const saveDriveSessionFolder = internalMutation({
	args: {
		bookingId: v.id("bookings"),
		driveClientId: v.id("driveClients"),
		folder: savedDriveFolderValidator
	},
	handler: (ctx, args) => driveSetup.saveDriveSessionFolder(ctx, args).match(tupleOk, tupleErr)
});

export const syncBookingDriveClientIdFromSession = internalMutation({
	args: { bookingId: v.id("bookings") },
	handler: (ctx, args) =>
		driveSetup.syncBookingDriveClientIdFromSession(ctx, args.bookingId).match(tupleOk, tupleErr)
});

export const saveDrivePackageFolder = internalMutation({
	args: { bookingId: v.id("bookings"), folder: savedDriveFolderValidator },
	handler: (ctx, args) => driveSetup.saveDrivePackageFolder(ctx, args).match(tupleOk, tupleErr)
});

export const allocatePackageSessionNumber = internalMutation({
	args: { bookingId: v.id("bookings") },
	handler: (ctx, args) =>
		driveSetup.allocatePackageSessionNumber(ctx, args).match(tupleOk, tupleErr)
});

export const allocateClientSessionNumber = internalMutation({
	args: { bookingId: v.id("bookings") },
	handler: (ctx, args) => driveSetup.allocateClientSessionNumber(ctx, args).match(tupleOk, tupleErr)
});

export const linkBookingDriveClient = internalMutation({
	args: { bookingId: v.id("bookings"), driveClientId: v.id("driveClients") },
	handler: (ctx, args) =>
		driveSetup
			.linkBookingDriveClient(ctx, args.bookingId, args.driveClientId)
			.match(tupleOk, tupleErr)
});

export const saveDriveClientAssetsFolder = internalMutation({
	args: { driveClientId: v.id("driveClients"), folder: savedDriveFolderValidator },
	handler: (ctx, args) => driveSetup.saveDriveClientAssetsFolder(ctx, args).match(tupleOk, tupleErr)
});

export const saveDriveSetupResult = internalMutation({
	args: { bookingId: v.id("bookings"), failureCode: v.optional(v.string()) },
	handler: (ctx, args) => driveSetup.saveDriveSetupResult(ctx, args).match(tupleOk, tupleErr)
});

export const clearDriveClientFolder = internalMutation({
	args: { driveClientId: v.id("driveClients") },
	handler: (ctx, args) =>
		driveSetup.clearSavedDriveFolder(ctx, { kind: "client", ...args }).match(tupleOk, tupleErr)
});

export const clearDriveClientAssetsFolder = internalMutation({
	args: { driveClientId: v.id("driveClients") },
	handler: (ctx, args) =>
		driveSetup.clearSavedDriveFolder(ctx, { kind: "assets", ...args }).match(tupleOk, tupleErr)
});

export const clearDrivePackageFolder = internalMutation({
	args: { bookingId: v.id("bookings") },
	handler: (ctx, args) =>
		driveSetup.clearSavedDriveFolder(ctx, { kind: "package", ...args }).match(tupleOk, tupleErr)
});

export const clearDriveSessionFolder = internalMutation({
	args: { bookingId: v.id("bookings") },
	handler: (ctx, args) =>
		driveSetup.clearSavedDriveFolder(ctx, { kind: "session", ...args }).match(tupleOk, tupleErr)
});

export const clearDriveChildFolder = internalMutation({
	args: {
		bookingId: v.id("bookings"),
		name: v.union(v.literal("Raw Media"), v.literal("Deliverables"))
	},
	handler: (ctx, args) =>
		driveSetup.clearSavedDriveFolder(ctx, { kind: "child", ...args }).match(tupleOk, tupleErr)
});

export const saveDriveChildFolder = internalMutation({
	args: {
		bookingId: v.id("bookings"),
		name: v.union(v.literal("Raw Media"), v.literal("Deliverables")),
		folder: savedDriveFolderValidator
	},
	handler: (ctx, args) => driveSetup.saveDriveChildFolder(ctx, args).match(tupleOk, tupleErr)
});

export const saveClientDrivePermission = internalMutation({
	args: {
		bookingId: v.id("bookings"),
		name: v.union(v.literal("Client folder"), v.literal("Assets")),
		permission: drivePermissionValidator
	},
	handler: (ctx, args) => clientAccess.saveClientDrivePermission(ctx, args).match(tupleOk, tupleErr)
});

export const saveClientDrivePermissionsStatus = internalMutation({
	args: {
		bookingId: v.id("bookings"),
		status: v.union(v.literal("failed"), v.literal("ready"), v.literal("skipped"))
	},
	handler: (ctx, args) =>
		clientAccess.saveClientDrivePermissionsStatus(ctx, args).match(tupleOk, tupleErr)
});

export const claimClientAssetsEmail = internalMutation({
	args: {
		bookingId: v.id("bookings"),
		attempt: v.union(v.literal("automatic"), v.literal("retry")),
		now: v.number()
	},
	handler: (ctx, args) => clientAccess.claimClientAssetsEmail(ctx, args).match(tupleOk, tupleErr)
});

export const saveClientAssetsEmailResult = internalMutation({
	args: {
		assetsFolderId: v.string(),
		bookingId: v.id("bookings"),
		claimedAt: v.number(),
		status: v.union(v.literal("sent"), v.literal("failed"))
	},
	handler: (ctx, args) =>
		clientAccess.saveClientAssetsEmailResult(ctx, args).match(tupleOk, tupleErr)
});

export const getEditorDriveSetup = internalQuery({
	args: { bookingId: v.id("bookings") },
	handler: (ctx, args) =>
		editorPermissions.getEditorDriveSetup(ctx, args.bookingId).match(tupleOk, tupleErr)
});

export const getEditorDriveAccessToRemove = internalQuery({
	args: { bookingId: v.id("bookings"), editorTokenIdentifier: v.string() },
	handler: (ctx, args) =>
		editorPermissions.getEditorDriveAccessToRemove(ctx, args).match(tupleOk, tupleErr)
});

export const getEditorRetirementSessions = internalQuery({
	args: { editorTokenIdentifier: v.string() },
	handler: (ctx, args) =>
		editorPermissions
			.getEditorRetirementSessions(ctx, args.editorTokenIdentifier)
			.match(tupleOk, tupleErr)
});

export const getEditorRetirementAssets = internalQuery({
	args: { editorTokenIdentifier: v.string() },
	handler: (ctx, args) =>
		editorPermissions
			.getEditorRetirementAssets(ctx, args.editorTokenIdentifier)
			.match(tupleOk, tupleErr)
});

export const clearEditorAssetPermission = internalMutation({
	args: { permissionId: v.id("driveClientEditorPermissions"), editorTokenIdentifier: v.string() },
	handler: (ctx, args) =>
		editorPermissions.clearEditorAssetPermission(ctx, args).match(tupleOk, tupleErr)
});

export const markEditorDriveAccessRevoked = internalMutation({
	args: { driveSessionId: v.id("driveSessions"), editorTokenIdentifier: v.string() },
	handler: (ctx, args) =>
		editorPermissions.markEditorDriveAccessRevoked(ctx, args).match(tupleOk, tupleErr)
});

export const clearPreviousEditorDriveAccess = internalMutation({
	args: {
		driveClientEditorPermissionId: v.union(v.id("driveClientEditorPermissions"), v.null()),
		driveSessionId: v.id("driveSessions"),
		editorTokenIdentifier: v.string(),
		retired: v.boolean()
	},
	handler: (ctx, args) =>
		editorPermissions.clearPreviousEditorDriveAccess(ctx, args).match(tupleOk, tupleErr)
});

export const markPreviousEditorRemovalFailed = internalMutation({
	args: { bookingId: v.id("bookings"), editorTokenIdentifier: v.string() },
	handler: (ctx, args) =>
		editorPermissions.markPreviousEditorRemovalFailed(ctx, args).match(tupleOk, tupleErr)
});

export const getFailedEditorRemoval = internalQuery({
	args: { bookingId: v.id("bookings") },
	handler: (ctx, args) =>
		editorPermissions.getFailedEditorRemoval(ctx, args.bookingId).match(tupleOk, tupleErr)
});

export const saveEditorDrivePermission = internalMutation({
	args: {
		bookingId: v.id("bookings"),
		editorTokenIdentifier: v.string(),
		name: v.union(v.literal("Assets"), v.literal("Deliverables"), v.literal("Session")),
		permission: drivePermissionValidator
	},
	handler: (ctx, args) =>
		editorPermissions.saveEditorDrivePermission(ctx, args).match(tupleOk, tupleErr)
});

export const saveEditorDrivePermissionsStatus = internalMutation({
	args: {
		bookingId: v.id("bookings"),
		editorTokenIdentifier: v.string(),
		status: v.union(v.literal("failed"), v.literal("ready"))
	},
	handler: (ctx, args) =>
		editorPermissions.saveEditorDrivePermissionsStatus(ctx, args).match(tupleOk, tupleErr)
});

export const claimEditorAssignmentEmail = internalMutation({
	args: { bookingId: v.id("bookings"), editorTokenIdentifier: v.string(), now: v.number() },
	handler: (ctx, args) =>
		editorPermissions.claimEditorAssignmentEmail(ctx, args).match(tupleOk, tupleErr)
});

export const saveEditorAssignmentEmailResult = internalMutation({
	args: {
		bookingId: v.id("bookings"),
		claimedAt: v.number(),
		editorTokenIdentifier: v.string(),
		status: v.union(v.literal("failed"), v.literal("sent"))
	},
	handler: (ctx, args) =>
		editorPermissions.saveEditorAssignmentEmailResult(ctx, args).match(tupleOk, tupleErr)
});

export const clearSessionDriveDb = internalMutation({
	args: { bookingId: v.id("bookings") },
	handler: (ctx, args) => driveSetup.clearSessionDriveDb(ctx, args).match(tupleOk, tupleErr)
});
