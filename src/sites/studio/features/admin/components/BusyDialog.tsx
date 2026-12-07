import type { ComponentProps } from "react";
import { X } from "lucide-react";
import { Button } from "#/components/ui/button";
import { Dialog, DialogClose, DialogContent } from "#/components/ui/dialog";

type BusyDialogProps = Pick<ComponentProps<typeof DialogContent>, "children" | "className"> & {
	closeLabel: string;
	"data-lenis-prevent"?: boolean;
	isBusy: boolean;
	onClose: () => void;
};

export function BusyDialog({
	children,
	className,
	closeLabel,
	isBusy,
	onClose,
	"data-lenis-prevent": preventLenis
}: BusyDialogProps) {
	return (
		<Dialog
			open
			onOpenChange={(nextOpen) => {
				if (!nextOpen && !isBusy) onClose();
			}}>
			<DialogContent
				className={className}
				data-lenis-prevent={preventLenis}
				onInteractOutside={(event) => {
					if (isBusy) event.preventDefault();
				}}
				onEscapeKeyDown={(event) => {
					if (isBusy) event.preventDefault();
				}}>
				<DialogClose asChild>
					<Button
						type="button"
						variant="ghost"
						size="icon-sm"
						className="absolute top-2 right-2"
						aria-label={closeLabel}
						disabled={isBusy}>
						<X />
					</Button>
				</DialogClose>
				{children}
			</DialogContent>
		</Dialog>
	);
}
