import { Button } from "#/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle
} from "#/components/ui/dialog";
import type { EditorSession } from "#studio/features/editor/lib/editor-sessions";
import {
	DRIVE_FOLDER_DESCRIPTIONS,
	DriveFoldersGrid
} from "#studio/features/sessions/components/DriveFoldersGrid";
import { formatDriveSessionMediaFolderName } from "#/domain/drive/folder-names";
import { getBookingStartTimestamp } from "#/domain/booking/editor-due";

export function EditorDriveFoldersDialog({
	session,
	open,
	onOpenChange
}: {
	session: EditorSession;
	open: boolean;
	onOpenChange: (open: boolean) => void;
}) {
	const folders = session.driveFolders;
	const sessionStartAt = getBookingStartTimestamp(session.date, session.time);
	const clientName = session.name.trim();
	const accountName = session.accountName.trim();

	const clientLabel =
		accountName && accountName !== clientName ? `${clientName} · ${accountName}` : clientName;

	return (
		<Dialog
			open={open}
			onOpenChange={onOpenChange}>
			<DialogContent className="sm:max-w-xl">
				<DialogHeader>
					<DialogTitle>Google Drive folders</DialogTitle>
					<DialogDescription>Use these folders for {clientLabel}.</DialogDescription>
				</DialogHeader>
				{folders === null ? (
					<p className="text-sm text-muted-foreground">
						Folder access is still being prepared. Ask an admin to retry permissions setup if it
						does not appear soon.
					</p>
				) : (
					<DriveFoldersGrid
						folders={[
							{
								id: "raw-media",
								label: formatDriveSessionMediaFolderName("Raw Media", sessionStartAt),
								description: DRIVE_FOLDER_DESCRIPTIONS.rawMedia,
								target: { kind: "link", url: folders.rawMedia.url }
							},
							{
								id: "assets",
								label: "_Assets",
								description: DRIVE_FOLDER_DESCRIPTIONS.assets,
								target: { kind: "link", url: folders.assets.url }
							},
							{
								id: "deliverables",
								label: formatDriveSessionMediaFolderName("Deliverables", sessionStartAt),
								description: DRIVE_FOLDER_DESCRIPTIONS.deliverables,
								target: { kind: "link", url: folders.deliverables.url }
							}
						]}
					/>
				)}
				<DialogFooter>
					<Button
						type="button"
						variant="outline"
						onClick={() => onOpenChange(false)}>
						Close
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
