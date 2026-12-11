import { AnimatedIconButton } from "#/components/AnimatedIconButton";
import { AdminQuickContact } from "#studio/features/admin/components/AdminQuickContact";
import { useDownloadLegacyInvoice } from "#studio/features/admin/hooks/useInvoiceActions";
import { useStripeBillingInvoices } from "#studio/features/admin/hooks/useStripeBillingInvoices";
import { useReceiptActions } from "#studio/features/admin/hooks/useReceiptActions";
import { useSessionArchive } from "#studio/features/admin/hooks/useSessionArchive";
import { getSessionActionDetails } from "#studio/features/admin/lib/admin-sessions";
import {
	openSessionBillingModal,
	openSessionPackageBillingModal,
	openSessionLegacyInvoicesModal,
	openSessionDeliverablesModal,
	openSessionDriveModal,
	openSessionNotesModal,
	openSessionEditModal,
	openSessionCancelModal,
	openSessionRescheduleModal
} from "#studio/features/admin/lib/admin-session-modal-store";
import { useRef, useState } from "react";
import ClockIcon from "#/components/ui/clock-icon";
import DownloadIcon from "#/components/ui/download-icon";
import DotsHorizontalIcon from "#/components/ui/dots-horizontal-icon";
import BrandGoogleDriveIcon from "#/components/ui/brand-google-drive-icon";
import BrandStripeIcon from "#/components/ui/brand-stripe-icon";
import MailFilledIcon from "#/components/ui/mail-filled-icon";
import PenIcon from "#/components/ui/pen-icon";
import Stack3Icon from "#/components/ui/stack-3-icon";
import TrashIcon from "#/components/ui/trash-icon";
import type { AnimatedIconHandle } from "#/components/ui/types";
import { Tabs, TabsList, TabsTrigger } from "#/components/ui/tabs";
import { cn } from "#/lib/utils";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuSub,
	DropdownMenuSubContent,
	DropdownMenuSubTrigger,
	DropdownMenuTrigger
} from "#/components/ui/dropdown-menu";
import { AnimatedDropdownMenuItem } from "#studio/features/admin/components/AnimatedDropdownMenuItem";
import { AdminDropdownReceiptRow } from "#studio/features/admin/components/AdminDropdownReceiptRow";
import { LegacyInvoicesSubmenu } from "#studio/features/admin/components/LegacyInvoicesSubmenu";
import { CopyRecordIdsMenuItems } from "#studio/features/admin/components/StripeIdCopyMenuItems";
import { SessionEditorAssignment } from "#studio/features/admin/components/SessionEditorAssignment";
import {
	deliverableStatusIconMap,
	deliverableStatusLabelMap,
	deliverableStatusTabClassNameMap,
	deliverableStatusTabLabelMap,
	getDeliverableStatusOptions
} from "#studio/features/sessions/lib/edit-status-display";
import type { SessionActionDetails } from "#studio/features/admin/lib/admin-sessions";
import { resolveBookingReceiptNumberForDisplay } from "#studio/features/booking-invoice/lib/receipt-number";
import type { SessionRecord } from "#studio/features/admin/lib/admin-sessions";
import { useStatusActions } from "#studio/features/admin/hooks/useStatusActions";
import { useNow } from "#studio/hooks/useNow";

type SessionActionsMenuProps = {
	session: SessionRecord;
	onReceiptSearch: (searchQuery: string) => void;
};

function canSetDeliverablesStatusToSent(details: SessionActionDetails, session: SessionRecord) {
	return (
		details.canManageConfirmedSession && details.isPastSession && session.editStatusScope !== "edit"
	);
}

function getSessionArchiveActionLabel(isUpdatingArchive: boolean, isArchived: boolean) {
	if (isUpdatingArchive) {
		return isArchived ? "Unarchiving" : "Archiving";
	}

	if (!isArchived) {
		return "Archive session";
	}

	return "Unarchive session";
}

