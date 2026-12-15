import { MockConversation } from "#studio/features/handbook/components/SessionMessagesMock";
import { cn } from "#/lib/utils";
import {
	adminSessionTableRowClassName,
	adminTableActionsCellClassName,
	adminTableActionsColumnClassName
} from "#studio/features/admin/lib/admin-table-styles";
import { useState, type ReactNode } from "react";
import { Badge } from "#/components/ui/badge";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow
} from "#/components/ui/table";
import {
	AdminTableInlineFieldSeparator,
	SortHeaderButton
} from "#studio/features/admin/components/AdminDashboardTableUtils";
import { AdminTableFilters } from "#studio/features/admin/components/AdminTableFilters";
import { AdminTableInfoPopover } from "#studio/features/admin/components/AdminTableInfoPopover";
import { StatusIcon } from "#studio/features/admin/components/StatusIcon";
import {
	deliverableStatusBadgeClassNameMap,
	deliverableStatusLabelMap,
	sessionStatusIconClassNameMap,
	sessionStatusIconMap,
	sessionStatusLabelMap
} from "#studio/features/sessions/lib/edit-status-display";
import { MockSessionActionsMenu } from "#studio/features/handbook/components/AdminHandbookActionsMenu";
import {
	MockAmountPopover,
	MockPrivacyField,
	type MockAdminSession
} from "#studio/features/handbook/components/AdminHandbookRowParts";
import { AdminSessionServiceCell } from "#studio/features/admin/components/AdminSessionServiceCell";

export {
	INITIAL_MOCK_ADMIN_SESSIONS,
	type MockAdminSession
} from "#studio/features/handbook/components/AdminHandbookRowParts";

export type MockAdminTableColumn =
	| "status"
	| "customer"
	| "session"
	| "service"
	| "contact"
	| "amount"
	| "deliverables"
	| "messages"
	| "actions";

const DEFAULT_COLUMNS: MockAdminTableColumn[] = [
	"status",
	"customer",
	"session",
	"service",
	"contact",
	"amount",
	"deliverables",
	"actions"
];

const EMPTY_REVEALED_IDS: string[] = [];

const COLUMN_WEIGHTS: Record<MockAdminTableColumn, number> = {
	status: 14,
	customer: 40,
	session: 36,
	service: 44,
	contact: 52,
	amount: 24,
	deliverables: 32,
	messages: 52,
	actions: 0
};

