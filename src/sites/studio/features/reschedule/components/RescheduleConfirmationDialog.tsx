import { LoaderCircle } from "lucide-react";

import { Button } from "#/components/ui/button";
import { Modal } from "#studio/components/Modal";

export function RescheduleConfirmationDialog({
	isSubmitting,
	dateSummary,
	timeSummary,
	onConfirm,
	onClose
}: {
	isSubmitting: boolean;
	dateSummary: string;
	timeSummary: string;
	onConfirm: () => void;
	onClose: () => void;
}) {
	return (
		<Modal
			open
			onOpenChange={(open) => {
				if (!open && !isSubmitting) {
					onClose();
				}
			}}
			title={
				<span className="block text-center text-lg font-medium text-muted-foreground">
					Selected Session
				</span>
			}
			closeLabel="Close dialog"
			preventClose={isSubmitting}
			className="gap-4 px-6 py-4 sm:px-8"
			footer={
				<div className="flex w-full flex-col-reverse gap-2 sm:flex-row">
					<Button
						type="button"
						variant="secondary"
						className="flex-1"
						disabled={isSubmitting}
						onClick={onClose}>
						Cancel
					</Button>
					<Button
						type="button"
						className="flex-1"
						disabled={isSubmitting}
						onClick={onConfirm}>
						{isSubmitting ? <LoaderCircle className="size-4 animate-spin" /> : null}
						{isSubmitting ? "Updating" : "Update Booking"}
					</Button>
				</div>
			}>
			<div className="space-y-2 text-center">
				<p className="text-3xl font-semibold tracking-tight text-foreground">{dateSummary}</p>
				<p className="text-xl font-medium">{timeSummary}</p>
			</div>
		</Modal>
	);
}
