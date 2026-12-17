import type { ListedDriveChild } from "#convex/drive/lib/googleDrive";

export const GOOGLE_DRIVE_FOLDER_MIME_TYPE = "application/vnd.google-apps.folder";

export function isListedDriveFolder(child: ListedDriveChild) {
	return child.mimeType === GOOGLE_DRIVE_FOLDER_MIME_TYPE;
}
