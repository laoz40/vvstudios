import { useUser } from "@clerk/clerk-react";
import { Suspense, useState } from "react";
import { useMountEffect } from "#/lib/use-mount-effect";
import { usePaginatedQuery } from "convex/react";
import { api } from "#convex/_generated/api";
import { AdminDashboardShell } from "#studio/features/admin/components/AdminDashboardShell";
import { AdminPrivacyModeProvider } from "#studio/features/admin/components/AdminPrivacyMode";
import { ContractorsTable } from "#studio/features/admin/components/ContractorsTable";
import type { AdminEditorProfile } from "#studio/features/admin/lib/editor-management";
import { PackagesTable } from "#studio/features/admin/components/PackagesTable";
import { SessionsTable } from "#studio/features/admin/components/SessionsTable";
import { toPackageListQuerySort } from "#studio/features/admin/lib/admin-packages";
import { toSessionListQuerySort } from "#studio/features/admin/lib/admin-sessions";
import {
	sortAdminSearchPackages,
	sortAdminSearchSessions
} from "#studio/features/admin/lib/admin-search-client-sort";
import { AdminTableView } from "#studio/features/admin/components/AdminTableView";
import { useAdminTableQuerySearch } from "#studio/features/admin/hooks/useAdminTableSearchPagination";
import {
	resetAdminDashboardView,
	setAdminDashboardView,
	useAdminDashboardStore
} from "#studio/features/admin/lib/admin-dashboard-store";
import { resetAdminSessionModal } from "#studio/features/admin/lib/admin-session-modal-store";
import { resetAdminPackageModal } from "#studio/features/admin/lib/admin-package-modal-store";
import { DASHBOARD_PAGE_SIZE } from "#studio/features/sessions/lib/pagination";

function useDisplayedWhileRefetching<T>(results: T[], isLoadingFirstPage: boolean) {
	const [displayedResults, setDisplayedResults] = useState(results);

	if (!isLoadingFirstPage && displayedResults !== results) {
		setDisplayedResults(results);
	}

	return isLoadingFirstPage ? displayedResults : results;
}

function SessionsDashboardView() {
	const { sorting, sessionsView, showStaleSessions } = useAdminDashboardStore(
		(state) => state.sessions
	);

	const searchKey = useAdminTableQuerySearch("sessions");

	const page = usePaginatedQuery(
		api.sessions.admin.listSessions,
		{
			...toSessionListQuerySort(sorting),
			view: sessionsView,
			includeStale: showStaleSessions,
			searchQuery: searchKey || undefined
		},
		{ initialNumItems: DASHBOARD_PAGE_SIZE }
	);

	const isLoadingFirstPage = page.status === "LoadingFirstPage";
	const retainedSessions = useDisplayedWhileRefetching(page.results, isLoadingFirstPage);

	const displayedSessions = searchKey
		? sortAdminSearchSessions(retainedSessions, sorting)
		: retainedSessions;

	return (
		<AdminTableView
			entity="sessions"
			status={page.status}
			loadMore={page.loadMore}
			resultCount={page.results.length}
			searchKey={searchKey}>
			<SessionsTable
				sessions={displayedSessions}
				isLoadingSessions={isLoadingFirstPage}
			/>
		</AdminTableView>
	);
}

function PackagesDashboardView() {
	const { sorting, packagesView, showStalePackages } = useAdminDashboardStore(
		(state) => state.packages
	);

	const searchKey = useAdminTableQuerySearch("packages");

	const page = usePaginatedQuery(
		api.packages.admin.listPackages,
		{
			...toPackageListQuerySort(sorting),
			view: packagesView,
			includeStale: showStalePackages,
			searchQuery: searchKey || undefined
		},
		{ initialNumItems: DASHBOARD_PAGE_SIZE }
	);

	const isLoadingFirstPage = page.status === "LoadingFirstPage";
	const retainedPackages = useDisplayedWhileRefetching(page.results, isLoadingFirstPage);

	const displayedPackages = searchKey
		? sortAdminSearchPackages(retainedPackages, sorting)
		: retainedPackages;

	return (
		<AdminTableView
			entity="packages"
			status={page.status}
			loadMore={page.loadMore}
			resultCount={page.results.length}
			searchKey={searchKey}>
			<PackagesTable
				packages={displayedPackages}
				isLoadingPackages={isLoadingFirstPage}
			/>
		</AdminTableView>
	);
}

function ContractorsDashboardView({
	adminEditorProfile
}: {
	adminEditorProfile: AdminEditorProfile | null;
}) {
	const [showRetired, setShowRetired] = useState(false);

	const contractors = usePaginatedQuery(
		api.contractors.admin.listContractors,
		{ isActive: !showRetired },
		{ initialNumItems: DASHBOARD_PAGE_SIZE }
	);

	return (
		<ContractorsTable
			adminEditorProfile={adminEditorProfile}
			editors={contractors.results}
			isLoadingContractors={contractors.status === "LoadingFirstPage"}
			showRetired={showRetired}
			onShowRetiredChange={setShowRetired}
			canLoadMore={contractors.status === "CanLoadMore"}
			isLoadingMore={contractors.status === "LoadingMore"}
			onLoadMore={() => contractors.loadMore(DASHBOARD_PAGE_SIZE)}
		/>
	);
}

export function AdminDashboard({
	adminEditorProfile
}: {
	adminEditorProfile: AdminEditorProfile | null;
}) {
	const { user } = useUser();
	const activeView = useAdminDashboardStore((state) => state.activeView);
	const email = user?.primaryEmailAddress?.emailAddress ?? user?.emailAddresses[0]?.emailAddress;

	useMountEffect(() => () => {
		resetAdminDashboardView();
		resetAdminSessionModal();
		resetAdminPackageModal();
	});

	return (
		<Suspense fallback={null}>
			<AdminPrivacyModeProvider>
				<main className="relative flex min-h-screen flex-col gap-5 bg-background p-3 pb-8 md:gap-6 md:p-4 lg:px-6">
					<AdminDashboardShell
						activeView={activeView}
						email={email ?? null}
						onActiveViewChange={setAdminDashboardView}
					/>
					{activeView === "sessions" ? <SessionsDashboardView /> : null}
					{activeView === "packages" ? <PackagesDashboardView /> : null}
					{activeView === "contractors" ? (
						<ContractorsDashboardView adminEditorProfile={adminEditorProfile} />
					) : null}
				</main>
			</AdminPrivacyModeProvider>
		</Suspense>
	);
}
