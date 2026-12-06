import { useAction } from "convex/react";
import { Check, LoaderCircle, X } from "lucide-react";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { api } from "#convex/_generated/api";
import type { Id } from "#convex/_generated/dataModel";
import { Button } from "#/components/ui/button";
import { tryCatch, type Result } from "#/lib/result";
import type { DriveDialogStatus } from "#studio/features/admin/lib/admin-sessions";

type ClientDrivePermissions = NonNullable<DriveDialogStatus["clientDrivePermissions"]>;

type EditorDrivePermissions = NonNullable<DriveDialogStatus["editorDrivePermissions"]>;

type DriveStatusRowVariant = "complete" | "attention" | "waiting";

type DriveStatus = { variant: DriveStatusRowVariant; label: string };

const clientPermissionStatuses = {
	ready: { variant: "complete", label: "Google Drive folders shared with the client" },
	skipped: {
		variant: "complete",
		label: "Client email is not a Google account (folder sharing skipped)"
	},
	failed: {
		variant: "attention",
		label: "Could not share Google Drive folders with the client email"
	},
	incomplete: {
		variant: "attention",
		label: "Client folder sharing did not finish. Retry to run it again"
	}
} satisfies Record<Exclude<ClientDrivePermissions["status"], "not_created">, DriveStatus>;

const clientAssetsEmailStatuses = {
	sent: { variant: "complete", label: "Assets email sent to client" },
	not_applicable: { variant: "complete", label: "Assets email not required for this booking" },
	failed: { variant: "attention", label: "Assets email could not be sent to the client" },
	not_sent: { variant: "attention", label: "Assets email has not been sent to the client yet" },
	pending: { variant: "waiting", label: "Assets email is being sent" }
} satisfies Record<ClientDrivePermissions["assetsEmailStatus"], DriveStatus>;

const editorPermissionStatuses = {
	ready: { variant: "complete", label: "Google Drive folders shared with the editor" },
	revoked: { variant: "complete", label: "Editor Google Drive access revoked" },
	failed: { variant: "attention", label: "Could not share session folders with the editor" },
	pending: {
		variant: "attention",
		label: "Editor has not been given access to the session folders yet"
	}
} satisfies Record<Exclude<EditorDrivePermissions["status"], "not_assigned">, DriveStatus>;

const editorAssignmentEmailStatuses = {
	sent: { variant: "complete", label: "Assignment email sent to editor" },
	failed: { variant: "attention", label: "Assignment email could not be sent to the editor" },
	not_sent: { variant: "attention", label: "Assignment email has not been sent to the editor yet" },
	pending: { variant: "waiting", label: "Assignment email is being sent" }
} satisfies Record<EditorDrivePermissions["assignmentEmailStatus"], DriveStatus>;

function DriveInlineRetryButton({
	run,
	label,
	pendingLabel,
	errorMessage,
	successMessage
}: {
	run: () => Promise<Result<unknown, { reason: string }>>;
	label: string;
	pendingLabel: string;
	errorMessage: string;
	successMessage: string;
}) {
	const [isRunning, setIsRunning] = useState(false);

	async function handleRetry() {
		setIsRunning(true);
		const [error] = await tryCatch(run());
		setIsRunning(false);

		if (error !== null) {
			toast.error(errorMessage);

			return;
		}

		toast.success(successMessage);
	}

	return (
		<Button
			type="button"
			variant="outline"
			size="sm"
			disabled={isRunning}
			onClick={() => void handleRetry()}>
			{isRunning ? (
				<LoaderCircle
					className="animate-spin"
					aria-hidden
				/>
			) : null}
			{isRunning ? pendingLabel : label}
		</Button>
	);
}

function DriveStatusRow({
	variant,
	label,
	retry
}: {
	variant: DriveStatusRowVariant;
	label: string;
	retry?: ReactNode;
}) {
	return (
		<div className="flex items-start justify-between gap-3">
			<div className="flex items-center gap-2">
				{variant === "complete" ? (
					<Check
						className="size-4 text-primary"
						aria-hidden
					/>
				) : null}
				{variant === "attention" ? (
					<X
						className="size-4 text-destructive"
						aria-hidden
					/>
				) : null}
				<span className={variant === "waiting" ? "text-muted-foreground" : undefined}>{label}</span>
			</div>
			{variant === "attention" && retry !== undefined ? retry : null}
		</div>
	);
}

function ClientDrivePermissionRows({
	bookingId,
	clientDrivePermissions
}: {
	bookingId: Id<"bookings">;
	clientDrivePermissions: ClientDrivePermissions;
}) {
	const retryClientDrivePermissions = useAction(
		api.googleCalendar.calendar.retryClientDrivePermissions
	);

	const retryClientAssetsEmail = useAction(api.googleCalendar.calendar.retryClientAssetsEmail);

	const { status, assetsEmailStatus } = clientDrivePermissions;

	if (status === "not_created") return null;

	const permissionsRow = clientPermissionStatuses[status];

	const assetsEmailRow: DriveStatus =
		permissionsRow.variant === "complete"
			? clientAssetsEmailStatuses[assetsEmailStatus]
			: {
					variant: "waiting",
					label: "Assets email will send after client folder permissions are set up"
				};

	return (
		<>
			<DriveStatusRow
				variant={permissionsRow.variant}
				label={permissionsRow.label}
				retry={
					permissionsRow.variant === "attention" ? (
						<DriveInlineRetryButton
							run={() => retryClientDrivePermissions({ bookingId })}
							label="Retry"
							pendingLabel="Retrying"
							errorMessage="Client folder permissions could not be completed."
							successMessage="Client folder permissions updated."
						/>
					) : undefined
				}
			/>
			<DriveStatusRow
				variant={assetsEmailRow.variant}
				label={assetsEmailRow.label}
				retry={
					assetsEmailRow.variant === "attention" ? (
						<DriveInlineRetryButton
							run={() => retryClientAssetsEmail({ bookingId })}
							label="Retry"
							pendingLabel="Sending"
							errorMessage="Assets email could not be sent."
							successMessage="Assets email sent."
						/>
					) : undefined
				}
			/>
		</>
	);
}