function MockAdminSessionRow({
	session,
	columns,
	isBlurred,
	onReveal,
	onSearchQueryChange,
	onUpdateSession,
	archiveOnlyMenu
}: {
	session: MockAdminSession;
	columns: MockAdminTableColumn[];
	isBlurred: boolean;
	onReveal: () => void;
	onSearchQueryChange: (query: string) => void;
	onUpdateSession: (id: string, patch: Partial<MockAdminSession>) => void;
	archiveOnlyMenu: boolean;
}) {
	const cellMap: Record<MockAdminTableColumn, ReactNode> = {
		status: (
			<TableCell
				key="status"
				className="text-center">
				<div className="flex justify-center">
					<StatusIcon
						icon={sessionStatusIconMap.confirmed}
						label={sessionStatusLabelMap.confirmed}
						className={sessionStatusIconClassNameMap.confirmed}
					/>
				</div>
			</TableCell>
		),
		customer: (
			<TableCell key="customer">
				<div className="flex min-w-0 flex-col gap-1 whitespace-normal">
					<p className="min-w-0 truncate font-medium">
						<MockPrivacyField
							isBlurred={isBlurred}
							onReveal={onReveal}
							fieldLabel="customer name"
							searchPrefix="name"
							value={session.name}
							onSearch={onSearchQueryChange}
						/>
					</p>
					<p className="min-w-0 truncate text-sm">
						<MockPrivacyField
							isBlurred={isBlurred}
							onReveal={onReveal}
							fieldLabel="account name"
							searchPrefix="account"
							value={session.account}
							additionalFields={[{ fieldLabel: "ABN", searchPrefix: "abn", value: session.abn }]}
							onSearch={onSearchQueryChange}
						/>
					</p>
				</div>
			</TableCell>
		),
		session: (
			<TableCell key="session">
				<AdminTableInfoPopover
					content={session.relativeDate}
					className="flex w-full flex-col gap-1 whitespace-normal">
					<p className="font-medium whitespace-nowrap">{session.dateDisplay}</p>
					<p className="text-sm text-muted-foreground">{session.timeDisplay}</p>
				</AdminTableInfoPopover>
			</TableCell>
		),
		service: (
			<TableCell key="service">
				<AdminSessionServiceCell session={session} />
			</TableCell>
		),
		contact: (
			<TableCell key="contact">
				<div className="flex min-w-0 flex-col gap-1 whitespace-normal">
					<p className="min-w-0 truncate font-medium">
						<MockPrivacyField
							isBlurred={isBlurred}
							onReveal={onReveal}
							fieldLabel="email"
							searchPrefix="email"
							value={session.email}
							onSearch={onSearchQueryChange}
						/>
					</p>
					<p className="flex min-w-0 items-baseline text-sm">
						<span className="shrink-0 whitespace-nowrap">
							<MockPrivacyField
								isBlurred={isBlurred}
								onReveal={onReveal}
								fieldLabel="phone number"
								searchPrefix="phone"
								value={session.phone}
								onSearch={onSearchQueryChange}
							/>
						</span>
						<AdminTableInlineFieldSeparator />
						<span className="min-w-0 flex-1 truncate">
							<MockPrivacyField
								isBlurred={isBlurred}
								onReveal={onReveal}
								fieldLabel="Instagram handle"
								searchPrefix="ig"
								value={session.ig}
								onSearch={onSearchQueryChange}
							/>
						</span>
					</p>
				</div>
			</TableCell>
		),
		amount: (
			<TableCell
				key="amount"
				className="text-right tabular-nums">
				<MockAmountPopover
					session={session}
					isBlurred={isBlurred}
					onReveal={onReveal}
				/>
			</TableCell>
		),
		deliverables: (
			<TableCell key="deliverables">
				<div className="flex flex-col gap-1">
					<div className="flex justify-center">
						<Badge className={deliverableStatusBadgeClassNameMap[session.deliverableStatus]}>
							{deliverableStatusLabelMap[session.deliverableStatus]}
						</Badge>
					</div>
					<p className="flex w-full min-w-0 justify-center text-xs">
						<span className="min-w-0 truncate">
							<MockPrivacyField
								isBlurred={isBlurred}
								onReveal={onReveal}
								fieldLabel="editor name"
								searchPrefix="editor"
								value={session.editor}
								className="text-xs underline-offset-2"
								onSearch={onSearchQueryChange}
							/>
						</span>
					</p>
				</div>
			</TableCell>
		),
		messages: (
			<TableCell key="messages">
				<MockConversation
					name={session.name}
					date={session.date}
					viewer="admin"
					previewLines={2}
					messages={session.messages ?? []}
					onReply={(message) =>
						onUpdateSession(session.id, { messages: [...(session.messages ?? []), message] })
					}
				/>
			</TableCell>
		),
		actions: (
			<TableCell
				key="actions"
				className={adminTableActionsCellClassName}>
				<MockSessionActionsMenu
					session={session}
					onSearch={onSearchQueryChange}
					onUpdateSession={onUpdateSession}
					archiveOnly={archiveOnlyMenu}
				/>
			</TableCell>
		)
	};

	return (
		<TableRow className={cn(adminSessionTableRowClassName, "bg-background hover:bg-background")}>
			{columns.map((col) => cellMap[col])}
		</TableRow>
	);
}

