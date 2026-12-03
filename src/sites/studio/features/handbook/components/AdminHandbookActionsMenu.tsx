import { useState } from "react";
import { ExternalLink, FolderOpen } from "lucide-react";
import { toast } from "sonner";
import BrandGoogleDriveIcon from "#/components/ui/brand-google-drive-icon";
import BrandStripeIcon from "#/components/ui/brand-stripe-icon";
import { Button } from "#/components/ui/button";
import ClockIcon from "#/components/ui/clock-icon";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle
} from "#/components/ui/dialog";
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
import { Field, FieldLabel } from "#/components/ui/field";
import { Input } from "#/components/ui/input";
import { Label } from "#/components/ui/label";
import MailFilledIcon from "#/components/ui/mail-filled-icon";
import PenIcon from "#/components/ui/pen-icon";
import PhoneVolume from "#/components/ui/phone-volume";
import {
	Select,
	SelectContent,
	SelectGroup,
	SelectItem,
	SelectTrigger,
	SelectValue
} from "#/components/ui/select";
import Stack3Icon from "#/components/ui/stack-3-icon";
import { Tabs, TabsList, TabsTrigger } from "#/components/ui/tabs";
import { Textarea } from "#/components/ui/textarea";
import TrashIcon from "#/components/ui/trash-icon";
import { cn } from "#/lib/utils";
import { copyText } from "#studio/features/admin/components/AdminDashboardTableUtils";
import { AdminDropdownReceiptRow } from "#studio/features/admin/components/AdminDropdownReceiptRow";
import {
	deliverableStatusIconMap,
	deliverableStatusLabelMap,
	deliverableStatusTabClassNameMap,
	deliverableStatusTabLabelMap,
	EDIT_STATUS_OPTIONS
} from "#studio/features/admin/lib/session-edit-status";
import type { MockAdminSession } from "#studio/features/handbook/components/AdminHandbookRowParts";

