import { useState } from "react";
import { CalendarCog, LogOut } from "lucide-react";
import { AnimatedIconButton } from "#/components/AnimatedIconButton";
import { Button } from "#/components/ui/button";
import EyeIcon from "#/components/ui/eye-icon";
import EyeOffIcon from "#/components/ui/eye-off-icon";
import { Tabs, TabsList, TabsTrigger } from "#/components/ui/tabs";
import { matchesMockAdminSearch } from "#studio/features/handbook/components/AdminHandbookMocks";
import {
	AdminMockSessionsTable,
	INITIAL_MOCK_ADMIN_SESSIONS,
	type MockAdminSession,
	type MockAdminTableColumn
} from "#studio/features/handbook/components/AdminHandbookShared";

const MENU_AND_ARCHIVE_COLUMNS: MockAdminTableColumn[] = [
	"status",
	"customer",
	"session",
	"deliverables",
	"actions"
];

const PRIVACY_COLUMNS: MockAdminTableColumn[] = [
	"status",
	"customer",
	"contact",
	"amount",
	"deliverables"
];

export function AdminOtherMenuMock() {
	const [sessions, setSessions] = useState<MockAdminSession[]>(INITIAL_MOCK_ADMIN_SESSIONS);
	const [view, setView] = useState<"inbox" | "all">("all");
	const [query, setQuery] = useState("");

	const filteredRows = sessions.filter((row) => {
		if (view === "inbox" && row.archived) return false;

		return matchesMockAdminSearch(row, query);
	});

	function handleUpdateSession(id: string, patch: Partial<MockAdminSession>) {
		setSessions((current) => current.map((row) => (row.id === id ? { ...row, ...patch } : row)));
	}

	return (
		<AdminMockSessionsTable
			sessions={filteredRows}
			view={view}
			onViewChange={setView}
			searchQuery={query}
			columns={["status", "customer", "session", "deliverables", "messages", "actions"]}
			onSearchQueryChange={setQuery}
			onUpdateSession={handleUpdateSession}
		/>
	);
}

export function AdminPrivacyModeMock() {
	const [sessions, setSessions] = useState<MockAdminSession[]>(INITIAL_MOCK_ADMIN_SESSIONS);
	const [view, setView] = useState<"inbox" | "all">("all");
	const [query, setQuery] = useState("");
	const [isPrivacyOn, setIsPrivacyOn] = useState(true);
	const [revealedIds, setRevealedIds] = useState<string[]>(["2"]);

	const filteredRows = sessions.filter((row) => {
		if (view === "inbox" && row.archived) return false;

		return matchesMockAdminSearch(row, query);
	});

	function handleRevealRow(rowId: string) {
		if (!isPrivacyOn) return;

		setRevealedIds((current) => (current.includes(rowId) ? current : [...current, rowId]));
	}

	function handleTogglePrivacy() {
		setIsPrivacyOn((enabled) => {
			if (enabled) {
				setRevealedIds([]);
			}

			return !enabled;
		});
	}

	function handleUpdateSession(id: string, patch: Partial<MockAdminSession>) {
		setSessions((current) => current.map((row) => (row.id === id ? { ...row, ...patch } : row)));
	}

	return (
		<div className="flex flex-col gap-5">
			<div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
				<Tabs value="sessions">
					<TabsList variant="line">
						<TabsTrigger value="sessions">Sessions</TabsTrigger>
						<TabsTrigger
							value="packages"
							disabled>
							Packages
						</TabsTrigger>
						<TabsTrigger
							value="contractors"
							disabled>
							Contractors
						</TabsTrigger>
					</TabsList>
				</Tabs>

				<div className="flex flex-wrap items-center gap-2">
					<AnimatedIconButton
						type="button"
						variant="ghost"
						size="sm"
						iconPosition="before"
						aria-pressed={isPrivacyOn}
						onClick={handleTogglePrivacy}
						icon={isPrivacyOn ? EyeOffIcon : EyeIcon}
						iconProps={{ size: 16, "aria-hidden": true, className: "shrink-0 text-current" }}>
						<button type="button">{isPrivacyOn ? "Privacy on" : "Privacy off"}</button>
					</AnimatedIconButton>
					<Button
						type="button"
						variant="ghost"
						size="sm"
						disabled>
						<CalendarCog aria-hidden />
						Availability
					</Button>
					<Button
						type="button"
						variant="ghost"
						size="sm"
						disabled>
						<LogOut aria-hidden />
						Sign out
					</Button>
				</div>
			</div>

			<AdminMockSessionsTable
				sessions={filteredRows}
				view={view}
				onViewChange={setView}
				searchQuery={query}
				columns={PRIVACY_COLUMNS}
				onSearchQueryChange={setQuery}
				isPrivacyOn={isPrivacyOn}
				revealedIds={revealedIds}
				onRevealRow={handleRevealRow}
				onUpdateSession={handleUpdateSession}
			/>
		</div>
	);
}

export function AdminInboxArchiveMock() {
	const [sessions, setSessions] = useState<MockAdminSession[]>(INITIAL_MOCK_ADMIN_SESSIONS);
	const [view, setView] = useState<"inbox" | "all">("inbox");
	const [query, setQuery] = useState("");

	const filteredRows = sessions.filter((row) => {
		if (view === "inbox" && row.archived) return false;

		return matchesMockAdminSearch(row, query);
	});

	function handleUpdateSession(id: string, patch: Partial<MockAdminSession>) {
		setSessions((current) => current.map((row) => (row.id === id ? { ...row, ...patch } : row)));
	}

	return (
		<AdminMockSessionsTable
			sessions={filteredRows}
			view={view}
			onViewChange={setView}
			searchQuery={query}
			columns={MENU_AND_ARCHIVE_COLUMNS}
			onSearchQueryChange={setQuery}
			onUpdateSession={handleUpdateSession}
			archiveOnlyMenu={true}
		/>
	);
}
