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

const ADMIN_TABLE_SEARCH_DEBOUNCE_MS = 300;

interface AdminDashboardState {
	activeView: AdminDashboardView;
	sessions: SessionsTablePreferences;
	packages: PackagesTablePreferences;
	sessionSearch: string;
	debouncedSessionSearch: string;
	packageSearch: string;
	debouncedPackageSearch: string;
}

const initialDashboardView = {
	activeView: "sessions",
	sessionSearch: "",
	debouncedSessionSearch: "",
	packageSearch: "",
	debouncedPackageSearch: ""
} satisfies Pick<
	AdminDashboardState,
	| "activeView"
	| "sessionSearch"
	| "debouncedSessionSearch"
	| "packageSearch"
	| "debouncedPackageSearch"
>;

let sessionSearchTimer: ReturnType<typeof setTimeout> | null = null;

let packageSearchTimer: ReturnType<typeof setTimeout> | null = null;

function clearSessionSearchTimer() {
	if (sessionSearchTimer !== null) {
		clearTimeout(sessionSearchTimer);
		sessionSearchTimer = null;
	}
}

function clearPackageSearchTimer() {
	if (packageSearchTimer !== null) {
		clearTimeout(packageSearchTimer);
		packageSearchTimer = null;
	}
}

export const useAdminDashboardStore = create<AdminDashboardState>(() => ({
	...initialDashboardView,
	sessions: readStoredSessionsTablePreferences(),
	packages: readStoredPackagesTablePreferences()
}));

export function setAdminDashboardView(activeView: AdminDashboardView) {
	if (useAdminDashboardStore.getState().activeView === activeView) {
		return;
	}

	clearPackageSearchTimer();
	useAdminDashboardStore.setState({ activeView, packageSearch: "", debouncedPackageSearch: "" });
}

export function resetAdminDashboardView() {
	clearSessionSearchTimer();
	clearPackageSearchTimer();
	useAdminDashboardStore.setState(initialDashboardView);
}

export function setSessionSearch(sessionSearch: string) {
	clearSessionSearchTimer();
	useAdminDashboardStore.setState({ sessionSearch });
	sessionSearchTimer = setTimeout(() => {
		sessionSearchTimer = null;
		useAdminDashboardStore.setState({ debouncedSessionSearch: sessionSearch });
	}, ADMIN_TABLE_SEARCH_DEBOUNCE_MS);
}

export function setPackageSearch(packageSearch: string) {
	clearPackageSearchTimer();
	useAdminDashboardStore.setState({ packageSearch });
	packageSearchTimer = setTimeout(() => {
		packageSearchTimer = null;
		useAdminDashboardStore.setState({ debouncedPackageSearch: packageSearch });
	}, ADMIN_TABLE_SEARCH_DEBOUNCE_MS);
}

export function viewPackageSessions(receiptNumber: string) {
	clearSessionSearchTimer();
	clearPackageSearchTimer();
	const nextSessionSearch = formatAdminSearchNarrowQuery("receipt", receiptNumber);

	useAdminDashboardStore.setState({
		activeView: "sessions",
		sessionSearch: nextSessionSearch,
		debouncedSessionSearch: nextSessionSearch,
		packageSearch: "",
		debouncedPackageSearch: ""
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
