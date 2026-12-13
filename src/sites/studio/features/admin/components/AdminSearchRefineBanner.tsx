import { LoaderCircle } from "lucide-react";
import { Button } from "#/components/ui/button";
import { DASHBOARD_PAGE_SIZE } from "#studio/features/sessions/lib/pagination";
import type { AdminSearchNarrowField } from "#studio/features/admin/lib/admin-search-narrow";
import {
	formatAdminSearchNarrowQuery,
	getActiveAdminSearchPrefix,
	stripAdminSearchPrefix
} from "#studio/features/admin/lib/admin-search-narrow";

type AdminSearchRefineBannerProps = {
	narrowFields: AdminSearchNarrowField[];
	onConfirmLoadAll?: () => void;
	onNarrowSearch: (searchQuery: string) => void;
	searchQuery: string;
	showLoadAllPrompt?: boolean;
	positioning?: "fixed" | "inline";
};

export function AdminSearchRefineBanner({
	narrowFields,
	onConfirmLoadAll,
	onNarrowSearch,
	searchQuery,
	showLoadAllPrompt = false,
	positioning = "fixed"
}: AdminSearchRefineBannerProps) {
	const activePrefix = getActiveAdminSearchPrefix(searchQuery, narrowFields);

	function handleClearPrefix() {
		if (activePrefix === null) {
			return;
		}

		onNarrowSearch(stripAdminSearchPrefix(searchQuery));
	}

	function handleSelectPrefix(prefix: string) {
		if (activePrefix === prefix) {
			onNarrowSearch(stripAdminSearchPrefix(searchQuery));

			return;
		}

		onNarrowSearch(formatAdminSearchNarrowQuery(prefix, searchQuery));
	}

	return (
		<div
			className={
				positioning === "fixed"
					? "pointer-events-none fixed inset-x-0 bottom-0 z-50 flex justify-center p-3 pb-6 md:p-4"
					: "sticky bottom-0 z-10 flex justify-center pt-2"
			}
			role="region"
			aria-label="Search filters">
			<div className="pointer-events-auto flex w-full max-w-3xl flex-col gap-2 rounded-lg border bg-surface-subtle px-4 py-3 shadow-lg">
				<div className="flex flex-wrap items-center gap-1">
					<span className="mr-1 text-sm font-medium text-muted-foreground">Filter by:</span>
					<Button
						aria-pressed={activePrefix === null}
						className={
							activePrefix === null
								? "h-auto px-2.5 py-1 text-sm"
								: "h-auto px-2.5 py-1 text-sm text-foreground"
						}
						size="sm"
						type="button"
						variant={activePrefix === null ? "default" : "ghost"}
						onClick={handleClearPrefix}>
						All
					</Button>
					{narrowFields.map((field) => {
						const isActive = activePrefix === field.prefix;

						return (
							<Button
								key={field.prefix}
								aria-pressed={isActive}
								className={
									isActive
										? "h-auto px-2.5 py-1 text-sm"
										: "h-auto px-2.5 py-1 text-sm text-foreground"
								}
								size="sm"
								type="button"
								variant={isActive ? "default" : "ghost"}
								onClick={() => handleSelectPrefix(field.prefix)}>
								{field.label}
							</Button>
						);
					})}
				</div>
				{showLoadAllPrompt && onConfirmLoadAll ? (
					<div className="flex flex-wrap items-center gap-1.5 border-t border-border/60 pt-2 text-xs text-muted-foreground">
						<span>Showing first {DASHBOARD_PAGE_SIZE} matches</span>
						<span aria-hidden="true">·</span>
						<Button
							className="h-auto p-0 text-xs text-destructive"
							size="xs"
							type="button"
							variant="link"
							onClick={onConfirmLoadAll}>
							Load all
						</Button>
					</div>
				) : null}
			</div>
		</div>
	);
}

type AdminSearchBatchLoadingControlsProps = {
	isPaused: boolean;
	loadedCount: number;
	onContinue: () => void;
	onStop: () => void;
	showStop: boolean;
};

export function AdminSearchBatchLoadingControls({
	isPaused,
	loadedCount,
	onContinue,
	onStop,
	showStop
}: AdminSearchBatchLoadingControlsProps) {
	if (isPaused) {
		return (
			<div className="flex shrink-0 items-center gap-1">
				<span className="text-sm whitespace-nowrap text-muted-foreground">
					{loadedCount} loaded
				</span>
				<Button
					className="h-auto px-2 py-1 text-sm"
					size="sm"
					type="button"
					variant="ghost"
					onClick={onContinue}>
					Continue
				</Button>
			</div>
		);
	}

	return (
		<div
			className="flex shrink-0 items-center gap-1"
			role="status">
			<LoaderCircle
				className="size-4 animate-spin text-muted-foreground"
				aria-hidden
			/>
			<span className="text-sm whitespace-nowrap text-muted-foreground">Loading</span>
			{showStop ? (
				<Button
					className="h-auto px-2 py-1 text-sm"
					size="sm"
					type="button"
					variant="ghost"
					onClick={onStop}>
					Stop
				</Button>
			) : null}
		</div>
	);
}
