import { useState } from "react";
import type { PaginationStatus } from "convex/react";
import { useAdminDashboardStore } from "#studio/features/admin/lib/admin-dashboard-store";

type SearchBatchState =
	| { kind: "awaitingConfirmation"; searchKey: string }
	| { kind: "loading"; searchKey: string }
	| { kind: "paused"; searchKey: string };

export function useAdminTableQuerySearch(entity: "sessions" | "packages") {
	return useAdminDashboardStore((state) =>
		entity === "sessions" ? state.debouncedSessionSearch : state.debouncedPackageSearch
	).trim();
}

export function useAdminTableSearchPagination({
	searchKey,
	status,
	resultCount
}: {
	searchKey: string;
	status: PaginationStatus;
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
		shouldAutoBatchLoad,
		showRefineSearchBanner,
		showSearchLoadingControls: isSearchQueryLoading || isSearchBatchLoading || isSearchBatchPaused,
		showSearchLoadingStop: isSearchBatchLoading,
		stopSearchBatchLoading
	};
}
