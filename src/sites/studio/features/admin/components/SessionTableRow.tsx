import {
	adminSessionTableRowClassName,
	adminTableActionsCellClassName
} from "#studio/features/admin/lib/admin-table-styles";
import {
	AdminCustomerCell,
	AdminContactCell,
	AdminCreatedCell
} from "#studio/features/admin/components/AdminCustomerCells";
import { useState, type ReactNode } from "react";
import { CircleAlert } from "lucide-react";
import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import { TableCell, TableRow } from "#/components/ui/table";
import { SessionMessagesCell } from "#studio/features/sessions/components/SessionMessagesCell";

import { cn } from "#/lib/utils";
import { AdminSessionEditsTable } from "#studio/features/admin/components/AdminSessionEditsTable";
import {
	isEditsRowClick,
	SessionEditsInsetRow
} from "#studio/features/sessions/components/SessionEditsInsetRow";
import { AdminTableInfoPopover } from "#studio/features/admin/components/AdminTableInfoPopover";
import { SessionAmountPopover } from "#studio/features/admin/components/SessionAmountPopover";
import { SessionActionsMenu } from "#studio/features/admin/components/SessionActionsMenu";
import { StatusIcon } from "#studio/features/admin/components/StatusIcon";
import { PrivacySensitiveText } from "#studio/features/admin/components/PrivacySensitiveText";
import {
	sessionStatusIconClassNameMap,
	sessionStatusIconMap,
	sessionStatusLabelMap,
	deliverableStatusBadgeClassNameMap,
	deliverableStatusBadgeVariantMap,
	deliverableStatusLabelMap,
	getDeliverableStatus,
	isDeliverableSession,
	summarizeAdminSessionEdits
} from "#studio/features/sessions/lib/edit-status-display";
import { AdminSessionServiceCell } from "#studio/features/admin/components/AdminSessionServiceCell";
import { openSessionDeliverablesModal } from "#studio/features/admin/lib/admin-session-modal-store";
import {
	formatAdminDashboardDuration,
	getPackageSessionProgressLabel,
	getLegacySessionEstimatedPrice,
	getSessionPaidBookingAmount,
	type AdminSessionRow,
	type SessionRecord
} from "#studio/features/admin/lib/admin-sessions";
import { formatAdminSearchNarrowQuery } from "#studio/features/admin/lib/admin-search-narrow";
import {
	formatBookingDateMedium,
	formatBookingRelativeDate,
	formatBookingTimeLabel,
	isUpcomingBooking
} from "#studio/lib/bookingdatetime";
import { useNow } from "#studio/hooks/useNow";

const driveWorkflowAttentionMessage =
	"A Google Drive setup step failed or is incomplete. Open the session menu and select Google Drive folders to see details and retry.";

function DriveWorkflowAttentionIcon() {
	return (
		<AdminTableInfoPopover
			content={driveWorkflowAttentionMessage}
			className="inline-flex rounded-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
			<CircleAlert
				aria-hidden
				className="size-3.5 text-destructive"
			/>
		</AdminTableInfoPopover>
	);
}

function SessionEditorNameCell({
	editorName,
	onSearch,
	rowId,
	showDriveAlert
}: {
	editorName: string;
	onSearch: (searchQuery: string) => void;
	rowId: string;
	showDriveAlert: boolean;
}) {
	return (
		<p className="flex w-full min-w-0 justify-center text-xs">
			<span className="flex max-w-full min-w-0 items-center gap-1">
				{showDriveAlert ? (
					<span className="shrink-0">
						<DriveWorkflowAttentionIcon />
					</span>
				) : null}
				<span className="min-w-0 truncate">
					<PrivacySensitiveText
						rowId={rowId}
						value={editorName}
						label="editor name"
						className="!text-xs !underline-offset-2"
						searchPrefix="editor"
						onSearch={onSearch}>
						{editorName}
					</PrivacySensitiveText>
				</span>
			</span>
		</p>
	);
}

interface SessionTableRowProps {
	columnCount: number;
	onReceiptSearch: (searchQuery: string) => void;
	session: AdminSessionRow;
}