export function AdminMockSessionsTable({
	sessions,
	view,
	onViewChange,
	searchQuery,
	onSearchQueryChange,
	columns = DEFAULT_COLUMNS,
	isPrivacyOn = false,
	revealedIds = EMPTY_REVEALED_IDS,
	onRevealRow,
	onUpdateSession,
	showToolbar = true,
	archiveOnlyMenu = false
}: {
	sessions: MockAdminSession[];
	view: "inbox" | "all";
	onViewChange: (view: "inbox" | "all") => void;
	searchQuery: string;
	onSearchQueryChange: (query: string) => void;
	columns?: MockAdminTableColumn[];
	isPrivacyOn?: boolean;
	revealedIds?: string[];
	onRevealRow?: (id: string) => void;
	onUpdateSession: (id: string, patch: Partial<MockAdminSession>) => void;
	showToolbar?: boolean;
	archiveOnlyMenu?: boolean;
}) {
	const [showUnconfirmed, setShowUnconfirmed] = useState(false);
	const [sortDesc, setSortDesc] = useState(false);

	const totalColumnWeight = columns.reduce((total, col) => total + COLUMN_WEIGHTS[col], 0);

	const sorted = sessions.toSorted((a, b) => {
		const diff = a.date.localeCompare(b.date);

		return sortDesc ? -diff : diff;
	});

	const headerMap: Record<MockAdminTableColumn, ReactNode> = {
		status: (
			<TableHead
				key="status"
				className="text-center">
				Status
			</TableHead>
		),
		customer: <TableHead key="customer">Customer</TableHead>,
		session: (
			<TableHead key="session">
				<SortHeaderButton
					label="Session"
					isActive={true}
					isDescending={sortDesc}
					isLoading={false}
					onClick={() => setSortDesc((current) => !current)}
				/>
			</TableHead>
		),
		service: <TableHead key="service">Services</TableHead>,
		contact: <TableHead key="contact">Contact</TableHead>,
		amount: (
			<TableHead
				key="amount"
				className="text-right">
				Amount
			</TableHead>
		),
		deliverables: (
			<TableHead
				key="deliverables"
				className="text-center">
				Deliverables
			</TableHead>
		),
		messages: <TableHead key="messages">Messages</TableHead>,
		actions: <TableHead key="actions" />
	};

	return (
		<section className="flex flex-col gap-4">
			{showToolbar ? (
				<AdminTableFilters
					entity="sessions"
					searchQuery={searchQuery}
					view={view}
					showStale={showUnconfirmed}
					onSearchChange={onSearchQueryChange}
					onViewChange={onViewChange}
					onShowStaleChange={setShowUnconfirmed}
				/>
			) : null}

			<div className="overflow-x-auto border-y">
				<Table className="w-full table-fixed">
					<colgroup>
						{columns.map((col) => (
							<col
								key={col}
								className={col === "actions" ? adminTableActionsColumnClassName : undefined}
								style={
									col === "actions"
										? undefined
										: { width: `${(COLUMN_WEIGHTS[col] / totalColumnWeight) * 100}%` }
								}
							/>
						))}
					</colgroup>
					<TableHeader>
						<TableRow>{columns.map((col) => headerMap[col])}</TableRow>
					</TableHeader>
					<TableBody>
						{sorted.length === 0 ? (
							<TableRow>
								<TableCell
									colSpan={columns.length}
									className="h-24 text-center text-muted-foreground">
									No sessions yet.
								</TableCell>
							</TableRow>
						) : (
							sorted.map((session) => (
								<MockAdminSessionRow
									key={session.id}
									session={session}
									columns={columns}
									isBlurred={isPrivacyOn && !revealedIds.includes(session.id)}
									onReveal={() => onRevealRow?.(session.id)}
									onSearchQueryChange={onSearchQueryChange}
									onUpdateSession={onUpdateSession}
									archiveOnlyMenu={archiveOnlyMenu}
								/>
							))
						)}
					</TableBody>
				</Table>
			</div>
		</section>
	);
}
