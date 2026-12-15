import type { BookingAddonQuantities } from "#/domain/booking/addon-quantities";
import { Badge } from "#/components/ui/badge";
import { Tooltip, TooltipContent, TooltipTrigger } from "#/components/ui/tooltip";
import { formatEditingAddonLabel } from "#/domain/booking/addon-quantities";
import {
	dashboardSetupBadgeClassName,
	formatDashboardAddonLabel,
	getDashboardAddonBadgeClassName,
	sortDashboardAddons
} from "#studio/features/sessions/lib/dashboard-addons";
import { cn } from "#/lib/utils";

export function DashboardAddonBadge({
	addon,
	badgeClassName,
	quantities
}: {
	addon: string;
	badgeClassName?: string;
	quantities: BookingAddonQuantities;
}) {
	return (
		<Tooltip>
			<TooltipTrigger asChild>
				<Badge
					variant="outline"
					className={badgeClassName ?? getDashboardAddonBadgeClassName(addon)}>
					{formatDashboardAddonLabel(addon, quantities)}
				</Badge>
			</TooltipTrigger>
			<TooltipContent>{formatEditingAddonLabel(addon, quantities)}</TooltipContent>
		</Tooltip>
	);
}

interface SessionServiceCellProps<TSession extends BookingAddonQuantities> {
	className?: string;
	duration?: string;
	session: TSession & { addons: readonly string[]; service: string };
}

export function SessionServiceCell<TSession extends BookingAddonQuantities>({
	className,
	duration,
	session
}: SessionServiceCellProps<TSession>) {
	return (
		<div className={cn("flex flex-wrap gap-1 whitespace-normal", className)}>
			<Badge
				variant="outline"
				className={dashboardSetupBadgeClassName}>
				{duration ? `${session.service} · ${duration}` : session.service}
			</Badge>
			{sortDashboardAddons(session.addons).map((addon) => (
				<DashboardAddonBadge
					key={addon}
					addon={addon}
					quantities={session}
				/>
			))}
		</div>
	);
}
