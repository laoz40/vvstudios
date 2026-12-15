import { useState } from "react";
import { ChevronDown, RotateCcwClock } from "lucide-react";
import DownloadIcon from "#/components/ui/download-icon";
import { DropdownMenuItem } from "#/components/ui/dropdown-menu";
import { cn } from "#/lib/utils";
import { AnimatedDropdownMenuItem } from "#studio/features/admin/components/AnimatedDropdownMenuItem";

interface LegacyInvoicesSubmenuProps {
	downloadLabel: string;
	isDownloadingInvoice: boolean;
	onDownloadInvoice: () => void;
	onOpenCustomInvoices: () => void;
}

export function LegacyInvoicesSubmenu({
	downloadLabel,
	isDownloadingInvoice,
	onDownloadInvoice,
	onOpenCustomInvoices
}: LegacyInvoicesSubmenuProps) {
	const [isOpen, setIsOpen] = useState(false);

	return (
		<>
			<DropdownMenuItem
				onSelect={(event) => {
					event.preventDefault();
					setIsOpen((current) => !current);
				}}>
				<RotateCcwClock
					aria-hidden
					className="size-4 shrink-0 text-muted-foreground"
				/>
				Legacy invoices
				<ChevronDown
					aria-hidden
					className={cn(
						"ml-auto size-4 text-muted-foreground transition-transform",
						isOpen && "rotate-180"
					)}
				/>
			</DropdownMenuItem>
			{isOpen ? (
				<>
					<AnimatedDropdownMenuItem
						inset
						disabled={isDownloadingInvoice}
						onSelect={onDownloadInvoice}
						renderIcon={(iconRef) => (
							<DownloadIcon
								ref={iconRef}
								size={16}
								aria-hidden
								className="shrink-0 text-current"
							/>
						)}>
						{downloadLabel}
					</AnimatedDropdownMenuItem>
					<AnimatedDropdownMenuItem
						inset
						onSelect={onOpenCustomInvoices}
						renderIcon={(iconRef) => (
							<DownloadIcon
								ref={iconRef}
								size={16}
								aria-hidden
								className="shrink-0 text-current"
							/>
						)}>
						Custom invoices
					</AnimatedDropdownMenuItem>
				</>
			) : null}
		</>
	);
}