function EditorDrivePermissionRows({
	bookingId,
	driveFoldersReady,
	editorDrivePermissions
}: {
	bookingId: Id<"bookings">;
	driveFoldersReady: boolean;
	editorDrivePermissions: EditorDrivePermissions;
}) {
	const retryEditorAccess = useAction(api.drive.drive.retryEditorAccess);
	const retryEditorAssignmentEmail = useAction(api.drive.drive.retryEditorAssignmentEmail);
	const { status, assignmentEmailStatus } = editorDrivePermissions;

	if (status === "not_assigned") return null;

	const permissionsRow: DriveStatus =
		status === "pending" && !driveFoldersReady
			? {
					variant: "waiting",
					label: "Editor access will be set up after the session folders are ready"
				}
			: editorPermissionStatuses[status];

	const assignmentEmailRow: DriveStatus =
		status === "ready"
			? editorAssignmentEmailStatuses[assignmentEmailStatus]
			: {
					variant: "waiting",
					label: "Assignment email will send after editor folder access is set up"
				};

	return (
		<>
			<DriveStatusRow
				variant={permissionsRow.variant}
				label={permissionsRow.label}
				retry={
					permissionsRow.variant === "attention" ? (
						<DriveInlineRetryButton
							run={() => retryEditorAccess({ bookingId })}
							label="Retry"
							pendingLabel="Retrying"
							errorMessage="Editor Google Drive access could not be completed."
							successMessage="Editor access updated."
						/>
					) : undefined
				}
			/>
			{editorDrivePermissions.status !== "revoked" ? (
				<DriveStatusRow
					variant={assignmentEmailRow.variant}
					label={assignmentEmailRow.label}
					retry={
						editorDrivePermissions.status === "ready" &&
						editorDrivePermissions.assignmentEmailStatus === "failed" ? (
							<DriveInlineRetryButton
								run={() => retryEditorAssignmentEmail({ bookingId })}
								label="Retry"
								pendingLabel="Sending"
								errorMessage="Editor assignment email could not be sent."
								successMessage="Assignment email sent."
							/>
						) : undefined
					}
				/>
			) : null}
		</>
	);
}

function PreviousEditorRemovalRow({ bookingId }: { bookingId: Id<"bookings"> }) {
	const retryPreviousEditorRemoval = useAction(api.drive.drive.retryPreviousEditorRemoval);

	return (
		<DriveStatusRow
			variant="attention"
			label="Could not remove the previous editor's access to the session folders"
			retry={
				<DriveInlineRetryButton
					run={() => retryPreviousEditorRemoval({ bookingId })}
					label="Retry"
					pendingLabel="Retrying"
					errorMessage="Previous editor access could not be removed."
					successMessage="Previous editor access removed."
				/>
			}
		/>
	);
}

export function DrivePermissionsDetails({
	bookingId,
	clientDrivePermissions,
	driveFoldersReady,
	editorDrivePermissions,
	previousEditorRemovalFailed
}: {
	bookingId: Id<"bookings">;
	clientDrivePermissions: DriveDialogStatus["clientDrivePermissions"] | undefined;
	driveFoldersReady: boolean;
	editorDrivePermissions: DriveDialogStatus["editorDrivePermissions"] | undefined;
	previousEditorRemovalFailed: DriveDialogStatus["previousEditorRemovalFailed"];
}) {
	const clientDrivePermissionsToShow =
		clientDrivePermissions !== undefined && clientDrivePermissions.status !== "not_created"
			? clientDrivePermissions
			: undefined;

	const editorDrivePermissionsToShow =
		editorDrivePermissions !== undefined && editorDrivePermissions.status !== "not_assigned"
			? editorDrivePermissions
			: undefined;

	if (
		clientDrivePermissionsToShow === undefined &&
		editorDrivePermissionsToShow === undefined &&
		!previousEditorRemovalFailed
	) {
		return null;
	}

	return (
		<div className="flex flex-col gap-2 rounded-md bg-muted p-3 text-sm">
			{clientDrivePermissionsToShow !== undefined ? (
				<ClientDrivePermissionRows
					bookingId={bookingId}
					clientDrivePermissions={clientDrivePermissionsToShow}
				/>
			) : null}
			{editorDrivePermissionsToShow !== undefined ? (
				<EditorDrivePermissionRows
					bookingId={bookingId}
					driveFoldersReady={driveFoldersReady}
					editorDrivePermissions={editorDrivePermissionsToShow}
				/>
			) : null}
			{previousEditorRemovalFailed ? <PreviousEditorRemovalRow bookingId={bookingId} /> : null}
		</div>
	);
}
