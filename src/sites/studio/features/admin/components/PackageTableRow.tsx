import {
	adminTableActionsCellClassName,
	adminTableRowClassName
} from "#studio/features/admin/lib/admin-table-styles";
import {
	AdminCustomerCell,
	AdminContactCell,
	AdminCreatedCell
} from "#studio/features/admin/components/AdminCustomerCells";
import { exhaustiveCheck } from "#/lib/result";
import { Button } from "#/components/ui/button";
import { TableCell, TableRow } from "#/components/ui/table";
import { cn } from "#/lib/utils";
import { PrivacySensitiveText } from "#studio/features/admin/components/PrivacySensitiveText";
import {
	adminDashboardAddonBadgeClassName,
	sortDashboardAddons
} from "#studio/features/sessions/lib/dashboard-addons";
import { DashboardAddonBadge } from "#studio/features/sessions/components/SessionServiceCell";
import { AdminTableInfoPopover } from "#studio/features/admin/components/AdminTableInfoPopover";
import { PackageActions } from "#studio/features/admin/components/PackageActions";
import { StatusIcon } from "#studio/features/admin/components/StatusIcon";
import {
	getAdminPackageDashboardDate,
	getAdminPackageStatusDisplay,
	isAdminPackagePaymentDueClose,
	isAdminPackageExpiryClose,
	isAdminPackageRowDimmed,
	type AdminPackageDashboardDate,
	type AdminPackageRow
} from "#studio/features/admin/lib/admin-packages";
import { formatAdminDashboardDuration } from "#studio/features/admin/lib/admin-sessions";
import { formatAudAmount, getAudAmountRowShowCents } from "#/domain/booking/money";
import { formatTimestampDateShort } from "#/domain/time/studio-time";
import { getStripeInvoiceAmountClassName } from "#studio/features/admin/lib/stripe-invoice-billing";
import { formatBookingRelativeDate, getSydneyDateValue } from "#studio/lib/bookingdatetime";

function getPackageDashboardDateLabel(kind: AdminPackageDashboardDate["kind"]): string {
	switch (kind) {
		case "adjustment_due":
			return "Adjustment due";
		case "package_expiry":
			return "Package expiry";
		case "missing_package_expiry":
			return "Expiry not set";
		default:
			return exhaustiveCheck(kind);
	}
}

function PackageTableDateCell({
	isPastDue,
	packageRow
}: {
	isPastDue: boolean;
	packageRow: AdminPackageRow;
}) {
	const dashboardDate = getAdminPackageDashboardDate(packageRow);
	const label = getPackageDashboardDateLabel(dashboardDate.kind);

	if (dashboardDate.kind === "missing_package_expiry") {
		return <span className="text-muted-foreground">{label}</span>;
	}

	const isDueClose =
		dashboardDate.kind === "package_expiry"
			? isAdminPackageExpiryClose(packageRow)
			: isAdminPackagePaymentDueClose(packageRow);

	const relativeDateLabel = formatBookingRelativeDate(getSydneyDateValue(dashboardDate.timestamp));

	return (
		<div className="flex flex-col gap-1">
			<AdminTableInfoPopover
				content={relativeDateLabel}
				className={cn(isPastDue ? "text-destructive" : isDueClose && "text-primary")}>
				{formatTimestampDateShort(dashboardDate.timestamp)}
			</AdminTableInfoPopover>
			<span className="text-xs text-muted-foreground">{label}</span>
		</div>
	);
}

function PackageAmountCell({
	packageRow,
	rowId
}: {
	packageRow: AdminPackageRow;
	rowId: AdminPackageRow["id"];
}) {
	const rowAmounts = [
		packageRow.originalPaidAmount,
		packageRow.adjustment?.totalAmount,
		packageRow.customStripeInvoices?.totalAmount
	].filter((amount): amount is number => amount !== undefined);

	const showCents = getAudAmountRowShowCents(rowAmounts);

	const originalPaidLabel =
		packageRow.originalPaidAmount === undefined
			? "-"
			: formatAudAmount(packageRow.originalPaidAmount, { showCents });

	const adjustmentLabel = packageRow.adjustment
		? formatAudAmount(packageRow.adjustment.totalAmount, { showCents })
		: null;

	const customStripeInvoiceLabel = packageRow.customStripeInvoices
		? formatAudAmount(packageRow.customStripeInvoices.totalAmount, { showCents })
		: null;

	return (
		<div className="flex flex-col items-end gap-1">
			<p
				className={
					packageRow.originalPaidAmount === undefined ? "text-muted-foreground" : "text-green"
				}>
				<PrivacySensitiveText
					rowId={rowId}
					value={originalPaidLabel}
					label="original payment"
					copyable={false}>
					{originalPaidLabel}
				</PrivacySensitiveText>
			</p>
			{packageRow.adjustment && adjustmentLabel ? (
				<p
					className={
						packageRow.adjustment.paymentStatus === "paid" ? "text-green" : "text-destructive"
					}>
					<PrivacySensitiveText
						rowId={rowId}
						value={adjustmentLabel}
						label="adjustment amount"
						copyable={false}>
						{adjustmentLabel}
					</PrivacySensitiveText>
				</p>
			) : null}
			{packageRow.customStripeInvoices && customStripeInvoiceLabel ? (
				<p
					className={getStripeInvoiceAmountClassName(
						packageRow.customStripeInvoices.paymentStatus
					)}>
					<PrivacySensitiveText
						rowId={rowId}
						value={customStripeInvoiceLabel}
						label="Stripe invoice amount"
						copyable={false}>
						{customStripeInvoiceLabel}
					</PrivacySensitiveText>
				</p>
			) : null}
		</div>
	);
}

