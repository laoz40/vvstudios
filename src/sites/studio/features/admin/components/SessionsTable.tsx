import { useEffect } from "react";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow
} from "#/components/ui/table";
import {
	SortHeaderButton,
	AdminTableLoadingRow
} from "#studio/features/admin/components/AdminDashboardTableUtils";
import { SessionTableRow } from "#studio/features/admin/components/SessionTableRow";
import { SessionsTableFilters } from "#studio/features/admin/components/SessionsTableFilters";
import type { AdminSessionsView, SessionRecord } from "#studio/features/admin/lib/admin-sessions";
import type { SessionSortId, SessionSorting } from "#studio/features/admin/lib/admin-sessions";
import { storeSessionsTableFilters } from "#studio/features/admin/lib/admin-dashboard-preferences";
import { InfiniteScrollSentinel } from "#studio/components/InfiniteScrollSentinel";

type SessionsTableProps = {
	sessions: SessionRecord[];
	canLoadMoreSessions: boolean;
	isLoadingMoreSessions: boolean;
	isLoadingSessions: boolean;
	isSearchBatchPaused: boolean;
	loadedSearchMatchCount: number;
	loadMoreSessions: () => void;
	onContinueSearchBatchLoading: () => void;
	onSearchQueryChange: (searchQuery: string) => void;
	onSessionsViewChange: (view: AdminSessionsView) => void;
	onShowStaleSessionsChange: (showStaleSessions: boolean) => void;
	onSortingChange: (sorting: SessionSorting) => void;
	onStopSearchBatchLoading: () => void;
	searchQuery: string;
	sessionsView: AdminSessionsView;
	showSearchLoadingControls: boolean;
	showSearchLoadingStop: boolean;
	showStaleSessions: boolean;
	sorting: SessionSorting;
};

export function SessionsTable({
	sessions,
	canLoadMoreSessions,
	isLoadingMoreSessions,
	isLoadingSessions,
	isSearchBatchPaused,
	loadedSearchMatchCount,
	loadMoreSessions,
	onContinueSearchBatchLoading,
	onSearchQueryChange,
	onSessionsViewChange,
	onShowStaleSessionsChange,
	onSortingChange,
	onStopSearchBatchLoading,
	searchQuery,
	sessionsView,
	showSearchLoadingControls,
	showSearchLoadingStop,
	showStaleSessions,
	sorting
}: SessionsTableProps) {
	// Persist table preferences.
	useEffect(() => {
		storeSessionsTableFilters({ sorting, sessionsView, showStaleBookings: showStaleSessions });
	}, [sorting, sessionsView, showStaleSessions]);

	function updateSorting(id: SessionSortId) {
		const currentSort = sorting.at(0);

		if (currentSort?.id === id) {
			onSortingChange([{ id, desc: !currentSort.desc }]);
		} else {
			onSortingChange([{ id, desc: false }]);
		}

		window.scrollTo({ top: 0 });
	}

	function renderSortButton(label: string, id: SessionSortId) {
		const activeSort = sorting.at(0);
		const isActiveSortColumn = activeSort?.id === id;

		return (
			<SortHeaderButton
				label={label}
				isActive={isActiveSortColumn}
				isDescending={activeSort?.desc ?? false}
				isLoading={isLoadingSessions && isActiveSortColumn}
				onClick={() => updateSorting(id)}
			/>
		);
	}

	let emptySessionRows = (
		<TableRow>
			<TableCell
				colSpan={11}
				className="h-24 text-center text-muted-foreground">
				No sessions yet.
			</TableCell>
		</TableRow>
	);

	if (isLoadingSessions) {
		emptySessionRows = (
			<AdminTableLoadingRow
				colSpan={11}
				label="Loading sessions"
			/>
		);
	}

	return (
		<section className="flex flex-col gap-4">
			<SessionsTableFilters
				isSearchBatchPaused={isSearchBatchPaused}
				loadedSearchMatchCount={loadedSearchMatchCount}
				searchQuery={searchQuery}
				sessionsView={sessionsView}
				showSearchLoadingControls={showSearchLoadingControls}
				showSearchLoadingStop={showSearchLoadingStop}
				showStaleSessions={showStaleSessions}
				onContinueSearchBatchLoading={onContinueSearchBatchLoading}
				onSearchQueryChange={onSearchQueryChange}
				onSessionsViewChange={onSessionsViewChange}
				onShowStaleSessionsChange={onShowStaleSessionsChange}
				onStopSearchBatchLoading={onStopSearchBatchLoading}
			/>

			<div className="overflow-x-auto border-y">
				<Table className="w-full min-w-7xl table-fixed">
					<colgroup>
						<col className="w-12 md:w-8" />
						<col className="w-56 md:w-40" />
						<col className="w-24 md:w-28 lg:w-20" />
						<col className="w-56 md:w-40" />
						<col className="w-56 md:w-48" />
						<col className="w-16 md:w-14" />
						<col className="w-86 md:w-72" />
						<col className="w-16 md:w-14" />
						<col className="w-28 md:w-22" />
						<col className="w-24 md:w-24 lg:w-18" />
						<col className="w-6" />
					</colgroup>
					<TableHeader>
						<TableRow>
							<TableHead className="text-center">Status</TableHead>
							<TableHead>Customer</TableHead>
							<TableHead>{renderSortButton("Session", "session")}</TableHead>
							<TableHead>Service</TableHead>
							<TableHead>Contact</TableHead>
							<TableHead className="text-center">Package</TableHead>
							<TableHead>Notes</TableHead>
							<TableHead className="text-right">Amount</TableHead>
							<TableHead className="text-center">Deliverables</TableHead>
							<TableHead>{renderSortButton("Created", "createdAt")}</TableHead>
							<TableHead />
						</TableRow>
					</TableHeader>
					<TableBody>
						{sessions.length > 0
							? sessions.map((session) => (
									<SessionTableRow
										key={session._id}
										onReceiptSearch={onSearchQueryChange}
										session={session}
									/>
								))
							: emptySessionRows}
					</TableBody>
				</Table>
			</div>

			<InfiniteScrollSentinel
				canLoadMore={!isLoadingSessions && canLoadMoreSessions}
				isLoadingMore={isLoadingMoreSessions}
				onLoadMore={loadMoreSessions}
			/>
		</section>
	);
}
