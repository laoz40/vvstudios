import type { Doc } from "#convex/_generated/dataModel";
import { exhaustiveCheck } from "#/lib/result";
import type { QueryCtx } from "#convex/_generated/server";
import { bookingRequiresClientAssetsEmail } from "#convex/booking/lib/addonQuantities";
import { loadDriveSessionRowByBookingId } from "#convex/drive/lib/driveBookingDriveClient";
import { isClientFolderSharingDismissed } from "#convex/drive/lib/driveClientAccess";
import { resolveDriveClientForBooking, type DriveSetupInfo } from "#convex/drive/lib/driveLookup";
import {
	loadDriveClientForSetupBooking,
	loadDriveSetupPackageRecord,
	loadSharedFolderPackageBookings,
	packageFolderFromOtherPackageBookings
} from "#convex/drive/lib/driveSetupLoad";
import type { DriveChildFolderName } from "#convex/drive/lib/googleDrive";
import {
	formatDriveClientFolderName,
	formatDrivePackageFolderName,
	formatDriveNumberedSessionFolderName
} from "#/domain/drive/folder-names";

type ClientDrivePermissionsDisplayStatus =
	| "failed"
	| "incomplete"
	| "not_created"
	| "ready"
	| "skipped";

type AssetsEmailDisplayStatus = "failed" | "not_applicable" | "not_sent" | "pending" | "sent";

export function selectDriveSetupsForStatus(setup: DriveSetupInfo | null) {
	return setup === null ? [] : [setup];
}

type DriveStatusFolderName = "Assets" | "Package" | "Session" | DriveChildFolderName;

// Package session folders live inside their package folder; ordinary sessions sit directly
// below the client folder, so the session label differs between the two kinds.
function getSavedPackageFolderName(packageRecord: Doc<"packages"> | null) {
	if (packageRecord === null) return undefined;

	return formatDrivePackageFolderName({
		packageSize: packageRecord.packageSize,
		purchasedAt: packageRecord.paidAt ?? packageRecord.createdAt
	});
}

function getSavedSessionFolderName(
	booking: Doc<"bookings"> | null,
	driveSession: Doc<"driveSessions"> | null
) {
	if (booking === null) return undefined;

	const sessionFolderNumber =
		driveSession?.packageSessionNumber ?? driveSession?.clientSessionNumber;

	if (sessionFolderNumber === undefined) return undefined;

	return formatDriveNumberedSessionFolderName(sessionFolderNumber, booking.sessionStartAt);
}

interface DriveStatusFolder {
	name: DriveStatusFolderName;
	url: string | undefined;
}

type SavedPackageFolder = NonNullable<Doc<"driveSessions">["packageFolder"]>;

function getSavedFolderRows(
	driveClient: Doc<"driveClients"> | null,
	driveSession: Doc<"driveSessions">,
	packageFolderName: string | undefined,
	sharedPackageFolder: SavedPackageFolder | undefined
): DriveStatusFolder[] {
	// Package sessions have a package folder row between the assets and session rows.
	const packageFolderRow: DriveStatusFolder[] =
		packageFolderName === undefined
			? []
			: [{ name: "Package", url: driveSession.packageFolder?.url ?? sharedPackageFolder?.url }];

	return [
		{ name: "Assets", url: driveClient?.assetsFolder?.url },
		...packageFolderRow,
		{ name: "Session", url: driveSession.sessionFolder?.url },
		{ name: "Raw Media", url: driveSession.rawMediaFolder?.url },
		{ name: "Deliverables", url: driveSession.deliverablesFolder?.url }
	];
}

interface DriveStatusArgs {
	driveClient: Doc<"driveClients"> | null;
	driveSetupFailed: boolean;
	sharedPackageFolder: SavedPackageFolder | undefined;
}

interface DriveDisplayStatus {
	status: "failed" | "not_created" | "incomplete" | "ready";
	packageFolderName: string | undefined;
	sessionFolderName: string | undefined;
	folders?: DriveStatusFolder[];
}

function getNoSessionDriveStatus(
	args: DriveStatusArgs,
	packageFolderName: string | undefined,
	sessionFolderName: string | undefined
): DriveDisplayStatus {
	const base = { packageFolderName, sessionFolderName };

	if (args.driveSetupFailed) return { status: "failed", ...base };
	const assetsUrl = args.driveClient?.assetsFolder?.url;
	const packageUrl = args.sharedPackageFolder?.url;

	// A sibling session may already own the package folder even though this session has none.
	if (assetsUrl === undefined && packageUrl === undefined)
		return { status: "not_created", ...base };
	const folders: DriveStatusFolder[] = [];

	if (assetsUrl !== undefined) folders.push({ name: "Assets", url: assetsUrl });

	if (packageFolderName !== undefined) folders.push({ name: "Package", url: packageUrl });

	return { status: "incomplete", ...base, folders };
}