function DeliverablesControls({
	isMenuOpen,
	session,
	details,
	statusActions
}: Pick<SessionActionsMenuProps, "session"> & {
	isMenuOpen: boolean;
	details: SessionActionDetails;
	statusActions: ReturnType<typeof useStatusActions>;
}) {
	function handleDeliverableStatusClick(
		option: Parameters<typeof statusActions.handleUpdateEditStatus>[0]
	) {
		if (option === "completed") {
			openSessionDeliverablesModal(session);

			return;
		}

		void statusActions.handleUpdateEditStatus(option);
	}

	if (!details.canManageConfirmedSession || !details.isPastSession) return null;

	return (
		<>
			<DropdownMenuLabel className="pb-1 text-sm text-muted-foreground">
				Deliverables
			</DropdownMenuLabel>
			{session.editStatusScope !== "edit" && (
				<div className="px-2 pb-2">
					<Tabs value={statusActions.deliverableStatus}>
						<TabsList className="h-auto w-full gap-0 bg-background/60 p-0.5">
							{getDeliverableStatusOptions(session.addons).map((option) => {
								const Icon = deliverableStatusIconMap[option];

								const tabLabel =
									option === statusActions.deliverableStatus
										? deliverableStatusLabelMap[option]
										: deliverableStatusTabLabelMap[option];

								const isDeliverAction = option === "completed";

								const isDisabled =
									statusActions.isUpdatingEditStatus ||
									(!isDeliverAction && statusActions.deliverableStatus === option);

								return (
									<TabsTrigger
										key={option}
										value={option}
										className={cn(
											deliverableStatusTabClassNameMap[option],
											"h-7 gap-1 px-1.5 py-0 data-[state=active]:shadow-none"
										)}
										disabled={isDisabled}
										onClick={() => handleDeliverableStatusClick(option)}>
										<Icon aria-hidden />
										{tabLabel}
									</TabsTrigger>
								);
							})}
						</TabsList>
					</Tabs>
				</div>
			)}
			<div className="flex flex-col gap-2 px-2 pb-2">
				<SessionEditorAssignment
					isMenuOpen={isMenuOpen}
					session={session}
				/>
				<AnimatedIconButton
					variant="outline"
					size="sm"
					className="w-full bg-background/60"
					icon={PenIcon}
					iconPosition="before"
					iconProps={{ "aria-hidden": true }}
					onClick={() => openSessionNotesModal(session)}>
					<button type="button">Write admin notes</button>
				</AnimatedIconButton>
			</div>
			<DropdownMenuSeparator />
		</>
	);
}

function SessionOtherMenuReceiptRow({
	onReceiptSearch,
	session
}: {
	onReceiptSearch: (searchQuery: string) => void;
	session: SessionRecord;
}) {
	const receiptNumber = resolveBookingReceiptNumberForDisplay(session);

	if (!receiptNumber) {
		return null;
	}

	return (
		<AdminDropdownReceiptRow
			copyLabel="receipt number"
			onSearch={onReceiptSearch}
			value={receiptNumber}
		/>
	);
}

type SessionBillingMenuProps = {
	session: SessionRecord;
	receiptActions: ReturnType<typeof useReceiptActions>;
	downloadAction: ReturnType<typeof useDownloadLegacyInvoice>;
};

function SessionBillingMenu({ session, receiptActions, downloadAction }: SessionBillingMenuProps) {
	const { packageId } = session;
	const invoices = useStripeBillingInvoices(packageId ? { packageId } : { bookingId: session._id });
	const { downloadInvoice, isDownloadingInvoice } = downloadAction;

	function openBilling() {
		if (packageId) openSessionPackageBillingModal(session, packageId);
		else openSessionBillingModal(session);
	}

	const billingItem = invoices?.length ? (
		<AnimatedDropdownMenuItem
			onSelect={openBilling}
			renderIcon={(iconRef) => (
				<BrandStripeIcon
					ref={iconRef}
					size={16}
					aria-hidden
					className="shrink-0 text-current"
				/>
			)}>
			{packageId ? "View package Stripe invoices" : "Stripe billing"}
		</AnimatedDropdownMenuItem>
	) : null;

	if (packageId) return billingItem;

	return (
		<>
			<DropdownMenuSeparator />
			{session.stripeCustomerId ? (
				<>
					<AnimatedDropdownMenuItem
						onSelect={() => void receiptActions.handleResendReceipt()}
						renderIcon={(iconRef) => (
							<MailFilledIcon
								ref={iconRef}
								size={16}
								aria-hidden
								className="shrink-0 text-current"
							/>
						)}>
						Resend receipt
					</AnimatedDropdownMenuItem>
					<AnimatedDropdownMenuItem
						disabled={receiptActions.isDownloadingReceipt}
						onSelect={() => void receiptActions.handleDownloadReceipt()}
						renderIcon={(iconRef) => (
							<DownloadIcon
								ref={iconRef}
								size={16}
								aria-hidden
								className="shrink-0 text-current"
							/>
						)}>
						{receiptActions.isDownloadingReceipt ? "Generating receipt" : "Download receipt"}
					</AnimatedDropdownMenuItem>
				</>
			) : null}

			{billingItem}
			{session.stripeCustomerId === undefined && (
				<LegacyInvoicesSubmenu
					downloadLabel={isDownloadingInvoice ? "Generating invoice" : "Download invoice"}
					isDownloadingInvoice={isDownloadingInvoice}
					onDownloadInvoice={() => {
						void downloadInvoice();
					}}
					onOpenCustomInvoices={() => openSessionLegacyInvoicesModal(session)}
				/>
			)}
		</>
	);
}

