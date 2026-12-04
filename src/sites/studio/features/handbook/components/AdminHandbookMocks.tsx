import { useState } from "react";
import { Button } from "#/components/ui/button";
import { parseAdminSearchDateValue } from "#convex/shared/lib/adminSearch/adminSearchDateParse";
import {
	ADMIN_SESSION_SEARCH_NARROW_FIELDS,
	formatAdminSearchNarrowQuery
} from "#studio/features/admin/lib/admin-search-narrow";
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

type SamplePrefixKey = keyof typeof SAMPLE_PREFIX_READERS;

function isSamplePrefixKey(prefix: string): prefix is SamplePrefixKey {
	return prefix in SAMPLE_PREFIX_READERS;
}

export function matchesMockAdminSearch(row: MockAdminSession, rawQuery: string): boolean {
	const trimmed = rawQuery.trim().toLowerCase();

	if (!trimmed) return true;

	const colonIndex = trimmed.indexOf(":");

	if (colonIndex > 0) {
		const prefix = trimmed.slice(0, colonIndex);
		const value = trimmed.slice(colonIndex + 1).trim();

		if (!value) return true;

		if (prefix === "date") {
			const parsedRange = parseAdminSearchDateValue(value, {
				now: new Date(Date.UTC(2026, 4, 12, 2, 0)),
				timeZone: "Australia/Sydney"
			});

			if (parsedRange !== null) {
				const sessionUtcMs = Date.parse(`${row.date}T00:00:00+10:00`);

				return sessionUtcMs >= parsedRange.rangeStart && sessionUtcMs < parsedRange.rangeEnd;
			}

			return row.date.toLowerCase().includes(value);
		}

		if (isSamplePrefixKey(prefix)) {
			return SAMPLE_PREFIX_READERS[prefix](row).toLowerCase().includes(value);
		}
	}

	return Object.values(SAMPLE_PREFIX_READERS).some((read) =>
		read(row).toLowerCase().includes(trimmed)
	);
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
				<div
					className="sticky bottom-0 z-10 flex justify-center pt-2"
					role="region"
					aria-label="Search refinement">
					<div className="flex w-full max-w-3xl flex-col gap-2 rounded-lg border bg-surface-subtle p-4 shadow-lg">
						<p className="text-sm text-foreground">
							This search has many matches. Before you continue, narrow it down by:
						</p>
						<div className="flex flex-wrap items-center gap-x-1 gap-y-1">
							{ADMIN_SESSION_SEARCH_NARROW_FIELDS.map((field) => (
								<Button
									key={field.prefix}
									className="h-auto px-2 py-1 text-sm text-foreground"
									size="sm"
									type="button"
									variant="ghost"
									onClick={() =>
										setQuery(formatAdminSearchNarrowQuery(field.prefix, trimmedQuery))
									}>
									{field.label}
								</Button>
							))}
							<Button
								className="h-auto px-2 py-1 text-sm text-destructive hover:bg-transparent hover:text-destructive"
								size="sm"
								type="button"
								variant="ghost"
								onClick={() => setBannerDismissed(true)}>
								Load everything
							</Button>
						</div>
					</div>
				</div>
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
