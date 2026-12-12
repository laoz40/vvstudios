import { AdminQuickContact } from "#studio/features/admin/components/AdminQuickContact";
import { useRef } from "react";
import DotsHorizontalIcon from "#/components/ui/dots-horizontal-icon";
import PenIcon from "#/components/ui/pen-icon";
import Stack3Icon from "#/components/ui/stack-3-icon";
import { Button } from "#/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuSeparator,
	DropdownMenuTrigger
} from "#/components/ui/dropdown-menu";
import type { AnimatedIconHandle } from "#/components/ui/types";
import { AnimatedDropdownMenuItem } from "#studio/features/admin/components/AnimatedDropdownMenuItem";
import { openPackageEditModal } from "#studio/features/admin/lib/admin-package-modal-store";
import { PackageOtherActionsMenu } from "#studio/features/admin/components/PackageOtherActionsMenu";
import { usePackageRowActions } from "#studio/features/admin/hooks/usePackagePaymentActions";
import {
	getPackageArchiveActionLabel,
	type AdminPackageRow
} from "#studio/features/admin/lib/admin-packages";

export function PackageActions({
	onReceiptSearch,
	packageRow
}: {
	onReceiptSearch: (searchQuery: string) => void;
	packageRow: AdminPackageRow;
}) {
	const actions = usePackageRowActions(packageRow);

	const { handleArchiveChange, isActionPending, pendingAction } = actions;

	// Menu icon animation refs
	const menuIconRef = useRef<AnimatedIconHandle | null>(null);

	return (
		<DropdownMenu modal={false}>
			<DropdownMenuTrigger asChild>
				<Button
					variant="ghost"
					size="icon-sm"
					className="touch-manipulation"
					onPointerEnter={() => menuIconRef.current?.startAnimation()}
					onPointerLeave={() => menuIconRef.current?.stopAnimation()}
					onFocus={() => menuIconRef.current?.startAnimation()}
					onBlur={() => menuIconRef.current?.stopAnimation()}>
					<span className="sr-only">Open package actions</span>
					<DotsHorizontalIcon
						ref={menuIconRef}
						aria-hidden
					/>
				</Button>
			</DropdownMenuTrigger>
			<DropdownMenuContent
				align="end"
				className="w-80 touch-manipulation">
				<AdminQuickContact
					email={packageRow.customerEmail}
					phone={packageRow.customerPhone}
				/>
				<DropdownMenuSeparator />
				<PackageOtherActionsMenu
					actions={actions}
					onReceiptSearch={onReceiptSearch}
					packageRow={packageRow}
				/>
				<DropdownMenuSeparator />
				<AnimatedDropdownMenuItem
					disabled={isActionPending}
					onSelect={() => openPackageEditModal(packageRow)}
					renderIcon={(iconRef) => (
						<PenIcon
							ref={iconRef}
							size={16}
							aria-hidden
							className="shrink-0 text-current"
						/>
					)}>
					Edit package
				</AnimatedDropdownMenuItem>
				<AnimatedDropdownMenuItem
					disabled={isActionPending}
					onSelect={() => void handleArchiveChange(!packageRow.archived)}
					renderIcon={(iconRef) => (
						<Stack3Icon
							ref={iconRef}
							size={16}
							aria-hidden
							className="shrink-0 text-current"
						/>
					)}>
					{getPackageArchiveActionLabel(packageRow, pendingAction)}
				</AnimatedDropdownMenuItem>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
