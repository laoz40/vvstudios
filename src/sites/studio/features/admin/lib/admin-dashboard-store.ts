import { create } from "zustand";
import { formatAdminSearchNarrowQuery } from "#studio/features/admin/lib/admin-search-narrow";
import {
	readStoredPackagesTablePreferences,
	readStoredSessionsTablePreferences,
	storePackagesTableFilters,
	storeSessionsTableFilters
} from "#studio/features/admin/lib/admin-dashboard-preferences";

export type AdminDashboardView = "sessions" | "packages" | "contractors";

type SessionsTablePreferences = ReturnType<typeof readStoredSessionsTablePreferences>;

type PackagesTablePreferences = ReturnType<typeof readStoredPackagesTablePreferences>;

type AdminDashboardState = {
	activeView: AdminDashboardView;
	sessions: SessionsTablePreferences;
	packages: PackagesTablePreferences;
	sessionSearch: string;
	packageSearch: string;
};

const initialDashboardView = {
	activeView: "sessions",
	sessionSearch: "",
	packageSearch: ""
} satisfies Pick<AdminDashboardState, "activeView" | "sessionSearch" | "packageSearch">;

export const useAdminDashboardStore = create<AdminDashboardState>(() => ({
	...initialDashboardView,
	sessions: readStoredSessionsTablePreferences(),
	packages: readStoredPackagesTablePreferences()
}));

export function setAdminDashboardView(activeView: AdminDashboardView) {
	useAdminDashboardStore.setState((state) =>
		state.activeView === activeView ? state : { activeView, packageSearch: "" }
	);
}

export function resetAdminDashboardView() {
	useAdminDashboardStore.setState(initialDashboardView);
}

export function setSessionSearch(sessionSearch: string) {
	useAdminDashboardStore.setState({ sessionSearch });
}

export function setPackageSearch(packageSearch: string) {
	useAdminDashboardStore.setState({ packageSearch });
}

export function viewPackageSessions(receiptNumber: string) {
	useAdminDashboardStore.setState({
		activeView: "sessions",
		sessionSearch: formatAdminSearchNarrowQuery("receipt", receiptNumber),
		packageSearch: ""
	});
}

export function updateSessionsPreferences(update: Partial<SessionsTablePreferences>) {
	const sessions = { ...useAdminDashboardStore.getState().sessions, ...update };
	useAdminDashboardStore.setState({ sessions });
	storeSessionsTableFilters(sessions);
}

export function updatePackagesPreferences(update: Partial<PackagesTablePreferences>) {
	const packages = { ...useAdminDashboardStore.getState().packages, ...update };
	useAdminDashboardStore.setState({ packages });
	storePackagesTableFilters(packages);
}
