import { useState } from "react";
import { parseAdminSearchDateValue } from "#/domain/admin-search/adminSearchDateParse";
import { parseAdminSearchQuery } from "#/domain/admin-search/adminSearchQuery";
import { AdminSearchRefineBanner } from "#studio/features/admin/components/AdminSearchRefineBanner";
import { ADMIN_SESSION_SEARCH_NARROW_FIELDS } from "#studio/features/admin/lib/admin-search-narrow";
import {
	AdminMockSessionsTable,
	INITIAL_MOCK_ADMIN_SESSIONS,
	type MockAdminSession,
	type MockAdminTableColumn
} from "#studio/features/handbook/components/AdminHandbookShared";

const SEARCH_COLUMNS: MockAdminTableColumn[] = [
	"status",
	"customer",
	"session",
	"contact",
	"deliverables"
];

const CLICKABLE_COLUMNS: MockAdminTableColumn[] = [
	"status",
	"customer",
	"session",
	"service",
	"contact",
	"amount",
	"deliverables"
];

const SAMPLE_PREFIX_READERS = {
	name: (row: MockAdminSession) => row.name,
	account: (row: MockAdminSession) => row.account,
	email: (row: MockAdminSession) => row.email,
	phone: (row: MockAdminSession) => row.phone,
	receipt: (row: MockAdminSession) => row.receipt,
	ig: (row: MockAdminSession) => row.ig,
	editor: (row: MockAdminSession) => row.editor,
	abn: (row: MockAdminSession) => row.abn,
	date: (row: MockAdminSession) => row.date
} as const;

export function matchesMockAdminSearch(row: MockAdminSession, rawQuery: string): boolean {
	const query = parseAdminSearchQuery(rawQuery);

	if (query.kind === "blob") {
		const text = query.text.toLowerCase();

		return Object.values(SAMPLE_PREFIX_READERS).some((read) =>
			read(row).toLowerCase().includes(text)
		);
	}

	if (query.kind === "date") {
		const parsedRange = parseAdminSearchDateValue(query.value, {
			now: Temporal.Instant.from("2026-05-12T02:00:00Z"),
			timeZone: "Australia/Sydney"
		});

		if (parsedRange !== null) {
			const sessionUtcMs = Temporal.Instant.from(`${row.date}T00:00:00+10:00`).epochMilliseconds;

			return sessionUtcMs >= parsedRange.rangeStart && sessionUtcMs < parsedRange.rangeEnd;
		}
	}

	const value = SAMPLE_PREFIX_READERS[query.kind](row).toLowerCase();

	return value.includes(query.value.toLowerCase());
}

export function AdminSearchPrefixesMock() {
	const [sessions, setSessions] = useState<MockAdminSession[]>(INITIAL_MOCK_ADMIN_SESSIONS);
	const [view, setView] = useState<"inbox" | "all">("all");
	const [query, setQuery] = useState("Sam");
	const [bannerDismissed, setBannerDismissed] = useState(false);

	const filteredRows = sessions.filter((row) => {
		if (view === "inbox" && row.archived) return false;

		return matchesMockAdminSearch(row, query);
	});

	const trimmedQuery = query.trim();

	const showRefineBanner =
		!bannerDismissed && trimmedQuery.length > 0 && !trimmedQuery.includes(":");

	function handleUpdateSession(id: string, patch: Partial<MockAdminSession>) {
		setSessions((current) => current.map((row) => (row.id === id ? { ...row, ...patch } : row)));
	}

	return (
		<div className="relative flex flex-col gap-4">
			<AdminMockSessionsTable
				sessions={filteredRows}
				view={view}
				onViewChange={setView}
				searchQuery={query}
				columns={SEARCH_COLUMNS}
				onSearchQueryChange={(nextQuery) => {
					setQuery(nextQuery);
					setBannerDismissed(false);
				}}
				onUpdateSession={handleUpdateSession}
			/>

			{showRefineBanner ? (
				<AdminSearchRefineBanner
					positioning="inline"
					narrowFields={ADMIN_SESSION_SEARCH_NARROW_FIELDS}
					searchQuery={trimmedQuery}
					onNarrowSearch={setQuery}
					onConfirmLoadAll={() => setBannerDismissed(true)}
				/>
			) : null}
		</div>
	);
}

export function AdminClickableCellsMock() {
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
			columns={CLICKABLE_COLUMNS}
			onSearchQueryChange={setQuery}
			onUpdateSession={handleUpdateSession}
		/>
	);
}
