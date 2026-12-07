import { formatDriveClientHeaderLabel } from "#studio/features/sessions/lib/drive-client-label";
import { Button } from "#/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle
} from "#/components/ui/dialog";
import type { EditorSession } from "#studio/features/sessions/lib/editor-sessions";
import { DriveFoldersGrid } from "#studio/features/sessions/components/DriveFoldersGrid";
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
	const clientLabel = formatDriveClientHeaderLabel(session.name, session.accountName);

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
						sessionStartAt={sessionStartAt}
						targets={{
							rawMedia: { kind: "link", url: folders.rawMedia.url },
							assets: { kind: "link", url: folders.assets.url },
							deliverables: { kind: "link", url: folders.deliverables.url }
						}}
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