function SessionOtherActionsMenu({
	session,
	details,
	onReceiptSearch,
	receiptActions,
	downloadAction,
	statusActions
}: SessionBillingMenuProps &
	Pick<SessionActionsMenuProps, "onReceiptSearch"> & {
		details: SessionActionDetails;
		statusActions: ReturnType<typeof useStatusActions>;
	}) {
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
			<DropdownMenuSubContent className="w-80 touch-manipulation">
				{details.canManageConfirmedSession ? (
					<SessionOtherMenuReceiptRow
						onReceiptSearch={onReceiptSearch}
						session={session}
					/>
				) : null}
				<CopyRecordIdsMenuItems
					databaseId={session._id}
					stripePaymentIntentId={session.stripePaymentIntentId}
				/>
				{details.canManageConfirmedSession ? (
					<SessionBillingMenu
						session={session}
						receiptActions={receiptActions}
						downloadAction={downloadAction}
					/>
				) : null}
				<DropdownMenuSeparator />
				{canSetDeliverablesStatusToSent(details, session) ? (
					<AnimatedDropdownMenuItem
						className="hover:text-green data-[highlighted]:text-green"
						disabled={
							statusActions.isUpdatingEditStatus || statusActions.deliverableStatus === "completed"
						}
						onSelect={() => void statusActions.handleUpdateEditStatus("completed")}
						renderIcon={(iconRef) => (
							<MailFilledIcon
								ref={iconRef}
								size={16}
								aria-hidden
								className="shrink-0 text-current"
							/>
						)}>
						Set deliverables status to sent
					</AnimatedDropdownMenuItem>
				) : null}
				<AnimatedDropdownMenuItem
					disabled={!details.canGenerateRescheduleLink}
					onSelect={() => openSessionRescheduleModal(session)}
					renderIcon={(iconRef) => (
						<ClockIcon
							ref={iconRef}
							size={16}
							aria-hidden
							className="shrink-0 text-current"
						/>
					)}>
					Generate reschedule link
				</AnimatedDropdownMenuItem>
			</DropdownMenuSubContent>
		</DropdownMenuSub>
	);
}

export function SessionActionsMenu({ session, onReceiptSearch }: SessionActionsMenuProps) {
	const [isMenuOpen, setIsMenuOpen] = useState(false);
	const now = useNow();

	const details = getSessionActionDetails(session, now);

	const archiveAction = useSessionArchive(session);
	const receiptActions = useReceiptActions(session);
	const statusActions = useStatusActions(session);
	const downloadAction = useDownloadLegacyInvoice(session);

	const isArchived = session.archived;

	const archiveActionLabel = getSessionArchiveActionLabel(
		archiveAction.isUpdatingArchive,
		isArchived
	);

	return (
		<DropdownMenu
			modal={false}
			open={isMenuOpen}
			onOpenChange={setIsMenuOpen}>
			<DropdownMenuTrigger asChild>
				<AnimatedIconButton
					variant="ghost"
					size="icon-sm"
					className="touch-manipulation"
					icon={DotsHorizontalIcon}
					iconProps={{ "aria-hidden": true }}>
					<button
						type="button"
						aria-label="Open session actions"
					/>
				</AnimatedIconButton>
			</DropdownMenuTrigger>
			<DropdownMenuContent
				align="end"
				className="w-86 touch-manipulation">
				<AdminQuickContact
					email={session.email}
					phone={session.phone}
				/>
				<DropdownMenuSeparator />
				{/* Editors are assigned only after a session ends, alongside the deliverables workflow. */}
				<DeliverablesControls
					isMenuOpen={isMenuOpen}
					session={session}
					details={details}
					statusActions={statusActions}
				/>
				<SessionOtherActionsMenu
					session={session}
					details={details}
					onReceiptSearch={onReceiptSearch}
					statusActions={statusActions}
					receiptActions={receiptActions}
					downloadAction={downloadAction}
				/>

				<DropdownMenuSeparator />
				{details.canManageConfirmedSession ? (
					<AnimatedDropdownMenuItem
						onSelect={() => openSessionDriveModal(session)}
						renderIcon={(iconRef) => (
							<BrandGoogleDriveIcon
								ref={iconRef}
								size={16}
								aria-hidden
								className="shrink-0 text-current"
							/>
						)}>
						Google Drive folders
					</AnimatedDropdownMenuItem>
				) : null}
				<AnimatedDropdownMenuItem
					className="hover:text-destructive data-[highlighted]:text-destructive"
					onSelect={() => openSessionEditModal(session)}
					renderIcon={(iconRef) => (
						<PenIcon
							ref={iconRef}
							size={16}
							aria-hidden
							className="shrink-0 text-current"
						/>
					)}>
					Edit session
				</AnimatedDropdownMenuItem>
				<AnimatedDropdownMenuItem
					className="hover:text-destructive data-[highlighted]:text-destructive"
					onSelect={() => openSessionCancelModal(session)}
					renderIcon={(iconRef) => (
						<TrashIcon
							ref={iconRef}
							size={16}
							aria-hidden
							className="shrink-0 text-current"
						/>
					)}>
					Cancel booking
				</AnimatedDropdownMenuItem>
				<AnimatedDropdownMenuItem
					disabled={archiveAction.isUpdatingArchive}
					onSelect={() => archiveAction.requestArchiveChange(!isArchived)}
					renderIcon={(iconRef) => (
						<Stack3Icon
							ref={iconRef}
							size={16}
							aria-hidden
							className="shrink-0 text-current"
						/>
					)}>
					{archiveActionLabel}
				</AnimatedDropdownMenuItem>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
