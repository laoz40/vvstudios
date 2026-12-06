import { useAction, useQuery } from "convex/react";
import { exhaustiveCheck } from "#/lib/result";
import { LoaderCircle } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { api } from "#convex/_generated/api";
import type { Id } from "#convex/_generated/dataModel";
import { Button } from "#/components/ui/button";
import { tryCatch } from "#/lib/result";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle
} from "#/components/ui/dialog";
import { DrivePermissionsDetails } from "#studio/features/admin/components/DriveFoldersPermissionsDetails";
import { SavedFolderLinks } from "#studio/features/admin/components/DriveFoldersSavedFolderLinks";
import type { DriveDialogStatus, SessionRecord } from "#studio/features/admin/lib/admin-sessions";
import { formatDriveClientHeaderLabel } from "#studio/features/sessions/lib/drive-client-label";
import { getBookingStartTimestamp } from "#/domain/booking/editor-due";

function getDriveDescription({
	status,
	hasClientAssetsLibrary,
	clientName,
	accountName
}: {
	status: DriveDialogStatus["status"] | undefined;
	hasClientAssetsLibrary: boolean;
	clientName: string;
	accountName: string;
}) {
	switch (status) {
		case "ready":
			return formatDriveClientHeaderLabel(clientName, accountName);
		case "failed":
			return "Google Drive folders could not be created. Retry the setup manually.";
		case "incomplete":
			if (hasClientAssetsLibrary) return "Folder not created for this session.";

			return "Google Drive folders not created completely.";
		case "not_created":
		case undefined:
			return "Google Drive folders have not been created. Setup may not have run yet, or it may have been skipped because the session changed or was cancelled.";
		default:
			return exhaustiveCheck(status);
	}
}

function hasSavedAssetsFolder(folders: NonNullable<DriveDialogStatus["folders"]>) {
	return folders.some((folder) => folder.name === "Assets" && folder.url !== undefined);
}

function getSavedFolderSections(driveStatus: DriveDialogStatus | null) {
	return { folders: driveStatus?.folders ?? [], packageFolderName: driveStatus?.packageFolderName };
}

function getDriveSetupButtonMode(status: DriveDialogStatus["status"] | undefined) {
	const shouldRetry = status === "incomplete" || status === "failed";
	const canSetUp = status !== undefined;

	return { canSetUp, shouldRetry };
}

function getDriveSetupButtonLabel({
	hasClientAssetsLibrary,
	isSettingUp,
	shouldRetry,
	status
}: {
	hasClientAssetsLibrary: boolean;
	isSettingUp: boolean;
	shouldRetry: boolean;
	status: DriveDialogStatus["status"] | undefined;
}) {
	if (isSettingUp) {
		if (status === "ready") return "Recreating";

		return hasClientAssetsLibrary ? "Creating" : "Setting up";
	}

	if (status === "ready") return "Recreate missing folders";

	if (shouldRetry && hasClientAssetsLibrary) {
		return "Create Google Drive folders";
	}

	if (shouldRetry) {
		return "Retry Google Drive folders";
	}

	return "Set up Google Drive folders";
}

function DriveSetupButton({
	bookingId,
	hasClientAssetsLibrary,
	status
}: {
	bookingId: Id<"bookings">;
	hasClientAssetsLibrary: boolean;
	status: DriveDialogStatus["status"] | undefined;
}) {
	const setupDriveFolders = useAction(api.googleCalendar.calendar.setupDrive);
	const retryDriveSetup = useAction(api.googleCalendar.calendar.retryDriveSetup);
	const [isSettingUp, setIsSettingUp] = useState(false);
	const { canSetUp, shouldRetry } = getDriveSetupButtonMode(status);

	if (!canSetUp) return null;

	async function handleSetup() {
		setIsSettingUp(true);
		const setupAction = shouldRetry ? retryDriveSetup : setupDriveFolders;
		const [error] = await tryCatch(setupAction({ bookingId }));
		setIsSettingUp(false);

		if (error !== null) {
			toast.error("Google Drive folders could not be created.");

			return;
		}

		toast.success("Google Drive folders created.");
	}

	const label = getDriveSetupButtonLabel({
		hasClientAssetsLibrary,
		isSettingUp,
		shouldRetry,
		status
	});

	return (
		<Button
			type="button"
			variant={status === "ready" ? "secondary" : "default"}
			disabled={isSettingUp}
			onClick={() => void handleSetup()}>
			{isSettingUp ? (
				<LoaderCircle
					className="animate-spin"
					aria-hidden
				/>
			) : null}
			{label}
		</Button>
	);
}

function DriveIdentityWarnings({
	bookingEmailChanged,
	workspaceNameChanged
}: {
	bookingEmailChanged: boolean;
	workspaceNameChanged: boolean;
}) {
	if (!bookingEmailChanged && !workspaceNameChanged) return null;

	return (
		<div className="flex flex-col gap-2 rounded-md bg-muted p-3 text-sm">
			{bookingEmailChanged ? (
				<p>
					This booking now uses a different email. Drive sharing is still with the original email
					and does not switch automatically.
				</p>
			) : null}
			{workspaceNameChanged ? (
				<p>
					The account name on this booking no longer matches the client folder in Google Drive. That
					folder is not renamed automatically.
				</p>
			) : null}
		</div>
	);
}

export function DriveFoldersDialog({
	session,
	onClose
}: {
	session: SessionRecord;
	onClose: () => void;
}) {
	const driveResult = useQuery(api.sessions.admin.getDriveStatus, { bookingId: session._id });
	const driveStatus = driveResult?.[1] ?? null;
	const { folders: savedFolders, packageFolderName } = getSavedFolderSections(driveStatus);
	// The client assets library exists when its folder was created during setup.
	const hasClientAssetsLibrary = hasSavedAssetsFolder(savedFolders);
	const sessionStartAt = getBookingStartTimestamp(session.date, session.time);

	return (
		<Dialog
			open
			onOpenChange={(open) => {
				if (!open) onClose();
			}}>
			<DialogContent className="sm:max-w-2xl">
				<DialogHeader>
					<DialogTitle>Google Drive folders</DialogTitle>
					<DialogDescription>
						{getDriveDescription({
							status: driveStatus?.status,
							hasClientAssetsLibrary,
							clientName: session.name,
							accountName: session.accountName
						})}
					</DialogDescription>
				</DialogHeader>
				<DriveIdentityWarnings
					bookingEmailChanged={driveStatus?.bookingEmailChanged ?? false}
					workspaceNameChanged={driveStatus?.workspaceNameChanged ?? false}
				/>
				<SavedFolderLinks
					folders={savedFolders}
					packageFolderName={packageFolderName}
					sessionStartAt={sessionStartAt}
				/>
				<DrivePermissionsDetails
					bookingId={session._id}
					clientDrivePermissions={driveStatus?.clientDrivePermissions}
					driveFoldersReady={driveStatus?.status === "ready"}
					editorDrivePermissions={driveStatus?.editorDrivePermissions}
					previousEditorRemovalFailed={driveStatus?.previousEditorRemovalFailed ?? false}
				/>
				<DialogFooter>
					<Button
						type="button"
						variant="outline"
						onClick={onClose}>
						Close
					</Button>
					<DriveSetupButton
						bookingId={session._id}
						hasClientAssetsLibrary={hasClientAssetsLibrary}
						status={driveStatus?.status}
					/>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
