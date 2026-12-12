import { adminTableActionsColumnClassName } from "#studio/features/admin/lib/admin-table-styles";
import { AdminPackageModalHost } from "#studio/features/admin/components/AdminPackageModalHost";
import {
	setPackageSearch,
	updatePackagesPreferences,
	useAdminDashboardStore,
	viewPackageSessions
} from "#studio/features/admin/lib/admin-dashboard-store";
import type { ReactNode } from "react";
import { TableCell, TableRow } from "#/components/ui/table";
import { FixedDataTable } from "#studio/components/FixedDataTable";
import {
	SortHeaderButton,
	AdminTableLoadingRow
} from "#studio/features/admin/components/AdminDashboardTableUtils";
import { PackageTableRow } from "#studio/features/admin/components/PackageTableRow";
import {
	mapPackageToAdminRow,
	type AdminPackageRecord
} from "#studio/features/admin/lib/admin-packages";

export function PackagesTable({
	packages,
	isLoadingPackages
}: {
	packages: AdminPackageRecord[];
	isLoadingPackages: boolean;
}) {
	const sorting = useAdminDashboardStore((state) => state.packages.sorting);
	const visiblePackages = packages.map(mapPackageToAdminRow);

	function updateCreatedSort() {
		updatePackagesPreferences({ sorting: { isDescending: !sorting.isDescending } });
		window.scrollTo({ top: 0 });
	}

	let packageRows: ReactNode = (
		<TableRow>
			<TableCell
				colSpan={9}
				className="h-24 text-center text-muted-foreground">
				No packages. L business.
			</TableCell>
		</TableRow>
	);

	if (isLoadingPackages) {
		packageRows = (
			<AdminTableLoadingRow
				colSpan={9}
				label="Loading packages"
			/>
		);
	}

	if (visiblePackages.length > 0) {
		packageRows = visiblePackages.map((packageRow) => (
			<PackageTableRow
				key={packageRow.id}
				onReceiptSearch={setPackageSearch}
				onViewPackageSessions={viewPackageSessions}
				packageRow={packageRow}
			/>
		));
	}

	return (
		<>
			<div className="overflow-x-auto border-y">
				<FixedDataTable
					minWidthClassName="min-w-7xl"
					columns={[
						{
							key: "status",
							colClassName: "w-8/210 md:w-6/166",
							header: "Status",
							headerClassName: "text-center"
						},
						{ key: "customer", colClassName: "w-42/210 md:w-36/166", header: "Customer" },
						{ key: "package", colClassName: "w-20/210 md:w-16/166", header: "Package" },
						{ key: "addons", colClassName: "w-36/210 md:w-28/166", header: "Addons" },
						{ key: "contact", colClassName: "w-48/210 md:w-48/166", header: "Contact" },
						{ key: "due", colClassName: "w-16/210 md:w-12/166", header: "Due / Expiry" },
						{
							key: "amount",
							colClassName: "w-20/210 md:w-8/166",
							header: "Amount",
							headerClassName: "text-right"
						},
						{
							key: "created",
							colClassName: "w-20/210 md:w-12/166",
							header: (
								<SortHeaderButton
									label="Created"
									isActive
									isDescending={sorting.isDescending}
									isLoading={isLoadingPackages}
									onClick={updateCreatedSort}
								/>
							)
						},
						{ key: "actions", colClassName: adminTableActionsColumnClassName, header: null }
					]}>
					{packageRows}
				</FixedDataTable>
			</div>

			<AdminPackageModalHost packages={visiblePackages} />
		</>
	);
}
