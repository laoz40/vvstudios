import { useState, type ReactNode } from "react";
import { CircleAlert, ListFilter } from "lucide-react";
import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import { Checkbox } from "#/components/ui/checkbox";
import {
	DropdownMenu,
	DropdownMenuCheckboxItem,
	DropdownMenuContent,
	DropdownMenuGroup,
	DropdownMenuTrigger
} from "#/components/ui/dropdown-menu";
import { Input } from "#/components/ui/input";
import { Label } from "#/components/ui/label";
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
import { AdminInboxAllViewTabs } from "#studio/features/admin/components/AdminInboxAllViewTabs";
import { AdminTableInfoPopover } from "#studio/features/admin/components/AdminTableInfoPopover";
import { StatusIcon } from "#studio/features/admin/components/StatusIcon";
import {
	deliverableStatusBadgeClassNameMap,
	deliverableStatusLabelMap,
	sessionStatusIconClassNameMap,
	sessionStatusIconMap,
	sessionStatusLabelMap
} from "#studio/features/admin/lib/session-edit-status";
import { MockSessionActionsMenu } from "#studio/features/handbook/components/AdminHandbookActionsMenu";
import {
	MockAmountPopover,
	MockPrivacyField,
	type MockAdminSession
} from "#studio/features/handbook/components/AdminHandbookRowParts";
import { SessionServiceCell } from "#studio/features/sessions/components/SessionServiceCell";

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

const COLUMN_WIDTHS: Record<MockAdminTableColumn, string> = {
	status: "w-14",
	customer: "w-40",
	session: "w-36",
	service: "w-44",
	contact: "w-52",
	amount: "w-24",
	deliverables: "w-32",
	actions: "w-12"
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
				<SessionServiceCell session={session} />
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
						<span className="flex max-w-full min-w-0 items-center gap-1">
							{session.hasDriveAlert ? (
								<span className="shrink-0">
									<AdminTableInfoPopover
										content="A Google Drive setup step failed or is incomplete. Open the session menu and select Google Drive folders to see details and retry."
										triggerClassName="inline-flex rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
										<CircleAlert
											aria-hidden
											className="size-3.5 text-destructive"
										/>
									</AdminTableInfoPopover>
								</span>
							) : null}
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
						</span>
					</p>
				</div>
			</TableCell>
		),
		actions: (
			<TableCell key="actions">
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
		<TableRow className="bg-background hover:bg-background">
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
		service: <TableHead key="service">Service</TableHead>,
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
		actions: <TableHead key="actions" />
	};

	return (
		<section className="flex flex-col gap-4">
			{showToolbar ? (
				<div className="flex flex-col gap-3 md:flex-row md:items-center md:gap-4">
					<div className="flex flex-col gap-3 md:flex-row md:items-center md:gap-4">
						<AdminInboxAllViewTabs
							allTabLabel="All sessions"
							view={view}
							onViewChange={onViewChange}
						/>
						<Input
							placeholder="Search sessions..."
							value={searchQuery}
							onChange={(event) => onSearchQueryChange(event.target.value)}
							className="w-full md:w-sm"
						/>
					</div>
					<div className="flex w-full items-center justify-end gap-3 md:ml-auto md:w-auto">
						<DropdownMenu>
							<DropdownMenuTrigger asChild>
								<Button
									type="button"
									variant="outline"
									size="sm"
									className="md:hidden">
									<ListFilter aria-hidden />
									Filters
								</Button>
							</DropdownMenuTrigger>
							<DropdownMenuContent align="end">
								<DropdownMenuGroup>
									<DropdownMenuCheckboxItem
										checked={showUnconfirmed}
										onCheckedChange={setShowUnconfirmed}
										onSelect={(event) => event.preventDefault()}>
										Show unconfirmed
									</DropdownMenuCheckboxItem>
								</DropdownMenuGroup>
							</DropdownMenuContent>
						</DropdownMenu>
						<div className="hidden items-center gap-1.5 md:flex">
							<Checkbox
								id="handbook-show-stale-sessions"
								checked={showUnconfirmed}
								onCheckedChange={(checked) => setShowUnconfirmed(checked === true)}
								className="size-4 rounded-sm"
							/>
							<Label
								htmlFor="handbook-show-stale-sessions"
								className="text-sm font-normal text-muted-foreground">
								Show unconfirmed
							</Label>
						</div>
					</div>
				</div>
			) : null}

			<div className="overflow-x-auto border-y">
				<Table className="w-full table-fixed">
					<colgroup>
						{columns.map((col) => (
							<col
								key={col}
								className={COLUMN_WIDTHS[col]}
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
