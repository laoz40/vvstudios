import { terms } from "#studio/content/terms";
import { LoaderCircle } from "lucide-react";
import { Button } from "#/components/ui/button";
import { Modal } from "#studio/components/Modal";

const dialogTitle = "Terms & Conditions";

const dialogDescription = "Please review these terms before completing your booking.";

const cancelButtonLabel = "Cancel";

const confirmButtonLabel = "Agree & Book";

export interface TermsDialogProps {
	isSubmitting: boolean;
	onConfirm: () => void;
	open: boolean;
	onOpenChange: (open: boolean) => void;
}

export function TermsDialog({ isSubmitting, onConfirm, open, onOpenChange }: TermsDialogProps) {
	return (
		<Modal
			open={open}
			onOpenChange={(nextOpen) => {
				if (isSubmitting && !nextOpen) {
					return;
				}

				onOpenChange(nextOpen);
			}}
			title={dialogTitle}
			description={dialogDescription}
			closeLabel="Close terms dialog"
			preventClose={isSubmitting}
			size="2xl"
			className="max-h-[calc(100vh-2rem)] overflow-y-auto"
			footer={
				<>
					<Button
						type="button"
						variant="outline"
						className="rounded-lg"
						disabled={isSubmitting}
						onClick={() => {
							onOpenChange(false);
						}}>
						{cancelButtonLabel}
					</Button>
					<Button
						type="button"
						className="rounded-lg"
						disabled={isSubmitting}
						onClick={onConfirm}>
						{isSubmitting ? <LoaderCircle className="size-4 animate-spin" /> : null}
						{isSubmitting ? "Booking..." : confirmButtonLabel}
					</Button>
				</>
			}>
			<div className="space-y-4 rounded-lg border bg-card p-4 text-sm">
				{terms.map((item) => (
					<section
						key={item.title}
						className="space-y-1.5">
						<h3 className="font-semibold text-foreground">{item.title}</h3>
						<p className="leading-6 whitespace-pre-line text-muted-foreground">{item.body}</p>
					</section>
				))}
			</div>
		</Modal>
	);
}
