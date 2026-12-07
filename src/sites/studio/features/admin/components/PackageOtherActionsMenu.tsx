import { useStripeBillingInvoices } from "#studio/features/admin/hooks/useStripeBillingInvoices";
import {
	openPackageEmailModal,
	openPackageAdjustmentEmailModal,
	openPackageBillingModal
} from "#studio/features/admin/lib/admin-package-modal-store";
import { useRef } from "react";
import DownloadIcon from "#/components/ui/download-icon";
import DotsHorizontalIcon from "#/components/ui/dots-horizontal-icon";
import BrandStripeIcon from "#/components/ui/brand-stripe-icon";
import MailFilledIcon from "#/components/ui/mail-filled-icon";
import {
	DropdownMenuSeparator,
	DropdownMenuSub,
	DropdownMenuSubContent,
	DropdownMenuSubTrigger
} from "#/components/ui/dropdown-menu";
import type { AnimatedIconHandle } from "#/components/ui/types";
import { AnimatedDropdownMenuItem } from "#studio/features/admin/components/AnimatedDropdownMenuItem";
import { AdminDropdownReceiptRow } from "#studio/features/admin/components/AdminDropdownReceiptRow";
import { CopyRecordIdsMenuItems } from "#studio/features/admin/components/StripeIdCopyMenuItems";
import type { usePackageRowActions } from "#studio/features/admin/hooks/usePackagePaymentActions";
import type { AdminPackageRow } from "#studio/features/admin/lib/admin-packages";

type PackageOtherActionsMenuProps = {
	actions: ReturnType<typeof usePackageRowActions>;
	onReceiptSearch: (searchQuery: string) => void;
	packageRow: AdminPackageRow;
};

type PackageInvoiceActionsProps = {
	actions: ReturnType<typeof usePackageRowActions>;
	canResendPackageEmail: boolean;
	packageRow: AdminPackageRow;
};

type PackageReceiptMenuItemsProps = {
	packageRow: AdminPackageRow;
	actions: ReturnType<typeof usePackageRowActions>;
	canResendPackageEmail: boolean;
	isActionPending: boolean;
	pendingAction: ReturnType<typeof usePackageRowActions>["pendingAction"];
};

function PackageReceiptMenuItems({
	packageRow,
	actions,
	canResendPackageEmail,
	isActionPending,
	pendingAction
}: PackageReceiptMenuItemsProps) {
	if (!canResendPackageEmail || !packageRow.stripeCustomerId) return null;

	return (
		<>
			<AnimatedDropdownMenuItem
				disabled={isActionPending}
				onSelect={() => openPackageEmailModal(packageRow)}
				renderIcon={(iconRef) => (
					<MailFilledIcon
						ref={iconRef}
						size={16}
						aria-hidden
						className="shrink-0 text-current"
					/>
				)}>
				Resend package email
			</AnimatedDropdownMenuItem>
			<AnimatedDropdownMenuItem
				disabled={isActionPending}
				onSelect={() => void actions.handleDownloadReceipt()}
				renderIcon={(iconRef) => (
					<DownloadIcon
						ref={iconRef}
						size={16}
						aria-hidden
						className="shrink-0 text-current"
					/>
				)}>
				{pendingAction === "receiptDownload" ? "Generating receipt" : "Download receipt"}
			</AnimatedDropdownMenuItem>
		</>
	);
}

function PackageInvoiceActions({
	actions,
	canResendPackageEmail,
	packageRow
}: PackageInvoiceActionsProps) {
	const { isActionPending, pendingAction } = actions;
	const invoices = useStripeBillingInvoices({ packageId: packageRow.id });

	return (
		<>
			<PackageReceiptMenuItems
				packageRow={packageRow}
				actions={actions}
				canResendPackageEmail={canResendPackageEmail}
				isActionPending={isActionPending}
				pendingAction={pendingAction}
			/>
			{packageRow.adjustment?.invoiceEmailStatus === "failed" ? (
				<AnimatedDropdownMenuItem
					disabled={isActionPending}
					onSelect={() => openPackageAdjustmentEmailModal(packageRow)}
					renderIcon={(iconRef) => (
						<MailFilledIcon
							ref={iconRef}
							size={16}
							aria-hidden
							className="shrink-0 text-current"
						/>
					)}>
					Retry adjustment invoice
				</AnimatedDropdownMenuItem>
			) : null}

			{invoices?.length ? (
				<AnimatedDropdownMenuItem
					disabled={isActionPending}
					onSelect={() => openPackageBillingModal(packageRow)}
					renderIcon={(iconRef) => (
						<BrandStripeIcon
							ref={iconRef}
							size={16}
							aria-hidden
							className="shrink-0 text-current"
						/>
					)}>
					Stripe billing
				</AnimatedDropdownMenuItem>
			) : null}
		</>
	);
}

export function PackageOtherActionsMenu({
	actions,
	onReceiptSearch,
	packageRow
}: PackageOtherActionsMenuProps) {
	const canResendPackageEmail = packageRow.isPaid;
	const hasPackageInvoiceActions = canResendPackageEmail || packageRow.adjustment !== null;
	const receiptNumber = packageRow.receiptNumber;
	const otherMenuIconRef = useRef<AnimatedIconHandle | null>(null);

	return (
		<DropdownMenuSub>
			<DropdownMenuSubTrigger
				onPointerEnter={() => otherMenuIconRef.current?.startAnimation()}
				onPointerLeave={() => otherMenuIconRef.current?.stopAnimation()}
				onFocus={() => otherMenuIconRef.current?.startAnimation()}
				onBlur={() => otherMenuIconRef.current?.stopAnimation()}>
				<DotsHorizontalIcon
					ref={otherMenuIconRef}
					aria-hidden
				/>
				Other
			</DropdownMenuSubTrigger>
			<DropdownMenuSubContent className="w-72 touch-manipulation">
				{receiptNumber ? (
					<AdminDropdownReceiptRow
						copyLabel="receipt number"
						onSearch={onReceiptSearch}
						value={receiptNumber}
					/>
				) : null}
				<CopyRecordIdsMenuItems
					databaseId={packageRow.id}
					stripePaymentIntentId={packageRow.stripePaymentIntentId}
				/>
				{hasPackageInvoiceActions ? (
					<>
						<DropdownMenuSeparator />
						<PackageInvoiceActions
							actions={actions}
							canResendPackageEmail={canResendPackageEmail}
							packageRow={packageRow}
						/>
					</>
				) : null}
			</DropdownMenuSubContent>
		</DropdownMenuSub>
	);
}