function MockActionDialogs({
	session,
	rescheduleOpen,
	onRescheduleOpenChange,
	deliverEmailOpen,
	onDeliverEmailOpenChange,
	stripeBillingOpen,
	onStripeBillingOpenChange,
	archiveConfirmOpen,
	onArchiveConfirmOpenChange,
	onUpdateSession
}: {
	session: MockAdminSession;
	rescheduleOpen: boolean;
	onRescheduleOpenChange: (open: boolean) => void;
	deliverEmailOpen: boolean;
	onDeliverEmailOpenChange: (open: boolean) => void;
	stripeBillingOpen: boolean;
	onStripeBillingOpenChange: (open: boolean) => void;
	archiveConfirmOpen: boolean;
	onArchiveConfirmOpenChange: (open: boolean) => void;
	onUpdateSession: (id: string, patch: Partial<MockAdminSession>) => void;
}) {
	const [generatedLink, setGeneratedLink] = useState<string | null>(null);
	const [deliverNotes, setDeliverNotes] = useState("");
	const [afterSendAction, setAfterSendAction] = useState<"mark_sent" | "keep_editing">("mark_sent");
	const [nextEditDueDate, setNextEditDueDate] = useState("2026-05-19");

	return (
		<>
			<Dialog
				open={rescheduleOpen}
				onOpenChange={(open) => {
					if (!open) setGeneratedLink(null);

					onRescheduleOpenChange(open);
				}}>
				<DialogContent className="sm:max-w-lg">
					<DialogHeader>
						<DialogTitle>Generate reschedule link</DialogTitle>
						<DialogDescription>
							{generatedLink
								? `Share this private link with ${session.name} to reschedule their session.`
								: "Generating a new link will stop any existing active reschedule link from working."}
						</DialogDescription>
					</DialogHeader>
					{generatedLink ? (
						<Input
							readOnly
							value={generatedLink}
						/>
					) : null}
					<DialogFooter>
						<Button
							type="button"
							variant="outline"
							onClick={() => {
								setGeneratedLink(null);
								onRescheduleOpenChange(false);
							}}>
							Close
						</Button>
						{generatedLink ? (
							<Button
								type="button"
								onClick={() => {
									void copyText(generatedLink, "reschedule link", "Reschedule link copied");
									setGeneratedLink(null);
									onRescheduleOpenChange(false);
								}}>
								Copy link
							</Button>
						) : (
							<Button
								type="button"
								onClick={() =>
									setGeneratedLink(
										`https://vvstudios.com.au/reschedule/demo-${session.receipt.toLowerCase()}`
									)
								}>
								Generate link
							</Button>
						)}
					</DialogFooter>
				</DialogContent>
			</Dialog>

			<Dialog
				open={deliverEmailOpen}
				onOpenChange={onDeliverEmailOpenChange}>
				<DialogContent className="sm:max-w-lg">
					<DialogHeader>
						<DialogTitle>Send deliverables email</DialogTitle>
						<DialogDescription>
							Email {session.name} ({session.email}) their Deliverables folder link.
						</DialogDescription>
					</DialogHeader>
					<div className="flex flex-col gap-3">
						<Button
							type="button"
							variant="outline"
							className="justify-start"
							onClick={() => toast.info("Opens Deliverables folder in Google Drive.")}>
							<FolderOpen
								data-icon="inline-start"
								aria-hidden
							/>
							Deliverables (12 May)
							<ExternalLink
								data-icon="inline-end"
								aria-hidden
							/>
						</Button>
						<Field>
							<FieldLabel htmlFor={`handbook-deliver-notes-${session.id}`}>
								Notes to the client (optional)
							</FieldLabel>
							<Textarea
								id={`handbook-deliver-notes-${session.id}`}
								placeholder="Add a note for the customer (optional)..."
								value={deliverNotes}
								onChange={(event) => setDeliverNotes(event.target.value)}
							/>
						</Field>
						<fieldset className="flex flex-col gap-2">
							<legend className="mb-1 text-sm font-medium text-foreground">After sending</legend>
							<div className="flex flex-wrap gap-2">
								<Button
									type="button"
									size="sm"
									variant={afterSendAction === "mark_sent" ? "default" : "outline"}
									onClick={() => setAfterSendAction("mark_sent")}>
									Mark as sent
								</Button>
								<Button
									type="button"
									size="sm"
									variant={afterSendAction === "keep_editing" ? "default" : "outline"}
									onClick={() => setAfterSendAction("keep_editing")}>
									Keep editing another part
								</Button>
							</div>
							{afterSendAction === "keep_editing" ? (
								<div className="flex flex-col gap-1 pt-1">
									<Label
										htmlFor={`handbook-next-due-${session.id}`}
										className="text-xs text-muted-foreground">
										Next deliverable due date
									</Label>
									<Input
										id={`handbook-next-due-${session.id}`}
										type="date"
										value={nextEditDueDate}
										onChange={(event) => setNextEditDueDate(event.target.value)}
									/>
								</div>
							) : null}
						</fieldset>
					</div>
					<DialogFooter>
						<Button
							type="button"
							variant="outline"
							onClick={() => onDeliverEmailOpenChange(false)}>
							Cancel
						</Button>
						<Button
							type="button"
							onClick={() => {
								onUpdateSession(session.id, {
									deliverableStatus: afterSendAction === "mark_sent" ? "completed" : "editing"
								});
								toast.success(`Deliverables email sent to ${session.email}.`);
								onDeliverEmailOpenChange(false);
							}}>
							Send deliverables
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>

			<Dialog
				open={stripeBillingOpen}
				onOpenChange={onStripeBillingOpenChange}>
				<DialogContent className="sm:max-w-lg">
					<DialogHeader>
						<DialogTitle>
							{session.packageLabel ? "Package Stripe invoices" : "Stripe billing"}
						</DialogTitle>
						<DialogDescription>Invoices for {session.name}.</DialogDescription>
					</DialogHeader>
					<div className="flex items-center justify-between gap-3 rounded-md border border-border px-3 py-2.5 text-sm">
						<div className="flex flex-col gap-0.5">
							<span className="font-medium text-foreground">
								{session.packageLabel ? "Package invoice" : "Edit invoice"}
							</span>
							<button
								type="button"
								className="w-fit cursor-pointer font-mono text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
								onClick={() =>
									void copyText(
										"in_1Qx9mR2eZvKYlo2C",
										"Stripe invoice ID",
										"Stripe invoice ID copied"
									)
								}>
								in_1Qx9mR2eZvKYlo2C
							</button>
						</div>
						<div className="flex items-center gap-2">
							<span className="font-medium tabular-nums">{session.invoiceAmount}</span>
							<Button
								type="button"
								variant="outline"
								size="xs"
								onClick={() => toast.info("Opens hosted Stripe invoice page.")}>
								Open
								<ExternalLink aria-hidden />
							</Button>
						</div>
					</div>
					<DialogFooter>
						<Button
							type="button"
							variant="outline"
							onClick={() => onStripeBillingOpenChange(false)}>
							Close
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>

			<Dialog
				open={archiveConfirmOpen}
				onOpenChange={onArchiveConfirmOpenChange}>
				<DialogContent className="sm:max-w-md">
					<DialogHeader>
						<DialogTitle>Archive session?</DialogTitle>
						<DialogDescription>
							{session.editor} is still assigned to {session.name} and deliverables have not been
							sent yet. Archiving moves this session out of Inbox.
						</DialogDescription>
					</DialogHeader>
					<DialogFooter>
						<Button
							type="button"
							variant="outline"
							onClick={() => onArchiveConfirmOpenChange(false)}>
							Cancel
						</Button>
						<Button
							type="button"
							onClick={() => {
								onUpdateSession(session.id, { archived: true });
								toast.success("Session archived.");
								onArchiveConfirmOpenChange(false);
							}}>
							Archive session
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		</>
	);
}

