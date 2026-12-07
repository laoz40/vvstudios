import type { ReactNode } from "react";
import { LoaderCircle } from "lucide-react";
import { Button } from "#/components/ui/button";
import { DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "#/components/ui/dialog";
import { BusyDialog } from "#studio/features/admin/components/BusyDialog";

type AdminConfirmDialogProps = {
	isBusy: boolean;
	onClose: () => void;
	onConfirm: () => void;
	title: string;
	description: ReactNode;
	closeLabel: string;
	confirmLabel: string;
	busyLabel: string;
	destructive?: boolean;
	children: ReactNode;
};

export function AdminConfirmDialog({
	isBusy,
	onClose,
	onConfirm,
	title,
	description,
	closeLabel,
	confirmLabel,
	busyLabel,
	destructive = false,
	children
}: AdminConfirmDialogProps) {
	return (
		<BusyDialog
			onClose={onClose}
			closeLabel={closeLabel}
			className="sm:max-w-lg"
			isBusy={isBusy}>
			<DialogHeader className="text-left">
				<DialogTitle>{title}</DialogTitle>
				<DialogDescription>{description}</DialogDescription>
			</DialogHeader>
			{children}
			<DialogFooter>
				<Button
					type="button"
					variant="outline"
					onClick={onClose}
					disabled={isBusy}>
					Cancel
				</Button>
				<Button
					type="button"
					variant={destructive ? "destructive" : "default"}
					onClick={onConfirm}
					disabled={isBusy}>
					{isBusy ? <LoaderCircle className="size-4 animate-spin" /> : null}
					{isBusy ? busyLabel : confirmLabel}
				</Button>
			</DialogFooter>
		</BusyDialog>
	);
}