export function buildDriveStatus(args: {
	booking: Doc<"bookings"> | null;
	driveClient: Doc<"driveClients"> | null;
	driveSession: Doc<"driveSessions"> | null;
	packageRecord: Doc<"packages"> | null;
	driveSetupFailed: boolean;
	sharedPackageFolder: SavedPackageFolder | undefined;
	sessionFolderName?: string;
}): DriveDisplayStatus {
	const packageFolderName = getSavedPackageFolderName(args.packageRecord);

	const sessionFolderName =
		args.sessionFolderName ?? getSavedSessionFolderName(args.booking, args.driveSession);

	if (args.driveSession === null) {
		return getNoSessionDriveStatus(args, packageFolderName, sessionFolderName);
	}

	const folders = getSavedFolderRows(
		args.driveClient,
		args.driveSession,
		packageFolderName,
		args.sharedPackageFolder
	);

	const isReady = folders.every((folder) => folder.url !== undefined);

	return {
		status: isReady ? "ready" : "incomplete",
		packageFolderName,
		sessionFolderName,
		folders
	};
}

function getDriveIdentityStatus(
	booking: Doc<"bookings"> | null,
	driveClient: Doc<"driveClients"> | null
) {
	if (booking === null || driveClient === null) {
		return { bookingEmailChanged: false, workspaceNameChanged: false };
	}

	return {
		bookingEmailChanged: booking.email.trim().toLowerCase() !== driveClient.normalizedEmail,
		workspaceNameChanged:
			formatDriveClientFolderName({
				accountName: booking.accountName,
				contactName: booking.name
			}) !== driveClient.displayName
	};
}

function buildClientDrivePermissionsStatus(
	driveClient: Doc<"driveClients"> | null,
	driveSession: Doc<"driveSessions"> | null,
	booking: Doc<"bookings"> | null
) {
	return {
		assetsEmailStatus: buildAssetsEmailStatus(driveClient, driveSession, booking),
		status: buildClientDrivePermissionsDisplayStatus(driveClient, driveSession)
	};
}

function buildClientDrivePermissionsDisplayStatus(
	driveClient: Doc<"driveClients"> | null,
	driveSession: Doc<"driveSessions"> | null
): ClientDrivePermissionsDisplayStatus {
	if (driveClient === null || driveSession === null) {
		return "not_created";
	}

	if (isClientFolderSharingDismissed(driveClient.clientFolderPermission)) {
		return "skipped";
	}

	const foldersAreReady = areClientDriveFoldersReady(driveClient, driveSession);
	const permissionsAreReady = areClientDrivePermissionsReady(driveClient);

	switch (driveSession.clientDrivePermissionsStatus) {
		case "failed":
			return "failed";
		case "skipped":
			return "skipped";
		case "ready":
			return foldersAreReady && permissionsAreReady ? "ready" : "incomplete";
		case undefined:
			return foldersAreReady ? "incomplete" : "not_created";
		default:
			return exhaustiveCheck(driveSession.clientDrivePermissionsStatus);
	}
}

function hasClientDriveWorkflowFailure(
	clientDrivePermissions: ReturnType<typeof buildClientDrivePermissionsStatus>
) {
	return (
		clientDrivePermissions.status === "failed" ||
		clientDrivePermissions.status === "incomplete" ||
		clientDrivePermissions.assetsEmailStatus === "failed"
	);
}

function hasEditorDriveWorkflowFailure(
	folderStatus: DriveDisplayStatus["status"],
	editorDrivePermissions: ReturnType<typeof buildEditorDrivePermissionsStatus>
) {
	if (editorDrivePermissions.status === "failed") return true;

	if (folderStatus === "ready" && editorDrivePermissions.status === "pending") return true;

	return (
		editorDrivePermissions.status === "ready" &&
		editorDrivePermissions.assignmentEmailStatus === "failed"
	);
}

export function hasDriveWorkflowFailure(args: {
	clientDrivePermissions: ReturnType<typeof buildClientDrivePermissionsStatus>;
	editorDrivePermissions: ReturnType<typeof buildEditorDrivePermissionsStatus>;
	folderStatus: DriveDisplayStatus["status"];
	folders: DriveDisplayStatus["folders"];
	previousEditorRemovalFailed: boolean;
}) {
	if (args.folderStatus === "failed") return true;

	// Incomplete only counts when this session's own folders were started, not a sibling
	// package folder that already exists for another session.
	if (
		args.folderStatus === "incomplete" &&
		args.folders?.some((folder) => folder.name === "Session")
	) {
		return true;
	}

	if (hasClientDriveWorkflowFailure(args.clientDrivePermissions)) return true;

	if (hasEditorDriveWorkflowFailure(args.folderStatus, args.editorDrivePermissions)) return true;

	return args.previousEditorRemovalFailed;
}