function SessionAmountCell({ rowId, session }: { rowId: string; session: SessionRecord }) {
	const packageSessionProgressLabel = getPackageSessionProgressLabel(session);

	const showBookingAmount =
		!packageSessionProgressLabel &&
		(session.status === "confirmed" || session.status === "email_failed");

	if (!showBookingAmount && !session.stripeInvoicesSummary) {
		return <p className="text-muted-foreground">-</p>;
	}

	const receiptAmount = showBookingAmount ? getSessionPaidBookingAmount(session) : null;

	return (
		<SessionAmountPopover
			rowId={rowId}
			bookingId={session._id}
			showBookingAmount={showBookingAmount}
			receiptAmount={receiptAmount}
			checkoutAmount={showBookingAmount ? (session.originalPaidAmount ?? null) : null}
			checkoutPaymentId={session.stripePaymentIntentId}
			estimatedPrice={getLegacySessionEstimatedPrice(session)}
			paidRemainingBalanceAmount={
				receiptAmount !== null && session.paidRemainingBalance
					? (session.remainingBalanceAmount ?? 0)
					: 0
			}
			stripeInvoicesSummary={session.stripeInvoicesSummary}
		/>
	);
}

function PackageSessionProgress({
	label,
	onReceiptSearch,
	receiptNumber
}: {
	label: string | null;
	onReceiptSearch: (searchQuery: string) => void;
	receiptNumber: string | undefined;
}) {
	if (!label) {
		return <p>-</p>;
	}

	if (!receiptNumber) {
		return <p className="text-sm font-medium">{label}</p>;
	}

	return (
		<Button
			type="button"
			variant="link"
			className="h-auto p-0 text-sm font-medium text-foreground select-text"
			onClick={() => onReceiptSearch(formatAdminSearchNarrowQuery("receipt", receiptNumber))}>
			{label}
		</Button>
	);
}

function SessionEditsToggle({
	sessionName,
	badge,
	expanded,
	rowId,
	onToggle
}: {
	sessionName: string;
	badge: ReturnType<typeof summarizeAdminSessionEdits>["badge"];
	expanded: boolean;
	rowId: string;
	onToggle: () => void;
}) {
	return (
		<button
			type="button"
			className="inline-flex cursor-pointer rounded-full focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
			aria-expanded={expanded}
			aria-controls={rowId}
			onClick={onToggle}>
			<Badge className={badge.className}>{badge.label}</Badge>
			<span className="sr-only"> · Edits for {sessionName}</span>
		</button>
	);
}

function SessionDeliverableBadge({
	session,
	isDeliverable,
	onReview
}: {
	session: SessionRecord;
	isDeliverable: boolean;
	onReview: () => void;
}) {
	if (!isDeliverable) return null;

	const status = getDeliverableStatus(session);

	const displayStatus =
		status === "to_edit" && session.assignedEditorTokenIdentifier === undefined
			? "unassigned"
			: status;

	const badge = (
		<Badge
			variant={deliverableStatusBadgeVariantMap[displayStatus]}
			className={deliverableStatusBadgeClassNameMap[displayStatus]}>
			{deliverableStatusLabelMap[displayStatus]}
		</Badge>
	);

	return status === "review" ? (
		<button
			type="button"
			className="cursor-pointer"
			onClick={onReview}>
			{badge}
		</button>
	) : (
		badge
	);
}

