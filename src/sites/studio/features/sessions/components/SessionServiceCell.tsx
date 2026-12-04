import type { ReactNode } from "react";
import { Badge } from "#/components/ui/badge";
import { Tooltip, TooltipContent, TooltipTrigger } from "#/components/ui/tooltip";
import { formatEditingAddonLabel } from "#/domain/booking/addon-quantities";
import {
	dashboardSetupBadgeClassName,
	formatDashboardAddonLabel,
	getDashboardAddonBadgeClassName,
	sortDashboardAddons,
	type EditingAddonQuantities
} from "#studio/features/booking-form/lib/editing-addon-quantities";
import { cn } from "#/lib/utils";

export function DashboardAddonBadge({
	addon,
	quantities
}: {
	addon: string;
	quantities: EditingAddonQuantities;
}) {
	return (
		<Tooltip>
			<TooltipTrigger asChild>
				<Badge
					variant="outline"
					className={getDashboardAddonBadgeClassName(addon)}>
					{formatDashboardAddonLabel(addon, quantities)}
				</Badge>
			</TooltipTrigger>
			<TooltipContent>{formatEditingAddonLabel(addon, quantities)}</TooltipContent>
		</Tooltip>
	);
}

type SessionServiceCellProps<TSession extends EditingAddonQuantities> = {
	className?: string;
	duration?: string;
	session: TSession & { addons: readonly string[]; service: string };
	firstAddonDecoration?: ReactNode;
};

export function SessionServiceCell<TSession extends EditingAddonQuantities>({
	className,
	duration,
	session,
	firstAddonDecoration
}: SessionServiceCellProps<TSession>) {
	return (
		<div className={cn("flex flex-wrap gap-1 whitespace-normal", className)}>
			<Badge
				variant="outline"
				className={dashboardSetupBadgeClassName}>
				{duration ? `${session.service} · ${duration}` : session.service}
			</Badge>
			{sortDashboardAddons(session.addons).map((addon, index) => {
				const badge = (
					<DashboardAddonBadge
						key={addon}
						addon={addon}
						quantities={session}
					/>
				);

				if (index !== 0 || !firstAddonDecoration) return badge;

				return (
					<span
						key={addon}
						className="relative inline-flex">
						{badge}
						{firstAddonDecoration}
					</span>
				);
			})}
		</div>
	);
}
