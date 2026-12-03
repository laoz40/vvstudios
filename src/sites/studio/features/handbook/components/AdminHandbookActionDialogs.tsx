import { useState } from "react";
import { ExternalLink, FolderOpen } from "lucide-react";
import { toast } from "sonner";
import { Button } from "#/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle
} from "#/components/ui/dialog";
import { Field, FieldLabel } from "#/components/ui/field";
import { Input } from "#/components/ui/input";
import { Label } from "#/components/ui/label";
import { Textarea } from "#/components/ui/textarea";
import { copyText } from "#studio/features/admin/components/AdminDashboardTableUtils";
import type { MockAdminSession } from "#studio/features/handbook/components/AdminHandbookRowParts";

export function MockActionDialogs({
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