interface DriveWorkflowFailureInputs {
	booking: Doc<"bookings"> | null;
	driveClient: Doc<"driveClients"> | null;
	driveSession: Doc<"driveSessions"> | null;
	packageRecord: Doc<"packages"> | null;
	sharedPackageFolder: SavedPackageFolder | undefined;
}

function computeHasDriveWorkflowFailure(args: DriveWorkflowFailureInputs) {
	const folderStatus = buildDriveStatus({
		booking: args.booking,
		driveClient: args.driveClient,
		driveSession: args.driveSession,
		packageRecord: args.packageRecord,
		driveSetupFailed: args.booking?.driveSetupFailureCode !== undefined,
		sharedPackageFolder: args.sharedPackageFolder
	});

	const clientDrivePermissions = buildClientDrivePermissionsStatus(
		args.driveClient,
		args.driveSession,
		args.booking
	);

	const editorDrivePermissions = buildEditorDrivePermissionsStatus(args.booking, args.driveSession);

	return hasDriveWorkflowFailure({
		clientDrivePermissions,
		editorDrivePermissions,
		folderStatus: folderStatus.status,
		folders: folderStatus.folders,
		previousEditorRemovalFailed: args.driveSession?.failedRemovalEditorTokenIdentifier !== undefined
	});
}

function areClientDriveFoldersReady(
	driveClient: Doc<"driveClients">,
	driveSession: Doc<"driveSessions">
) {
	return (
		driveClient.assetsFolder !== undefined &&
		driveSession.sessionFolder !== undefined &&
		driveSession.rawMediaFolder !== undefined &&
		driveSession.deliverablesFolder !== undefined
	);
}

function areClientDrivePermissionsReady(driveClient: Doc<"driveClients">) {
	return (
		driveClient.clientFolderPermission !== undefined &&
		driveClient.assetsClientPermission !== undefined
	);
}

function buildAssetsEmailStatus(
	driveClient: Doc<"driveClients"> | null,
	driveSession: Doc<"driveSessions"> | null,
	booking: Doc<"bookings"> | null
): AssetsEmailDisplayStatus {
	if (booking !== null && !bookingRequiresClientAssetsEmail(booking.addons)) {
		return "not_applicable";
	}

	if (driveSession === null) return "not_sent";

	if (
		driveSession.assetsEmailStatus === "sent" &&
		driveSession.assetsEmailFolderId !== driveClient?.assetsFolder?.id
	) {
		return "not_sent";
	}

	switch (driveSession.assetsEmailStatus) {
		case "failed":
		case "sent":
			return driveSession.assetsEmailStatus;
		case undefined:
			return driveSession.assetsEmailClaimedAt === undefined ? "not_sent" : "pending";
		default:
			return exhaustiveCheck(driveSession.assetsEmailStatus);
	}
}

function buildDriveWorkflowFailureStatus(args: {
	clientDrivePermissions: ReturnType<typeof buildClientDrivePermissionsStatus>;
	editorDrivePermissions: ReturnType<typeof buildEditorDrivePermissionsStatus>;
	folderStatus: ReturnType<typeof buildDriveStatus>;
	previousEditorRemovalFailed: boolean;
}) {
	return hasDriveWorkflowFailure({
		clientDrivePermissions: args.clientDrivePermissions,
		editorDrivePermissions: args.editorDrivePermissions,
		folderStatus: args.folderStatus.status,
		folders: args.folderStatus.folders,
		previousEditorRemovalFailed: args.previousEditorRemovalFailed
	});
}

export function getDriveSetupEntities(
	setupInfo: {
		booking: Doc<"bookings"> | null;
		driveClient: Doc<"driveClients"> | null;
		driveSession: Doc<"driveSessions"> | null;
		packageRecord: Doc<"packages"> | null;
		sharedPackageFolder?: { id: string; url: string };
	} | null
) {
	return {
		booking: setupInfo?.booking ?? null,
		driveClient: setupInfo?.driveClient ?? null,
		driveSession: setupInfo?.driveSession ?? null,
		packageRecord: setupInfo?.packageRecord ?? null,
		sharedPackageFolder: setupInfo?.sharedPackageFolder
	};
}

