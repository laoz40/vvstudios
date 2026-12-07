import {
	adminTableActionsCellClassName,
	adminTableActionsColumnClassName,
	adminTableRowClassName
} from "#studio/features/admin/lib/admin-table-styles";
import { InfiniteScrollSentinel } from "#studio/components/InfiniteScrollSentinel";
import { useState } from "react";
import {
	CheckIcon,
	LoaderCircleIcon,
	MoreHorizontalIcon,
	NotebookPenIcon,
	ShieldCheckIcon,
	UserRoundPlusIcon,
	UserRoundXIcon
} from "lucide-react";
import { useMutation } from "convex/react";
import { toast } from "sonner";
import { exhaustiveCheck, tryCatch, type UnexpectedError } from "#/lib/result";
import { cn } from "#/lib/utils";
import { Badge } from "#/components/ui/badge";
import UserPlusIcon from "#/components/ui/user-plus-icon";
import { AnimatedIconButton } from "#/components/AnimatedIconButton";
import { Button } from "#/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuGroup,
	DropdownMenuItem,
	DropdownMenuTrigger
} from "#/components/ui/dropdown-menu";
import { Switch } from "#/components/ui/switch";
import { TableCell, TableRow } from "#/components/ui/table";
import { FixedDataTable } from "#studio/components/FixedDataTable";
import { api } from "#convex/_generated/api";
import { AdminTableLoadingRow } from "#studio/features/admin/components/AdminDashboardTableUtils";
import { ContractorJobsDialog } from "#studio/features/admin/components/ContractorJobsDialog";
import { EditorNotesDialog } from "#studio/features/admin/components/EditorNotesDialog";
import { InviteUserDialog } from "#studio/features/admin/components/InviteUserDialog";
import { PrivacySensitiveText } from "#studio/features/admin/components/PrivacySensitiveText";
import {
	editorWorkStatusBadgeClassNames,
	editorWorkStatusLabels,
	formatLastAssignedAt,
	getEditorAccessErrorMessage,
	type AdminEditorProfile,
	type ManagedEditor
} from "#studio/features/admin/lib/editor-management";

const columns = [
	{ key: "status", colClassName: "w-20/246 md:w-12/218", header: "Work status" },
	{ key: "name", colClassName: "w-40/246 md:w-32/218", header: "Name" },
	{ key: "email", colClassName: "w-54/246 md:w-42/218", header: "Email" },
	{
		key: "active",
		colClassName: "w-24/246 md:w-24/218",
		header: "Active jobs",
		headerClassName: "font-bold"
	},
	{ key: "total", colClassName: "w-20/246 md:w-20/218", header: "Total jobs" },
	{ key: "assigned", colClassName: "w-24/246 md:w-24/218", header: "Last assigned" },
	{ key: "notes", colClassName: "w-64/246 md:w-64/218", header: "Notes" },
	{ key: "actions", colClassName: adminTableActionsColumnClassName, header: null }
];

type ContractorsTableProps = {
	adminEditorProfile: AdminEditorProfile | null;
	editors: ManagedEditor[];
	isLoadingContractors: boolean;
	showRetired: boolean;
	onShowRetiredChange: (showRetired: boolean) => void;
	canLoadMore: boolean;
	isLoadingMore: boolean;
	onLoadMore: () => void;
};

type ContractorDialog =
	| { kind: "none" }
	| { kind: "jobs"; editorToken: string }
	| { kind: "notes"; editorToken: string }
	| { kind: "invite" };

type EnrollAdminAsEditorError =
	| { reason: "EDITOR_PROFILE_INACTIVE" }
	| { reason: "NOT_AUTHENTICATED" }
	| { reason: "NOT_AUTHORIZED" }
	| UnexpectedError;

function showEnrollAdminAsEditorError(error: EnrollAdminAsEditorError) {
	const reason = error.reason;

	switch (reason) {
		case "EDITOR_PROFILE_INACTIVE":
			toast.error("Your editor profile is retired. Reactivate it from the contractors table.");

			return;
		case "NOT_AUTHENTICATED":
			toast.error("Your session has expired. Sign in again.");

			return;
		case "NOT_AUTHORIZED":
			toast.error("Only admins can enroll as editors.");

			return;
		case "UNEXPECTED_ERROR":
			toast.error("Unable to enroll as an editor.");

			return;
		default:
			exhaustiveCheck(reason);
	}
}

function ContractorName({ editor }: { editor: ManagedEditor }) {
	return (
		<div className="flex items-center gap-1.5">
			<PrivacySensitiveText
				rowId={editor.tokenIdentifier}
				value={editor.displayName || "Unnamed contractor"}
				label="contractor name"
				copyable={false}>
				{editor.displayName || "Unnamed contractor"}
			</PrivacySensitiveText>
			{editor.canSendDeliverables ? (
				<ShieldCheckIcon
					className="size-4 shrink-0 text-primary"
					role="img"
					aria-label="Client sending enabled"
				/>
			) : null}
		</div>
	);
}

