import { adminTableActionsColumnClassName } from "#studio/features/admin/lib/admin-table-styles";
import { AdminSessionModalHost } from "#studio/features/admin/components/AdminSessionModalHost";
import {
	setSessionSearch,
	updateSessionsPreferences,
	useAdminDashboardStore
} from "#studio/features/admin/lib/admin-dashboard-store";

import { TableCell, TableRow } from "#/components/ui/table";
import { FixedDataTable } from "#studio/components/FixedDataTable";
import {
	SortHeaderButton,
	AdminTableLoadingRow
} from "#studio/features/admin/components/AdminDashboardTableUtils";
import { SessionTableRow } from "#studio/features/admin/components/SessionTableRow";
import type { AdminSessionRow } from "#studio/features/admin/lib/admin-sessions";
import type { SessionSortId } from "#studio/features/admin/lib/admin-sessions";

export function SessionsTable({
	sessions,
	isLoadingSessions
}: {
	sessions: AdminSessionRow[];
	isLoadingSessions: boolean;
}) {
	const sorting = useAdminDashboardStore((state) => state.sessions.sorting);

	function updateSorting(id: SessionSortId) {
		const currentSort = sorting.at(0);

		if (currentSort?.id === id) {
			updateSessionsPreferences({ sorting: [{ id, desc: !currentSort.desc }] });
		} else {
			updateSessionsPreferences({ sorting: [{ id, desc: false }] });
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

	const columns = [
		{
			key: "status",
			colClassName: "w-12/374 md:w-8/310 lg:w-8/296",
			header: "Status",
			headerClassName: "text-center"
		},
		{ key: "customer", colClassName: "w-56/374 md:w-40/310 lg:w-40/296", header: "Customer" },
		{
			key: "session",
			colClassName: "w-24/374 md:w-28/310 lg:w-20/296",
			header: renderSortButton("Session", "session")
		},
		{ key: "service", colClassName: "w-56/374 md:w-40/310 lg:w-40/296", header: "Services" },
		{ key: "contact", colClassName: "w-56/374 md:w-48/310 lg:w-48/296", header: "Contact" },
		{
			key: "package",
			colClassName: "w-16/374 md:w-14/310 lg:w-14/296",
			header: "Package",
			headerClassName: "text-center"
		},
		{ key: "messages", colClassName: "w-86/374 md:w-72/310 lg:w-72/296", header: "Messages" },
		{
			key: "amount",
			colClassName: "w-16/374 md:w-14/310 lg:w-14/296",
			header: "Amount",
			headerClassName: "text-right"
		},
		{
			key: "deliverables",
			colClassName: "w-28/374 md:w-22/310 lg:w-22/296",
			header: "Deliverables",
			headerClassName: "text-center"
		},
		{
			key: "created",
			colClassName: "w-24/374 md:w-24/310 lg:w-18/296",
			header: renderSortButton("Created", "createdAt")
		},
		{ key: "actions", colClassName: adminTableActionsColumnClassName, header: null }
	];

	let emptySessionRows = (
		<TableRow>
			<TableCell
				colSpan={columns.length}
				className="h-24 text-center text-muted-foreground">
				No sessions yet.
			</TableCell>
		</TableRow>
	);

	if (isLoadingSessions) {
		emptySessionRows = (
			<AdminTableLoadingRow
				colSpan={columns.length}
				label="Loading sessions"
			/>
		);
	}

	return (
		<>
			<div className="overflow-x-auto border-y">
				<FixedDataTable
					minWidthClassName="min-w-7xl"
					columns={columns}>
					{sessions.length > 0
						? sessions.map((session) => (
								<SessionTableRow
									key={session._id}
									columnCount={columns.length}
									onReceiptSearch={setSessionSearch}
									session={session}
								/>
							))
						: emptySessionRows}
				</FixedDataTable>
			</div>

			<AdminSessionModalHost sessions={sessions} />
		</>
	);
}
