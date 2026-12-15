import { LoaderCircle } from "lucide-react";
import { Button } from "#/components/ui/button";
import { DASHBOARD_PAGE_SIZE } from "#studio/features/sessions/lib/pagination";
import type { AdminSearchNarrowField } from "#studio/features/admin/lib/admin-search-narrow";
import {
	formatAdminSearchNarrowQuery,
	getActiveAdminSearchPrefix,
	stripAdminSearchPrefix
} from "#studio/features/admin/lib/admin-search-narrow";

interface AdminSearchRefineBannerProps {
	narrowFields: AdminSearchNarrowField[];
	onConfirmLoadAll?: () => void;
	onNarrowSearch: (searchQuery: string) => void;
	searchQuery: string;
	showLoadAllPrompt?: boolean;
	positioning?: "fixed" | "inline";
}

const DEFAULT_EXACT_MATCH_FOOTER_NOTE = "* Requires exact match";

function formatExactMatchTooltip(exactMatchHint: string): string {
	return exactMatchHint.replace(/^\*\s*/, "");
}

export function AdminSearchRefineBanner({
	narrowFields,
	onConfirmLoadAll,
	onNarrowSearch,
	searchQuery,
	showLoadAllPrompt = false,
	positioning = "fixed"
}: AdminSearchRefineBannerProps) {
	const activePrefix = getActiveAdminSearchPrefix(searchQuery, narrowFields);

	const activeField =
		activePrefix === null ? undefined : narrowFields.find((field) => field.prefix === activePrefix);

	const exactMatchFooterNote = activeField?.exactMatch
		? activeField.exactMatchHint
		: DEFAULT_EXACT_MATCH_FOOTER_NOTE;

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

						const exactMatchTooltip = field.exactMatch
							? formatExactMatchTooltip(field.exactMatchHint)
							: undefined;

						return (
							<Button
								key={field.prefix}
								aria-label={exactMatchTooltip ? `${field.label}: ${exactMatchTooltip}` : undefined}
								aria-pressed={isActive}
								className={
									isActive
										? "h-auto px-2.5 py-1 text-sm"
										: "h-auto px-2.5 py-1 text-sm text-foreground"
								}
								size="sm"
								title={exactMatchTooltip}
								type="button"
								variant={isActive ? "default" : "ghost"}
								onClick={() => handleSelectPrefix(field.prefix)}>
								{field.exactMatch ? `${field.label}*` : field.label}
							</Button>
						);
					})}
				</div>
				<div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-border/60 pt-2 text-xs text-muted-foreground">
					{showLoadAllPrompt && onConfirmLoadAll ? (
						<div className="flex flex-wrap items-center gap-1.5">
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
					<span className="ml-auto text-right">{exactMatchFooterNote}</span>
				</div>
			</div>
		</div>
	);
}

interface AdminSearchBatchLoadingControlsProps {
	isPaused: boolean;
	loadedCount: number;
	onContinue: () => void;
	onStop: () => void;
	showStop: boolean;
}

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