export function MockSessionActionsMenu({
	session,
	onSearch,
	onUpdateSession
}: {
	session: MockAdminSession;
	onSearch: (query: string) => void;
	onUpdateSession: (id: string, patch: Partial<MockAdminSession>) => void;
}) {
	const [rescheduleOpen, setRescheduleOpen] = useState(false);
	const [deliverEmailOpen, setDeliverEmailOpen] = useState(false);
	const [stripeBillingOpen, setStripeBillingOpen] = useState(false);
	const [archiveConfirmOpen, setArchiveConfirmOpen] = useState(false);

	const isPackageSession = session.packageLabel !== null;

	const needsArchiveConfirm =
		!session.archived && session.editor.length > 0 && session.deliverableStatus !== "completed";

	return (
		<>
			<DropdownMenu modal={false}>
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
					className="w-86 touch-manipulation">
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
								{EDIT_STATUS_OPTIONS.map((option) => {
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
											onClick={() => {
												if (option === "completed") {
													setDeliverEmailOpen(true);

													return;
												}

												onUpdateSession(session.id, { deliverableStatus: option });
												toast.success(`Deliverables set to ${deliverableStatusLabelMap[option]}.`);
											}}>
											<Icon aria-hidden />
											{label}
										</TabsTrigger>
									);
								})}
							</TabsList>
						</Tabs>
					</div>
					<div className="flex flex-col gap-2 px-2 pb-2">
						<Select
							value={session.editor}
							onValueChange={(editor) => {
								onUpdateSession(session.id, { editor });
								toast.success(`Assigned ${editor}.`);
							}}>
							<SelectTrigger
								size="sm"
								className="w-full bg-background/60"
								aria-label={`Editor assigned to ${session.name}`}>
								<SelectValue placeholder="No editor assigned" />
							</SelectTrigger>
							<SelectContent className="bg-background">
								<SelectGroup>
									<SelectItem value="Sam">Sam</SelectItem>
									<SelectItem value="Maya">Maya</SelectItem>
								</SelectGroup>
							</SelectContent>
						</Select>
						<Button
							type="button"
							variant="outline"
							size="sm"
							className="w-full bg-background/60"
							onClick={() => toast.info("Opens Admin notes dialog.")}>
							<PenIcon aria-hidden />
							Write admin notes
						</Button>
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
									void copyText(`demo_booking_${session.id}`, "database ID", "Database ID copied")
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
							) : session.invoiceAmount ? (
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
								className="hover:text-green focus:text-green"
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
					<DropdownMenuItem onSelect={() => toast.info("Opens Google Drive folders dialog.")}>
						<BrandGoogleDriveIcon
							size={16}
							aria-hidden
						/>
						Google Drive folders
					</DropdownMenuItem>
					<DropdownMenuItem
						className="hover:text-destructive focus:text-destructive"
						onSelect={() => toast.info("Opens Edit session dialog.")}>
						<PenIcon
							size={16}
							aria-hidden
						/>
						Edit session
					</DropdownMenuItem>
					<DropdownMenuItem
						className="hover:text-destructive focus:text-destructive"
						onSelect={() => toast.info("Opens Cancel booking confirmation.")}>
						<TrashIcon
							size={16}
							aria-hidden
						/>
						Cancel booking
					</DropdownMenuItem>
					<DropdownMenuItem
						onSelect={() => {
							if (needsArchiveConfirm) {
								setArchiveConfirmOpen(true);

								return;
							}

							onUpdateSession(session.id, { archived: !session.archived });
							toast.success(session.archived ? "Session unarchived." : "Session archived.");
						}}>
						<Stack3Icon
							size={16}
							aria-hidden
						/>
						{session.archived ? "Unarchive session" : "Archive session"}
					</DropdownMenuItem>
				</DropdownMenuContent>
			</DropdownMenu>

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