export function SessionTableRow({ columnCount, onReceiptSearch, session }: SessionTableRowProps) {
	const [editsExpanded, setEditsExpanded] = useState(false);
	const now = useNow();
	const edits = session.edits?.length ? session.edits : undefined;

	const editsSummary = edits
		? { edits, ...summarizeAdminSessionEdits(session, edits, now) }
		: undefined;

	const editsRowId = `admin-edits-${session._id}`;
	const isDeliverable = isDeliverableSession(session, now);
	const isPastSession = !isUpcomingBooking(session.date, session.time, now);
	const relativeDateLabel = formatBookingRelativeDate(session.date, now);
	const packageSessionProgressLabel = getPackageSessionProgressLabel(session);
	const packageReceiptNumber = session.receiptNumber;
	const assignedEditorDisplayName = session.assignedEditorDisplayName ?? null;

	const pastCellClassName = isPastSession ? "opacity-70" : undefined;
	let assignedEditorContent: ReactNode = null;

	if (assignedEditorDisplayName) {
		assignedEditorContent = (
			<SessionEditorNameCell
				editorName={assignedEditorDisplayName}
				onSearch={onReceiptSearch}
				rowId={session._id}
				showDriveAlert={session.hasDriveWorkflowFailure}
			/>
		);
	} else if (session.hasDriveWorkflowFailure) {
		assignedEditorContent = (
			<p className="flex items-center justify-center gap-1 text-xs text-muted-foreground">
				<DriveWorkflowAttentionIcon />
				<span>Google Drive</span>
			</p>
		);
	}

	return (
		<>
			<TableRow
				data-expanded={editsExpanded}
				className={cn(
					adminSessionTableRowClassName,
					"bg-background hover:bg-background data-[expanded=true]:bg-muted/15 data-[expanded=true]:hover:bg-muted/15",
					isPastSession && "text-muted-foreground",
					edits &&
						"cursor-pointer has-[+tr:last-child[data-session-edits]]:border-b-0 data-[expanded=true]:border-b-0"
				)}
				onClick={
					edits
						? (event) => {
								if (isEditsRowClick(event)) setEditsExpanded((expanded) => !expanded);
							}
						: undefined
				}>
				<TableCell className={cn("text-center", pastCellClassName)}>
					<div className="flex justify-center">
						<StatusIcon
							icon={sessionStatusIconMap[session.status]}
							label={sessionStatusLabelMap[session.status]}
							className={sessionStatusIconClassNameMap[session.status]}
						/>
					</div>
				</TableCell>
				<TableCell className={pastCellClassName}>
					<AdminCustomerCell
						onSearch={onReceiptSearch}
						rowId={session._id}
						session={session}
					/>
				</TableCell>
				<TableCell className={pastCellClassName}>
					<AdminTableInfoPopover
						content={relativeDateLabel}
						className="flex w-full flex-col gap-1 whitespace-normal">
						<p className="font-medium whitespace-nowrap">{formatBookingDateMedium(session.date)}</p>
						<p className="text-sm text-muted-foreground">
							{session.duration
								? `${formatBookingTimeLabel(session.time)} · ${formatAdminDashboardDuration(session.duration)}`
								: formatBookingTimeLabel(session.time)}
						</p>
					</AdminTableInfoPopover>
				</TableCell>
				<TableCell className={pastCellClassName}>
					<AdminSessionServiceCell session={session} />
				</TableCell>
				<TableCell className={pastCellClassName}>
					<AdminContactCell
						onSearch={onReceiptSearch}
						rowId={session._id}
						session={session}
					/>
				</TableCell>
				<TableCell className={cn("text-center", pastCellClassName)}>
					<PackageSessionProgress
						label={packageSessionProgressLabel}
						onReceiptSearch={onReceiptSearch}
						receiptNumber={packageReceiptNumber}
					/>
				</TableCell>
				<TableCell className={pastCellClassName}>
					<SessionMessagesCell
						session={session}
						viewer="admin"
						previewLines={2}
					/>
				</TableCell>
				<TableCell className={cn("text-right tabular-nums", pastCellClassName)}>
					<SessionAmountCell
						rowId={session._id}
						session={session}
					/>
				</TableCell>
				<TableCell>
					<div className="flex flex-col gap-1">
						<div className="flex justify-center">
							{editsSummary ? (
								<SessionEditsToggle
									sessionName={session.name}
									badge={editsSummary.badge}
									expanded={editsExpanded}
									rowId={editsRowId}
									onToggle={() => setEditsExpanded((expanded) => !expanded)}
								/>
							) : (
								<SessionDeliverableBadge
									session={session}
									isDeliverable={isDeliverable}
									onReview={() => openSessionDeliverablesModal(session)}
								/>
							)}
						</div>
						{assignedEditorContent}
					</div>
				</TableCell>
				<TableCell className={pastCellClassName}>
					<AdminCreatedCell timestamp={session.pendingPaymentCreatedAt} />
				</TableCell>
				<TableCell className={adminTableActionsCellClassName}>
					<SessionActionsMenu
						onReceiptSearch={onReceiptSearch}
						session={session}
					/>
				</TableCell>
			</TableRow>
			{editsSummary ? (
				<SessionEditsInsetRow
					colSpan={columnCount}
					id={editsRowId}
					isExpanded={editsExpanded}>
					<AdminSessionEditsTable
						session={session}
						edits={editsSummary.edits}
						editSummaries={editsSummary.editSummaries}
						canSend={isDeliverable}
					/>
				</SessionEditsInsetRow>
			) : null}
		</>
	);
}
