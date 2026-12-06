import { useState } from "react";
import { useMutation } from "convex/react";
import { LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { api } from "#convex/_generated/api";
import { Button } from "#/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle
} from "#/components/ui/dialog";
import { exhaustiveCheck, tryCatch } from "#/lib/result";
import type { SessionRecord } from "#studio/features/admin/lib/admin-sessions";
import { copyText } from "#studio/features/admin/lib/clipboard";

type SessionRescheduleLinkDialogProps = { session: SessionRecord; onClose: () => void };

export function SessionRescheduleLinkDialog({
	session,
	onClose
}: SessionRescheduleLinkDialogProps) {
	const createAdminRescheduleLink = useMutation(api.sessions.reschedule.createAdminRescheduleLink);
	const [isGenerating, setIsGenerating] = useState(false);
	const [generatedUrl, setGeneratedUrl] = useState<string | null>(null);

	async function handleGenerateRescheduleLink() {
		setIsGenerating(true);

		const [error, result] = await tryCatch(createAdminRescheduleLink({ bookingId: session._id }));

		if (error !== null) {
			const reason = error.reason;

			switch (reason) {
				case "NOT_AUTHENTICATED":
					toast.error("You are not signed in.");
					break;
				case "NOT_AUTHORIZED":
					toast.error("You do not have access to create reschedule links.");
					break;
				case "BOOKING_NOT_FOUND":
					toast.error("That session no longer exists.");
					break;
				case "BOOKING_NOT_RESCHEDULABLE":
					toast.error("This session cannot be rescheduled online.");
					break;
				case "RESCHEDULE_LINK_EXPIRED":
					toast.error("This session is in the past, so a reschedule link cannot be created.");
					break;
				case "UNEXPECTED_ERROR":
					toast.error("Something went wrong while creating the reschedule link.");
					break;
				default:
					exhaustiveCheck(reason);
			}

			setIsGenerating(false);

			return;
		}

		setGeneratedUrl(result.rescheduleUrl);
		void copyText(result.rescheduleUrl, "reschedule link", "Reschedule link created and copied.");
		setIsGenerating(false);
	}

	function handleCopyRescheduleLink() {
		if (!generatedUrl) {
			return;
		}

		void copyText(generatedUrl, "reschedule link", "Reschedule link copied.");
	}

	return (
		<Dialog
			open
			onOpenChange={(open) => {
				if (!open) onClose();
			}}>
			<DialogContent className="sm:max-w-md">
				<DialogHeader>
					<DialogTitle>Generate reschedule link?</DialogTitle>
					<DialogDescription>
						This will create a new reschedule link for {session.name}. Any existing active
						reschedule link they have will stop working.
					</DialogDescription>
				</DialogHeader>
				{generatedUrl ? (
					<div className="flex flex-col gap-2 rounded-md bg-muted p-3 text-sm">
						<span className="font-medium">New reschedule link</span>
						<a
							href={generatedUrl}
							target="_blank"
							rel="noreferrer"
							className="break-all text-muted-foreground underline underline-offset-4">
							{generatedUrl}
						</a>
					</div>
				) : null}
				<DialogFooter>
					<Button
						type="button"
						variant="outline"
						onClick={onClose}>
						{generatedUrl ? "Close" : "Cancel"}
					</Button>
					{generatedUrl ? (
						<Button
							type="button"
							onClick={handleCopyRescheduleLink}>
							Copy link
						</Button>
					) : (
						<Button
							type="button"
							disabled={isGenerating}
							onClick={() => {
								void handleGenerateRescheduleLink();
							}}>
							{isGenerating ? <LoaderCircle className="size-4 animate-spin" /> : null}
							{isGenerating ? "Generating" : "Generate link"}
						</Button>
					)}
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
