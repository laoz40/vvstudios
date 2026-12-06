import { useEffect, useState } from "react";
import type { PaginationStatus } from "convex/react";
import { useDebouncedValue } from "#/lib/use-debounced-value";
import { DASHBOARD_PAGE_SIZE } from "#studio/features/sessions/lib/pagination";
import { useAdminDashboardStore } from "#studio/features/admin/lib/admin-dashboard-store";

const ADMIN_TABLE_SEARCH_DEBOUNCE_MS = 300;

type SearchBatchState =
	| { kind: "awaitingConfirmation"; searchKey: string }
	| { kind: "loading"; searchKey: string }
	| { kind: "paused"; searchKey: string };

export function useAdminTableQuerySearch(entity: "sessions" | "packages") {
	const search = useAdminDashboardStore((state) =>
		entity === "sessions" ? state.sessionSearch : state.packageSearch
	);

	return useDebouncedValue(search, ADMIN_TABLE_SEARCH_DEBOUNCE_MS).trim();
}

export function useAdminTableSearchPagination({
	searchKey,
	status,
	loadMore,
	resultCount
}: {
	searchKey: string;
	status: PaginationStatus;
	loadMore: (pageSize: number) => void;
	resultCount: number;
}) {
	const [batch, setBatch] = useState<SearchBatchState>({ kind: "awaitingConfirmation", searchKey });

	if (batch.searchKey !== searchKey) {
		setBatch({ kind: "awaitingConfirmation", searchKey });
	}

	const hasActiveSearch = searchKey.length > 0;
	const batchKind = batch.searchKey === searchKey ? batch.kind : "awaitingConfirmation";
	const canLoadMore = status === "CanLoadMore";
	const isLoadingMore = status === "LoadingMore";
	const isLoadingSearchBatch = hasActiveSearch && batchKind === "loading";
	const shouldAutoBatchLoad = isLoadingSearchBatch && canLoadMore;

	const isSearchBatchLoading = isLoadingSearchBatch && (canLoadMore || isLoadingMore);

	const isSearchBatchPaused = hasActiveSearch && batchKind === "paused" && canLoadMore;

	const showRefineSearchBanner =
		hasActiveSearch && batchKind === "awaitingConfirmation" && canLoadMore;

	const isSearchQueryLoading = hasActiveSearch && (status === "LoadingFirstPage" || isLoadingMore);

	useEffect(() => {
		if (shouldAutoBatchLoad) loadMore(DASHBOARD_PAGE_SIZE);
	}, [loadMore, shouldAutoBatchLoad]);

	function loadAllMatches() {
		setBatch({ kind: "loading", searchKey });
	}

	function stopSearchBatchLoading() {
		setBatch({ kind: "paused", searchKey });
	}

	return {
		loadAllMatches,
		isSearchBatchPaused,
		loadedMatchCount: resultCount,
		showRefineSearchBanner,
		showSearchLoadingControls: isSearchQueryLoading || isSearchBatchLoading || isSearchBatchPaused,
		showSearchLoadingStop: isSearchBatchLoading,
		stopSearchBatchLoading
	};
}
