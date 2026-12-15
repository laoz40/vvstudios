import { useState } from "react";
import { toast } from "sonner";
import BrandGoogleDriveIcon from "#/components/ui/brand-google-drive-icon";
import BrandStripeIcon from "#/components/ui/brand-stripe-icon";
import { Button } from "#/components/ui/button";
import ClockIcon from "#/components/ui/clock-icon";
import DotsHorizontalIcon from "#/components/ui/dots-horizontal-icon";
import DownloadIcon from "#/components/ui/download-icon";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuGroup,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuSub,
	DropdownMenuSubContent,
	DropdownMenuSubTrigger,
	DropdownMenuTrigger
} from "#/components/ui/dropdown-menu";
import MailFilledIcon from "#/components/ui/mail-filled-icon";
import PenIcon from "#/components/ui/pen-icon";
import PhoneVolume from "#/components/ui/phone-volume";
import {
	EditorAssignmentConfirmation,
	EditorSelect
} from "#studio/features/admin/components/SessionEditorAssignment";
import type { ActiveEditor } from "#studio/features/admin/lib/admin-session-modal-store";
import { getBookingStartTimestamp, getEditorEditDueAt } from "#/domain/booking/editor-due";
import { getSydneyDateValue } from "#studio/lib/bookingdatetime";
import Stack3Icon from "#/components/ui/stack-3-icon";
import { Tabs, TabsList, TabsTrigger } from "#/components/ui/tabs";
import TrashIcon from "#/components/ui/trash-icon";
import { cn } from "#/lib/utils";
import { copyText } from "#studio/features/admin/lib/clipboard";
import { AdminDropdownReceiptRow } from "#studio/features/admin/components/AdminDropdownReceiptRow";
import {
	deliverableStatusIconMap,
	deliverableStatusLabelMap,
	deliverableStatusTabClassNameMap,
	deliverableStatusTabLabelMap,
	getDeliverableStatusOptions
} from "#studio/features/sessions/lib/edit-status-display";
import { MockActionDialogs } from "#studio/features/handbook/components/AdminHandbookActionDialogs";
import type { MockAdminSession } from "#studio/features/handbook/components/AdminHandbookRowParts";

const mockEditors: ActiveEditor[] = [
	{
		tokenIdentifier: "Sam",
		displayName: "Sam",
		email: "sam@example.com",
		totalEdits: 38,
		workStatus: "editing"
	},
	{
		tokenIdentifier: "Maya",
		displayName: "Maya",
		email: "maya@example.com",
		totalEdits: 4,
		workStatus: "assigned"
	}
];

