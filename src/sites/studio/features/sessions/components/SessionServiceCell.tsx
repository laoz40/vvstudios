import type { ReactNode } from "react";
import { Badge } from "#/components/ui/badge";
import { Tooltip, TooltipContent, TooltipTrigger } from "#/components/ui/tooltip";
import { formatEditingAddonLabel } from "#/domain/booking/addon-quantities";
import {
	adminDashboardAddonBadgeClassName,
	dashboardSetupBadgeClassName,
	formatAdminDashboardServiceLabel,
	formatDashboardAddonLabel,
	getDashboardAddonBadgeClassName,
	sortDashboardAddons,
	type EditingAddonQuantities
} from "#studio/features/booking-form/lib/editing-addon-quantities";
import { cn } from "#/lib/utils";

export function DashboardAddonBadge({
	addon,
	badgeClassName,
	quantities
}: {
	addon: string;
	badgeClassName?: string;
	quantities: EditingAddonQuantities;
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

export function AdminSessionServiceCell({
	className,
	session
}: {
	className?: string;
	session: EditingAddonQuantities & { addons: readonly string[]; service: string };
}) {
	const shortService = formatAdminDashboardServiceLabel(session.service);
	const sortedAddons = sortDashboardAddons(session.addons);

	const setupLabel = <span className="font-medium whitespace-nowrap">{shortService}</span>;

	return (
		<div className={cn("flex flex-wrap items-center gap-1 whitespace-normal", className)}>
			{shortService !== session.service ? (
				<Tooltip>
					<TooltipTrigger asChild>{setupLabel}</TooltipTrigger>
					<TooltipContent>{session.service}</TooltipContent>
				</Tooltip>
			) : (
				setupLabel
			)}
			{sortedAddons.length > 0 ? (
				<>
					<span
						aria-hidden
						className="mx-0.5 h-3 w-px shrink-0 bg-border"
					/>
					{sortedAddons.map((addon) => (
						<DashboardAddonBadge
							key={addon}
							addon={addon}
							badgeClassName={adminDashboardAddonBadgeClassName}
							quantities={session}
						/>
					))}
				</>
			) : null}
		</div>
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
