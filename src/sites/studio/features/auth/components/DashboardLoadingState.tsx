import type { Role } from "#/lib/permissions";
import { StudioLoadingState } from "#studio/components/StudioLoadingState";
import {
	type DashboardLoadingStage,
	getDashboardLoadingLabel
} from "#studio/features/auth/lib/dashboard-loading-labels";

interface DashboardLoadingStateProps {
	dashboardRole?: Role;
	stage: DashboardLoadingStage;
}

export function DashboardLoadingState({ dashboardRole, stage }: DashboardLoadingStateProps) {
	return (
		<main className="grid min-h-dvh place-items-center px-6 py-12">
			<StudioLoadingState label={getDashboardLoadingLabel(stage, dashboardRole)} />
		</main>
	);
}