export function MockSessionActionsMenu({
	session,
	onSearch,
	onUpdateSession,
	archiveOnly = false
}: {
	session: MockAdminSession;
	onSearch: (query: string) => void;
	onUpdateSession: (id: string, patch: Partial<MockAdminSession>) => void;
	archiveOnly?: boolean;
}) {
	const [rescheduleOpen, setRescheduleOpen] = useState(false);
	const [deliverEmailOpen, setDeliverEmailOpen] = useState(false);
	const [stripeBillingOpen, setStripeBillingOpen] = useState(false);
	const [archiveConfirmOpen, setArchiveConfirmOpen] = useState(false);

	const [menuOpen, setMenuOpen] = useState(false);

	const [pendingAssignment, setPendingAssignment] = useState<{
		editor: ActiveEditor | null;
	} | null>(null);

	const isPackageSession = session.packageLabel !== null;

	const needsArchiveConfirm =
		!session.archived && session.editor.length > 0 && session.deliverableStatus !== "completed";

	function updateDeliverableStatus(option: MockAdminSession["deliverableStatus"]) {
		if (option === "completed") {
			setDeliverEmailOpen(true);

			return;
		}

		onUpdateSession(session.id, { deliverableStatus: option });
		toast.success(`Deliverables set to ${deliverableStatusLabelMap[option]}.`);
	}

	function toggleArchive() {
		if (needsArchiveConfirm) {
			setArchiveConfirmOpen(true);

			return;
		}

		onUpdateSession(session.id, { archived: !session.archived });
		toast.success(session.archived ? "Session unarchived." : "Session archived.");
	}

	return (
		<>
			<DropdownMenu
				modal={false}
				open={menuOpen}
				onOpenChange={setMenuOpen}>
				<DropdownMenuTrigger asChild>
					<Button
						type="button"
						variant="ghost"
						size="icon-sm"
						className="touch-manipulation"
						aria-label={`Open session actions for ${session.name}`}>
						<DotsHorizontalIcon aria-hidden />
					</Button>
				</DropdownMenuTrigger>
				<DropdownMenuContent
					align="end"
					className={archiveOnly ? "w-52 touch-manipulation" : "w-86 touch-manipulation"}>
					{!archiveOnly && (
						<>
							<DropdownMenuGroup>
								<div className="flex items-center gap-2 px-2 py-1">
									<button
										type="button"
										aria-label="Email customer"
										title="Email customer"
										onClick={() => toast.info(`Opens email to ${session.email}`)}
										className="flex size-8 cursor-pointer items-center justify-center rounded-sm text-muted-foreground hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
										<MailFilledIcon
											size={20}
											aria-hidden
										/>
									</button>
									<button
										type="button"
										aria-label="Call customer"
										title="Call customer"
										onClick={() => toast.info(`Calls ${session.phone}`)}
										className="flex size-8 cursor-pointer items-center justify-center rounded-sm text-muted-foreground hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
										<PhoneVolume
											size={20}
											aria-hidden
										/>
									</button>
								</div>
							</DropdownMenuGroup>
							<DropdownMenuSeparator />
							<DropdownMenuLabel className="pb-1 text-sm text-muted-foreground">
								Deliverables
							</DropdownMenuLabel>
							<div className="px-2 pb-2">
								<Tabs value={session.deliverableStatus}>
									<TabsList className="h-auto w-full gap-0 bg-background/60 p-0.5">
										{getDeliverableStatusOptions(session.addons).map((option) => {
											const Icon = deliverableStatusIconMap[option];

											const label =
												option === session.deliverableStatus
													? deliverableStatusLabelMap[option]
													: deliverableStatusTabLabelMap[option];

											return (
												<TabsTrigger
													key={option}
													value={option}
													className={cn(
														deliverableStatusTabClassNameMap[option],
														"h-7 gap-1 px-1.5 py-0 data-[state=active]:shadow-none"
													)}
													onClick={() => updateDeliverableStatus(option)}>
													<Icon aria-hidden />
													{label}
												</TabsTrigger>
											);
										})}
									</TabsList>
								</Tabs>
							</div>
							<div className="flex flex-col gap-2 px-2 pb-2">
								<EditorSelect
									activeEditors={mockEditors}
									isLoadingEditors={false}
									isEditorListUnavailable={false}
									session={{
										name: session.name,
										assignedEditorTokenIdentifier: session.editor || undefined
									}}
									onSelect={(editor) => {
										setMenuOpen(false);
										setPendingAssignment({
											editor:
												mockEditors.find((option) => option.tokenIdentifier === editor) ?? null
										});
									}}
								/>
							</div>
							<DropdownMenuSeparator />
							<DropdownMenuSub>
								<DropdownMenuSubTrigger>
									<DotsHorizontalIcon aria-hidden />
									Other
								</DropdownMenuSubTrigger>
								<DropdownMenuSubContent className="w-80 touch-manipulation">
									<AdminDropdownReceiptRow
										copyLabel="receipt number"
										value={session.receipt}
										onSearch={onSearch}
									/>
									<DropdownMenuItem
										onSelect={() =>
											void copyText(
												`demo_booking_${session.id}`,
												"database ID",
												"Database ID copied"
											)
										}>
										<Stack3Icon
											size={16}
											aria-hidden
										/>
										Copy database ID
									</DropdownMenuItem>
									<DropdownMenuItem
										onSelect={() =>
											void copyText(
												"pi_3Qx8kL2eZvKYlo2C",
												"Stripe payment ID",
												"Stripe payment ID copied"
											)
										}>
										<BrandStripeIcon
											size={16}
											aria-hidden
										/>
										Copy Stripe payment ID
									</DropdownMenuItem>
									{!isPackageSession ? (
										<>
											<DropdownMenuSeparator />
											<DropdownMenuItem
												onSelect={() => toast.success(`Receipt re-sent to ${session.email}.`)}>
												<MailFilledIcon
													size={16}
													aria-hidden
												/>
												Resend receipt
											</DropdownMenuItem>
											<DropdownMenuItem
												onSelect={() => toast.success(`Downloaded ${session.receipt}.pdf.`)}>
												<DownloadIcon
													size={16}
													aria-hidden
												/>
												Download receipt
											</DropdownMenuItem>
											{session.invoiceAmount ? (
												<DropdownMenuItem onSelect={() => setStripeBillingOpen(true)}>
													<BrandStripeIcon
														size={16}
														aria-hidden
													/>
													Stripe billing
												</DropdownMenuItem>
											) : null}
										</>
									) : null}
									{isPackageSession && session.invoiceAmount ? (
										<DropdownMenuItem onSelect={() => setStripeBillingOpen(true)}>
											<BrandStripeIcon
												size={16}
												aria-hidden
											/>
											View package Stripe invoices
										</DropdownMenuItem>
									) : null}
									<DropdownMenuSeparator />
									<DropdownMenuItem
										className="hover:text-green data-[highlighted]:text-green"
										disabled={session.deliverableStatus === "completed"}
										onSelect={() => {
											onUpdateSession(session.id, { deliverableStatus: "completed" });
											toast.success("Deliverables marked as sent without emailing client.");
										}}>
										<MailFilledIcon
											size={16}
											aria-hidden
										/>
										Set deliverables status to sent
									</DropdownMenuItem>
									<DropdownMenuItem onSelect={() => setRescheduleOpen(true)}>
										<ClockIcon
											size={16}
											aria-hidden
										/>
										Generate reschedule link
									</DropdownMenuItem>
								</DropdownMenuSubContent>
							</DropdownMenuSub>
							<DropdownMenuSeparator />
							<DropdownMenuItem onSelect={() => toast.info("Opens Google Drive folders.")}>
								<BrandGoogleDriveIcon
									size={16}
									aria-hidden
								/>
								Google Drive folders
							</DropdownMenuItem>
							<DropdownMenuItem
								className="hover:text-destructive data-[highlighted]:text-destructive"
								onSelect={() => toast.info("Opens Edit session.")}>
								<PenIcon
									size={16}
									aria-hidden
								/>
								Edit session
							</DropdownMenuItem>
							<DropdownMenuItem
								className="hover:text-destructive data-[highlighted]:text-destructive"
								onSelect={() => toast.info("Opens Cancel booking confirmation.")}>
								<TrashIcon
									size={16}
									aria-hidden
								/>
								Cancel booking
							</DropdownMenuItem>
						</>
					)}
					<DropdownMenuItem onSelect={toggleArchive}>
						<Stack3Icon
							size={16}
							aria-hidden
						/>
						{session.archived ? "Unarchive session" : "Archive session"}
					</DropdownMenuItem>
				</DropdownMenuContent>
			</DropdownMenu>

			{pendingAssignment && (
				<EditorAssignmentConfirmation
					sessionId={`handbook-${session.id}`}
					initialDueDate={
						session.editorDueDate ??
						getSydneyDateValue(getEditorEditDueAt(getBookingStartTimestamp(session.date, "12:00")))
					}
					isReassignment={Boolean(session.editor)}
					assignedEditor={mockEditors.find((editor) => editor.tokenIdentifier === session.editor)}
					nextEditor={pendingAssignment.editor}
					onClose={() => setPendingAssignment(null)}
					onConfirm={(editorDueDate, brief) => {
						const editor = pendingAssignment.editor?.tokenIdentifier ?? "";
						onUpdateSession(session.id, {
							editor,
							editorDueDate: editor ? editorDueDate : undefined,
							messages:
								editor && brief.trim()
									? [
											...(session.messages ?? []),
											{
												isOwn: true,
												isUnread: false,
												sequence: (session.messages?.length ?? 0) + 1,
												role: "admin",
												sender: "Lee",
												text: brief.trim(),
												sentAt: Temporal.Now.instant().epochMilliseconds
											}
										]
									: session.messages
						});
						setPendingAssignment(null);
						toast.success(editor ? "Editor assigned." : "Editor unassigned.");
					}}
				/>
			)}

			<MockActionDialogs
				session={session}
				rescheduleOpen={rescheduleOpen}
				onRescheduleOpenChange={setRescheduleOpen}
				deliverEmailOpen={deliverEmailOpen}
				onDeliverEmailOpenChange={setDeliverEmailOpen}
				stripeBillingOpen={stripeBillingOpen}
				onStripeBillingOpenChange={setStripeBillingOpen}
				archiveConfirmOpen={archiveConfirmOpen}
				onArchiveConfirmOpenChange={setArchiveConfirmOpen}
				onUpdateSession={onUpdateSession}
			/>
		</>
	);
}