export function buildDriveStatusFromSetup(
	setupInfo: {
		booking: Doc<"bookings"> | null;
		driveClient: Doc<"driveClients"> | null;
		driveSession: Doc<"driveSessions"> | null;
		packageRecord: Doc<"packages"> | null;
		sharedPackageFolder?: { id: string; url: string };
	} | null,
	sessionFolderName?: string
) {
	const { booking, driveClient, driveSession, packageRecord, sharedPackageFolder } =
		getDriveSetupEntities(setupInfo);

	const folderStatus = buildDriveStatus({
		booking,
		driveClient,
		driveSession,
		packageRecord,
		driveSetupFailed: booking?.driveSetupFailureCode !== undefined,
		sharedPackageFolder,
		sessionFolderName
	});

	const clientDrivePermissions = buildClientDrivePermissionsStatus(
		driveClient,
		driveSession,
		booking
	);

	const editorDrivePermissions = buildEditorDrivePermissionsStatus(booking, driveSession);

	const previousEditorRemovalFailed =
		driveSession?.failedRemovalEditorTokenIdentifier !== undefined;

	return {
		...folderStatus,
		...getDriveIdentityStatus(booking, driveClient),
		clientDrivePermissions,
		driveSetupFailureCode: booking?.driveSetupFailureCode,
		editorDrivePermissions,
		hasDriveWorkflowFailure: buildDriveWorkflowFailureStatus({
			clientDrivePermissions,
			editorDrivePermissions,
			folderStatus,
			previousEditorRemovalFailed
		}),
		previousEditorRemovalFailed
	};
}

// Admin session lists only need the failure flag, not the full Drive status payload.
export async function getDriveWorkflowFailureForBooking(ctx: QueryCtx, booking: Doc<"bookings">) {
	const [driveClientFromBookingResult, driveSessionResult, packageRecordResult] = await Promise.all(
		[
			loadDriveClientForSetupBooking(ctx, booking),
			loadDriveSessionRowByBookingId(ctx, booking._id),
			loadDriveSetupPackageRecord(ctx, booking.packageId)
		]
	);

	const driveClientFromBooking = driveClientFromBookingResult.unwrapOr(null);
	const driveSession = driveSessionResult.unwrapOr(null);
	const packageRecord = packageRecordResult.unwrapOr(null);

	const driveClient = (
		await resolveDriveClientForBooking(ctx, driveSession, driveClientFromBooking)
	).unwrapOr(null);

	const packageBookings = (
		await loadSharedFolderPackageBookings(ctx, booking, driveSession)
	).unwrapOr([]);

	const sharedPackageFolder = (
		await packageFolderFromOtherPackageBookings(ctx, packageBookings, booking._id)
	).unwrapOr(undefined);

	return computeHasDriveWorkflowFailure({
		booking,
		driveClient,
		driveSession,
		packageRecord,
		sharedPackageFolder
	});
}

export interface EditorSessionDriveFolderLinks {
	assets: NonNullable<Doc<"driveClients">["assetsFolder"]>;
	deliverables: NonNullable<Doc<"driveSessions">["deliverablesFolder"]>;
	rawMedia: NonNullable<Doc<"driveSessions">["rawMediaFolder"]>;
	session: NonNullable<Doc<"driveSessions">["sessionFolder"]>;
}

export interface EditorSessionDriveFolders extends EditorSessionDriveFolderLinks {
	sessionFolderName: string;
}

function buildEditorDrivePermissionsStatus(
	booking: Doc<"bookings"> | null,
	driveSession: Doc<"driveSessions"> | null
) {
	const editorTokenIdentifier = booking?.assignedEditorTokenIdentifier;

	if (editorTokenIdentifier === undefined) {
		return { status: "not_assigned" as const, assignmentEmailStatus: "not_sent" as const };
	}

	if (
		driveSession === null ||
		driveSession.editorDrivePermissionsTokenIdentifier !== editorTokenIdentifier
	) {
		return { status: "pending" as const, assignmentEmailStatus: "not_sent" as const };
	}

	const status: "failed" | "pending" | "ready" | "revoked" =
		driveSession.editorDrivePermissionsStatus ?? "pending";

	if (status === "revoked") {
		return { status, assignmentEmailStatus: "not_sent" as const };
	}

	let assignmentEmailStatus: "failed" | "not_sent" | "pending" | "sent" = "not_sent";

	if (driveSession.assignmentEmailTokenIdentifier === editorTokenIdentifier) {
		assignmentEmailStatus =
			driveSession.assignmentEmailStatus ??
			(driveSession.assignmentEmailClaimedAt === undefined ? "not_sent" : "pending");
	}

	return { status, assignmentEmailStatus };
}
