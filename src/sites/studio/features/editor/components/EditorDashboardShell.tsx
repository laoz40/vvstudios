import { EditorDeliverablesPermission } from "#studio/features/editor/lib/editor-deliverables-permission";
import { useUser } from "@clerk/clerk-react";
import { usePaginatedQuery } from "convex/react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "#/components/ui/tabs";
import { api } from "#convex/_generated/api";
import { DashboardSignOutButton } from "#studio/components/DashboardSignOutButton";
import { InfiniteScrollSentinel } from "#studio/components/InfiniteScrollSentinel";
import { DashboardLoadingState } from "#studio/features/auth/components/DashboardLoadingState";
import { EditorSessionsTable } from "#studio/features/editor/components/EditorSessionsTable";
import { DASHBOARD_PAGE_SIZE } from "#studio/features/sessions/lib/pagination";
import { DashboardHandbookButton } from "#studio/components/DashboardHandbookButton";

export function EditorDashboardShell({ maySendDeliverables }: { maySendDeliverables: boolean }) {
	const { user } = useUser();

	const sessions = usePaginatedQuery(
		api.sessions.admin.listEditorSessions,
		{},
		{ initialNumItems: DASHBOARD_PAGE_SIZE }
	);

	const email = user?.primaryEmailAddress?.emailAddress ?? user?.emailAddresses[0]?.emailAddress;
	const activeSessions = sessions.results.filter((session) => session.editStatus !== "completed");

	const completedSessions = sessions.results.filter(
		(session) => session.editStatus === "completed"
	);

	if (sessions.status === "LoadingFirstPage") {
		return (
			<DashboardLoadingState
				dashboardRole="editor"
				stage="loading-data"
			/>
		);
	}

	return (
		<EditorDeliverablesPermission value={maySendDeliverables}>
			<main className="relative flex min-h-screen flex-col gap-5 bg-background p-3 pb-8 md:gap-6 md:p-4 lg:px-6">
				<Tabs
					defaultValue="edits"
					className="contents">
					<header className="flex items-start justify-between gap-4">
						<TabsList variant="line">
							<TabsTrigger value="edits">Edits</TabsTrigger>
							<TabsTrigger value="history">History</TabsTrigger>
						</TabsList>

						<div className="flex flex-wrap items-center gap-2">
							<DashboardHandbookButton handbookRole="editor" />
							<span title={`Signed in as ${email ?? "Unknown user"}`}>
								<DashboardSignOutButton />
							</span>
						</div>
					</header>

					<TabsContent value="edits">
						<EditorSessionsTable
							sessions={activeSessions}
							emptyState="edits"
						/>
					</TabsContent>
					<TabsContent value="history">
						<EditorSessionsTable
							sessions={completedSessions}
							emptyState="history"
						/>
					</TabsContent>
				</Tabs>

				<InfiniteScrollSentinel
					canLoadMore={sessions.status === "CanLoadMore"}
					isLoadingMore={sessions.status === "LoadingMore"}
					onLoadMore={() => sessions.loadMore(DASHBOARD_PAGE_SIZE)}
				/>
			</main>
		</EditorDeliverablesPermission>
	);
}
