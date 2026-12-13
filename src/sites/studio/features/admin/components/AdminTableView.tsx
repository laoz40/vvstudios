import { DASHBOARD_PAGE_SIZE } from "#studio/features/sessions/lib/pagination";
import type { ReactNode } from "react";
import { useMutation, type PaginationStatus, type ReactMutation } from "convex/react";
import { api } from "#convex/_generated/api";
import { tryCatch } from "#/lib/result";
import { InfiniteScrollSentinel } from "#studio/components/InfiniteScrollSentinel";
import { AdminTableFilters } from "#studio/features/admin/components/AdminTableFilters";
import {
	AdminSearchBatchLoadingControls,
	AdminSearchRefineBanner
} from "#studio/features/admin/components/AdminSearchRefineBanner";
import { useMountEffect } from "#/lib/use-mount-effect";
import { useAdminTableSearchPagination } from "#studio/features/admin/hooks/useAdminTableSearchPagination";
import {
	setPackageSearch,
	setSessionSearch,
	updatePackagesPreferences,
	updateSessionsPreferences,
	useAdminDashboardStore
} from "#studio/features/admin/lib/admin-dashboard-store";
import {
	ADMIN_PACKAGE_SEARCH_NARROW_FIELDS,
	ADMIN_SESSION_SEARCH_NARROW_FIELDS
} from "#studio/features/admin/lib/admin-search-narrow";

function AdminSearchAutoBatchLoader({ onLoadMore }: { onLoadMore: () => void }) {
	useMountEffect(() => {
		onLoadMore();
	});

	return null;
}

async function archivePastDeadCheckoutSessionsUntilDone(
	archivePastDeadCheckoutSessions: ReactMutation<
		typeof api.sessions.admin.archivePastDeadCheckoutSessions
	>,
	cursor: string | null = null
) {
	const [error, batch] = await tryCatch(archivePastDeadCheckoutSessions({ cursor }));

	if (error !== null) {
		return;
	}

	if (!batch.isDone) {
		await archivePastDeadCheckoutSessionsUntilDone(
			archivePastDeadCheckoutSessions,
			batch.continueCursor
		);
	}
}

export function AdminTableView({
	entity,
	status,
	loadMore,
	resultCount,
	searchKey,
	children
}: {
	entity: "sessions" | "packages";
	status: PaginationStatus;
	loadMore: (pageSize: number) => void;
	resultCount: number;
	searchKey: string;
	children: ReactNode;
}) {
	const isSessions = entity === "sessions";

	const search = useAdminDashboardStore((state) =>
		isSessions ? state.sessionSearch : state.packageSearch
	);

	const view = useAdminDashboardStore((state) =>
		isSessions ? state.sessions.sessionsView : state.packages.packagesView
	);

	const showStale = useAdminDashboardStore((state) =>
		isSessions ? state.sessions.showStaleSessions : state.packages.showStalePackages
	);

	const archivePastDeadCheckoutSessions = useMutation(
		api.sessions.admin.archivePastDeadCheckoutSessions
	);

	const setSearch = isSessions ? setSessionSearch : setPackageSearch;

	function setView(nextView: "inbox" | "all") {
		if (isSessions) updateSessionsPreferences({ sessionsView: nextView });
		else updatePackagesPreferences({ packagesView: nextView });
	}

	function setShowStale(checked: boolean) {
		if (isSessions) {
			updateSessionsPreferences({ showStaleSessions: checked });
			void archivePastDeadCheckoutSessionsUntilDone(archivePastDeadCheckoutSessions);
		} else {
			updatePackagesPreferences({ showStalePackages: checked });
		}
	}

	const pagination = useAdminTableSearchPagination({ searchKey, status, resultCount });
	const trimmedSearch = search.trim();
	const showSearchPrefixBanner = trimmedSearch.length > 0;
	const showLoadAllPrompt = trimmedSearch === searchKey && pagination.showLoadAllPrompt;

	return (
		<>
			<section className="flex flex-col gap-4">
				<AdminTableFilters
					entity={entity}
					searchQuery={search}
					view={view}
					showStale={showStale}
					onSearchChange={setSearch}
					onViewChange={setView}
					onShowStaleChange={setShowStale}
					searchLoadingControls={
						pagination.showSearchLoadingControls ? (
							<AdminSearchBatchLoadingControls
								isPaused={pagination.isSearchBatchPaused}
								loadedCount={pagination.loadedMatchCount}
								showStop={pagination.showSearchLoadingStop}
								onContinue={pagination.loadAllMatches}
								onStop={pagination.stopSearchBatchLoading}
							/>
						) : undefined
					}
				/>
				{children}
				<InfiniteScrollSentinel
					canLoadMore={!searchKey && status === "CanLoadMore"}
					isLoadingMore={status === "LoadingMore"}
					onLoadMore={() => loadMore(DASHBOARD_PAGE_SIZE)}
				/>
			</section>
			{pagination.shouldAutoBatchLoad ? (
				<AdminSearchAutoBatchLoader onLoadMore={() => loadMore(DASHBOARD_PAGE_SIZE)} />
			) : null}
			{showSearchPrefixBanner ? (
				<AdminSearchRefineBanner
					narrowFields={
						isSessions ? ADMIN_SESSION_SEARCH_NARROW_FIELDS : ADMIN_PACKAGE_SEARCH_NARROW_FIELDS
					}
					searchQuery={search}
					showLoadAllPrompt={showLoadAllPrompt}
					onConfirmLoadAll={pagination.loadAllMatches}
					onNarrowSearch={setSearch}
				/>
			) : null}
		</>
	);
}