export function ContractorsTable({
	adminEditorProfile,
	editors,
	isLoadingContractors,
	showRetired,
	onShowRetiredChange,
	canLoadMore,
	isLoadingMore,
	onLoadMore
}: ContractorsTableProps) {
	const enrollAdminAsEditor = useMutation(api.shared.auth.enrollAdminAsEditor);
	const updateContractorAccess = useMutation(api.contractors.admin.updateContractorAccess);

	const updateDeliveryPermission = useMutation(
		api.contractors.admin.updateContractorDeliveryPermission
	);

	const [openActionsEditorToken, setOpenActionsEditorToken] = useState<string | null>(null);

	const [updatingEditor, setUpdatingEditor] = useState<{
		tokenIdentifier: string;
		action: "access" | "delivery";
	} | null>(null);

	const [isEnrolling, setIsEnrolling] = useState(false);
	const [dialog, setDialog] = useState<ContractorDialog>({ kind: "none" });

	const dialogEditor =
		"editorToken" in dialog
			? editors.find((editor) => editor.tokenIdentifier === dialog.editorToken)
			: undefined;

	function onDialogOpenChange(open: boolean) {
		if (!open) setDialog({ kind: "none" });
	}

	function renderDialog() {
		switch (dialog.kind) {
			case "none":
				return null;
			case "jobs":
				return dialogEditor ? (
					<ContractorJobsDialog
						editor={dialogEditor}
						open
						onOpenChange={onDialogOpenChange}
					/>
				) : null;
			case "notes":
				return dialogEditor ? (
					<EditorNotesDialog
						editor={dialogEditor}
						open
						onOpenChange={onDialogOpenChange}
					/>
				) : null;
			case "invite":
				return (
					<InviteUserDialog
						open
						onOpenChange={onDialogOpenChange}
					/>
				);
			default:
				return exhaustiveCheck(dialog);
		}
	}

	async function handleEnrollAsEditor() {
		setIsEnrolling(true);
		const [error] = await tryCatch(enrollAdminAsEditor({}));
		setIsEnrolling(false);

		if (error !== null) {
			showEnrollAdminAsEditorError(error);

			return;
		}

		toast.success("You can now assign yourself to edit sessions.");
	}

	async function handleAccessChange(editor: ManagedEditor) {
		setUpdatingEditor({ tokenIdentifier: editor.tokenIdentifier, action: "access" });

		const [error] = await tryCatch(
			updateContractorAccess({
				tokenIdentifier: editor.tokenIdentifier,
				isActive: !editor.isActive
			})
		);

		setUpdatingEditor(null);
		setOpenActionsEditorToken(null);

		if (error !== null) {
			toast.error(getEditorAccessErrorMessage(error.reason));

			return;
		}

		toast.success(editor.isActive ? "Contractor retired" : "Contractor reactivated");
	}

	async function handleDeliveryPermissionChange(editor: ManagedEditor, checked: boolean) {
		setUpdatingEditor({ tokenIdentifier: editor.tokenIdentifier, action: "delivery" });

		const [error] = await tryCatch(
			updateDeliveryPermission({
				tokenIdentifier: editor.tokenIdentifier,
				canSendDeliverables: checked
			})
		);

		setUpdatingEditor(null);
		setOpenActionsEditorToken(null);

		if (error !== null) {
			toast.error(getEditorAccessErrorMessage(error.reason));

			return;
		}

		toast.success(checked ? "Client delivery enabled" : "Client delivery disabled");
	}

	let emptyContractorRows = (
		<TableRow>
			<TableCell
				colSpan={columns.length}
				className="h-24 text-center text-muted-foreground">
				No contractors to show.
			</TableCell>
		</TableRow>
	);

	if (isLoadingContractors) {
		emptyContractorRows = (
			<AdminTableLoadingRow
				colSpan={columns.length}
				label="Loading contractors"
			/>
		);
	}

	return (
		<>
			<section className="flex flex-col gap-4">
				<div className="flex items-center justify-between gap-4">
					<div className="flex flex-wrap items-center gap-2">
						<AnimatedIconButton
							variant="outline"
							icon={UserPlusIcon}
							iconPosition="before"
							iconProps={{ size: 16, "aria-hidden": true }}
							onClick={() => setDialog({ kind: "invite" })}>
							<button type="button">Invite editor</button>
						</AnimatedIconButton>
						{adminEditorProfile === null ? (
							<Button
								variant="outline"
								disabled={isEnrolling}
								onClick={() => void handleEnrollAsEditor()}>
								{isEnrolling ? (
									<>
										<LoaderCircleIcon className="animate-spin" />
										Enrolling
									</>
								) : (
									<>
										<UserRoundPlusIcon />
										Add yourself as editor
									</>
								)}
							</Button>
						) : null}
					</div>
					<div className="flex items-center justify-end gap-2">
						<label
							htmlFor="show-retired-contractors"
							className="text-sm text-muted-foreground">
							Show retired
						</label>
						<Switch
							id="show-retired-contractors"
							checked={showRetired}
							onCheckedChange={onShowRetiredChange}
						/>
					</div>
				</div>

				<div className="overflow-x-auto border-y">
					<FixedDataTable
						minWidthClassName="min-w-5xl"
						columns={columns}>
						{editors.length > 0
							? editors.map((editor) => {
									const isUpdatingThisEditor =
										updatingEditor?.tokenIdentifier === editor.tokenIdentifier;

									const isUpdatingDelivery =
										isUpdatingThisEditor && updatingEditor.action === "delivery";

									let deliveryActionLabel = editor.canSendDeliverables
										? "Disable client sending"
										: "Enable client sending";

									let deliveryActionIcon = <ShieldCheckIcon />;

									if (isUpdatingDelivery) {
										deliveryActionIcon = <LoaderCircleIcon className="animate-spin" />;
										deliveryActionLabel = "Updating";
									}

									let accessActionIcon = editor.isActive ? <UserRoundXIcon /> : <CheckIcon />;

									let accessActionLabel = editor.isActive
										? "Retire contractor"
										: "Reactivate contractor";

									if (isUpdatingThisEditor && updatingEditor.action === "access") {
										accessActionIcon = <LoaderCircleIcon className="animate-spin" />;
										accessActionLabel = editor.isActive ? "Retiring" : "Reactivating";
									}

									return (
										<TableRow
											key={editor.tokenIdentifier}
											className={adminTableRowClassName}>
											<TableCell>
												<Badge className={editorWorkStatusBadgeClassNames[editor.workStatus]}>
													{editorWorkStatusLabels[editor.workStatus]}
												</Badge>
											</TableCell>
											<TableCell className="font-medium">
												<ContractorName editor={editor} />
											</TableCell>
											<TableCell>
												<PrivacySensitiveText
													rowId={editor.tokenIdentifier}
													className="block max-w-full"
													value={editor.email}
													label="email"
													copyable={false}>
													<span className="block truncate">{editor.email}</span>
												</PrivacySensitiveText>
											</TableCell>
											<TableCell>
												<Button
													variant="ghost"
													size="sm"
													className={cn(
														"font-bold",
														editor.activeJobs > 0 ? "text-primary" : "text-foreground"
													)}
													aria-label="View contractor active jobs"
													onClick={() =>
														setDialog({ kind: "jobs", editorToken: editor.tokenIdentifier })
													}>
													{editor.activeJobs}
												</Button>
											</TableCell>
											<TableCell>{editor.totalEdits}</TableCell>
											<TableCell>{formatLastAssignedAt(editor.lastAssignedAt)}</TableCell>
											<TableCell
												className="truncate text-muted-foreground select-text"
												title={editor.notes}>
												{editor.notes || "-"}
											</TableCell>
											<TableCell className={adminTableActionsCellClassName}>
												<DropdownMenu
													modal={false}
													open={openActionsEditorToken === editor.tokenIdentifier}
													onOpenChange={(open) => {
														if (isUpdatingThisEditor) return;
														setOpenActionsEditorToken(open ? editor.tokenIdentifier : null);
													}}>
													<DropdownMenuTrigger asChild>
														<Button
															variant="ghost"
															size="icon-sm"
															disabled={updatingEditor !== null}>
															<span className="sr-only">Open contractor actions</span>
															<MoreHorizontalIcon aria-hidden />
														</Button>
													</DropdownMenuTrigger>
													<DropdownMenuContent align="end">
														<DropdownMenuGroup>
															<DropdownMenuItem
																className="cursor-pointer"
																disabled={isUpdatingThisEditor}
																onSelect={(event) => {
																	event.preventDefault();
																	void handleDeliveryPermissionChange(
																		editor,
																		!editor.canSendDeliverables
																	);
																}}>
																{deliveryActionIcon}
																{deliveryActionLabel}
															</DropdownMenuItem>
															<DropdownMenuItem
																className="cursor-pointer"
																disabled={isUpdatingThisEditor}
																onSelect={() =>
																	setDialog({ kind: "notes", editorToken: editor.tokenIdentifier })
																}>
																<NotebookPenIcon />
																Edit notes
															</DropdownMenuItem>
															<DropdownMenuItem
																variant={editor.isActive ? "destructive" : "default"}
																className="cursor-pointer"
																disabled={isUpdatingThisEditor}
																onSelect={(event) => {
																	event.preventDefault();
																	void handleAccessChange(editor);
																}}>
																{accessActionIcon}
																{accessActionLabel}
															</DropdownMenuItem>
														</DropdownMenuGroup>
													</DropdownMenuContent>
												</DropdownMenu>
											</TableCell>
										</TableRow>
									);
								})
							: emptyContractorRows}
					</FixedDataTable>
				</div>
				<InfiniteScrollSentinel
					canLoadMore={canLoadMore}
					isLoadingMore={isLoadingMore}
					onLoadMore={onLoadMore}
				/>
			</section>
			{renderDialog()}
		</>
	);
}