function hasOutstandingStripeInvoice(packageRow: AdminPackageRow) {
	return (
		packageRow.adjustment?.paymentStatus === "unpaid" ||
		packageRow.customStripeInvoices?.paymentStatus === "unpaid"
	);
}

function getAdminPackageTableRowState(packageRow: AdminPackageRow) {
	const isInactive = isAdminPackageRowDimmed(packageRow);
	const dashboardDate = getAdminPackageDashboardDate(packageRow);

	const isDashboardDateOutstanding =
		dashboardDate.kind !== "adjustment_due" || packageRow.adjustment?.paymentStatus === "unpaid";

	const isDashboardDatePastDue =
		dashboardDate.kind !== "missing_package_expiry" &&
		isDashboardDateOutstanding &&
		Date.now() > dashboardDate.timestamp;

	return {
		amountCellClassName:
			isInactive && !hasOutstandingStripeInvoice(packageRow) ? "opacity-70" : undefined,
		dateCellClassName: isInactive && !isDashboardDatePastDue ? "opacity-70" : undefined,
		isDashboardDatePastDue,
		inactiveCellClassName: isInactive ? "opacity-70" : undefined,
		rowClassName: isInactive ? "text-muted-foreground" : undefined
	};
}

export function PackageTableRow({
	onReceiptSearch,
	onViewPackageSessions,
	packageRow
}: {
	onReceiptSearch: (searchQuery: string) => void;
	onViewPackageSessions: (receiptNumber: string) => void;
	packageRow: AdminPackageRow;
}) {
	const {
		amountCellClassName,
		dateCellClassName,
		inactiveCellClassName,
		isDashboardDatePastDue,
		rowClassName
	} = getAdminPackageTableRowState(packageRow);

	const packageStatusDisplay = getAdminPackageStatusDisplay(packageRow);

	function handleViewPackageSessions() {
		if (packageRow.receiptNumber) {
			onViewPackageSessions(packageRow.receiptNumber);
		}
	}

	const customer = {
		name: packageRow.customerName,
		accountName: packageRow.accountName,
		abn: packageRow.abn,
		email: packageRow.customerEmail,
		phone: packageRow.customerPhone,
		instagramHandle: packageRow.instagramHandle
	};

	return (
		<TableRow
			key={packageRow.id}
			className={cn(adminTableRowClassName, rowClassName)}>
			<TableCell className={cn("text-center", inactiveCellClassName)}>
				<div className="flex justify-center">
					<StatusIcon {...packageStatusDisplay} />
				</div>
			</TableCell>
			<TableCell className={inactiveCellClassName}>
				<AdminCustomerCell
					rowId={packageRow.id}
					session={customer}
					onSearch={onReceiptSearch}
				/>
			</TableCell>
			<TableCell className={inactiveCellClassName}>
				<Button
					type="button"
					variant="link"
					className="h-auto flex-col items-start gap-1 p-0 text-left select-text"
					disabled={!packageRow.receiptNumber}
					onClick={handleViewPackageSessions}>
					<span className="font-medium text-foreground">
						{packageRow.packageSize} sessions ({formatAdminDashboardDuration(packageRow.duration)})
					</span>
					<span className="text-sm text-muted-foreground">
						{packageRow.bookedSessions} / {packageRow.packageSize} booked
					</span>
				</Button>
			</TableCell>
			<TableCell className={cn("min-w-48 whitespace-normal", inactiveCellClassName)}>
				{packageRow.addons.length > 0 ? (
					<div className="flex flex-wrap gap-1">
						{sortDashboardAddons(packageRow.addons).map((addon) => (
							<DashboardAddonBadge
								key={addon}
								addon={addon}
								badgeClassName={adminDashboardAddonBadgeClassName}
								quantities={packageRow}
							/>
						))}
					</div>
				) : (
					<p className="text-sm text-muted-foreground">No add-ons</p>
				)}
			</TableCell>
			<TableCell className={inactiveCellClassName}>
				<AdminContactCell
					rowId={packageRow.id}
					session={customer}
					onSearch={onReceiptSearch}
				/>
			</TableCell>
			<TableCell className={dateCellClassName}>
				<PackageTableDateCell
					packageRow={packageRow}
					isPastDue={isDashboardDatePastDue}
				/>
			</TableCell>
			<TableCell className={cn("text-right tabular-nums", amountCellClassName)}>
				<PackageAmountCell
					packageRow={packageRow}
					rowId={packageRow.id}
				/>
			</TableCell>
			<TableCell className={inactiveCellClassName}>
				<AdminCreatedCell timestamp={packageRow.createdAt} />
			</TableCell>
			<TableCell className={adminTableActionsCellClassName}>
				<PackageActions
					onReceiptSearch={onReceiptSearch}
					packageRow={packageRow}
				/>
			</TableCell>
		</TableRow>
	);
}
