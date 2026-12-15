import type { LucideIcon } from "lucide-react";
import { AdminTableInfoPopover } from "#studio/features/admin/components/AdminTableInfoPopover";

interface StatusIconProps {
	className: string;
	icon: LucideIcon;
	label: string;
}

export function StatusIcon({ className, icon: Icon, label }: StatusIconProps) {
	return (
		<AdminTableInfoPopover
			content={label}
			className="inline-flex rounded-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
			<Icon
				aria-hidden
				className={className}
			/>
		</AdminTableInfoPopover>
	);
}
