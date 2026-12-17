"use node";

import { ok, type ResultAsync, safeTry } from "neverthrow";
import { isListedDriveFolder } from "#convex/drive/lib/driveFolderTreeValidation";
import type { DriveClient, DriveError, ListedDriveChild } from "#convex/drive/lib/googleDrive";
import {
	deleteDriveItem,
	listDriveFolderChildren
} from "#convex/drive/services/googleDriveOperations";

function areListedDriveChildrenEmpty(
	drive: DriveClient,
	children: ListedDriveChild[]
): ResultAsync<boolean, DriveError> {
	return safeTry(async function* () {
		for (const child of children) {
			const isFolder = isListedDriveFolder(child);

			if (!isFolder) return ok(false);

			const childIsEmpty = yield* isDriveFolderTreeEmpty(drive, child.id);

			if (!childIsEmpty) return ok(false);
		}

		return ok(true);
	});
}

export function isDriveFolderTreeEmpty(drive: DriveClient, folderId: string) {
	return safeTry(async function* () {
		const children = yield* listDriveFolderChildren(drive, folderId);

		return ok(yield* areListedDriveChildrenEmpty(drive, children));
	});
}

function deleteDriveFolderTreeChildren(
	drive: DriveClient,
	folderId: string,
	children: ListedDriveChild[]
): ResultAsync<null, DriveError> {
	return safeTry(async function* () {
		for (const child of children) {
			const isFolder = isListedDriveFolder(child);

			if (isFolder) {
				yield* deleteDriveFolderTree(drive, child.id);
			} else {
				yield* deleteDriveItem(drive, child.id);
			}
		}

		return ok(yield* deleteDriveItem(drive, folderId));
	});
}

export function deleteDriveFolderTree(drive: DriveClient, folderId: string) {
	return safeTry(async function* () {
		const children = yield* listDriveFolderChildren(drive, folderId);

		return ok(yield* deleteDriveFolderTreeChildren(drive, folderId, children));
	});
}

export function cleanDriveFolderTreeIfEmpty(drive: DriveClient | null, folderId: string | null) {
	return safeTry(async function* () {
		if (drive === null) return ok(true);

		if (folderId === null) return ok(true);

		const isEmpty = yield* isDriveFolderTreeEmpty(drive, folderId);

		if (isEmpty) yield* deleteDriveFolderTree(drive, folderId);

		return ok(isEmpty);
	});
}
