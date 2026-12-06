import { LoaderCircle } from "lucide-react";

import { Button } from "#/components/ui/button";
import { Modal } from "#studio/components/Modal";

export function PackageUnscheduleConfirmation({
	isSubmitting,
	dateSummary,
	onConfirm,
	onClose
}: {
	isSubmitting: boolean;
	dateSummary: string;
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
					Unschedule {dateSummary}?
				</span>
			}
			closeLabel="Close dialog"
			preventClose={isSubmitting}
			className="gap-4 px-6 py-4 sm:px-8"
			footer={
				<div className="mt-4 flex w-full flex-col-reverse gap-2 sm:flex-row">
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
						variant="destructive"
						className="flex-1"
						disabled={isSubmitting}
						onClick={onConfirm}>
						{isSubmitting ? <LoaderCircle className="size-4 animate-spin" /> : null}
						{isSubmitting ? "Unscheduling" : "Unschedule"}
					</Button>
				</div>
			}>
			<div className="space-y-3 text-center">
				<p className="leading-6 text-balance text-muted-foreground">
					This will remove this session from the calendar. You can pick a new date again later.
				</p>
			</div>
		</Modal>
	);
}
