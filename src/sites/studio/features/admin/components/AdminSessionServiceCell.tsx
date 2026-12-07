import type { BookingAddonQuantities } from "#/domain/booking/addon-quantities";
import { Tooltip, TooltipContent, TooltipTrigger } from "#/components/ui/tooltip";
import { cn } from "#/lib/utils";
import { DashboardAddonBadge } from "#studio/features/sessions/components/SessionServiceCell";
import {
	adminDashboardAddonBadgeClassName,
	formatAdminDashboardServiceLabel,
	sortDashboardAddons
} from "#studio/features/sessions/lib/dashboard-addons";

export function AdminSessionServiceCell({
	className,
	session
}: {
	className?: string;
	session: BookingAddonQuantities & { addons: readonly string[]; service: string };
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
