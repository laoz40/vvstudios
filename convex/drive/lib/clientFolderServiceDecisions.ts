"use node";

import type {
	ClientFolderSetup,
	DriveSetupInfo
} from "#convex/drive/lib/sessionFolders/driveSetupInfo";

export function clearMissingClientFolder(setupInfo: DriveSetupInfo) {
	if (setupInfo.driveClient !== null) setupInfo.driveClient.folderId = undefined;

	return setupInfo;
}

export function clearMissingClientAssetsFolder(
	setupInfo: DriveSetupInfo,
	client: ClientFolderSetup
) {
	client.assetsFolder = undefined;

	if (setupInfo.driveClient !== null) setupInfo.driveClient.assetsFolder = undefined;

	return client;
}
