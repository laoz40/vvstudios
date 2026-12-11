import { ListFilter } from "lucide-react";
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
import { AdminInboxAllViewTabs } from "#studio/features/admin/components/AdminInboxAllViewTabs";
import { useId, type ComponentProps, type ReactNode } from "react";

const tableFilterConfig = {
	sessions: {
		allTabLabel: "All sessions",
		searchPlaceholder: "Search sessions...",
		staleLabel: "Show unconfirmed"
	},
	packages: {
		allTabLabel: "All packages",
		searchPlaceholder: "Search packages...",
		staleLabel: "Show unconfirmed"
	}
};

export function AdminTableFilters({
	entity,
	searchQuery,
	view,
	showStale,
	onSearchChange,
	onViewChange,
	onShowStaleChange,
	searchLoadingControls
}: {
	entity: keyof typeof tableFilterConfig;
	searchQuery: string;
	view: ComponentProps<typeof AdminInboxAllViewTabs>["view"];
	showStale: boolean;
	onSearchChange: (searchQuery: string) => void;
	onViewChange: ComponentProps<typeof AdminInboxAllViewTabs>["onViewChange"];
	onShowStaleChange: (showStale: boolean) => void;
	searchLoadingControls?: ReactNode;
}) {
	const config = tableFilterConfig[entity];
	const staleId = useId();

	return (
		<div className="flex flex-col gap-3 md:flex-row md:items-center md:gap-4">
			<div className="flex flex-col gap-3 md:flex-row md:items-center md:gap-4">
				<AdminInboxAllViewTabs
					allTabLabel={config.allTabLabel}
					view={view}
					onViewChange={onViewChange}
				/>
				<div className="flex items-center gap-2">
					<Input
						variant="filled"
						placeholder={config.searchPlaceholder}
						value={searchQuery}
						onChange={(event) => onSearchChange(event.target.value)}
						className="w-full md:w-sm"
					/>
					{searchLoadingControls ? (
						<div className="hidden shrink-0 md:block">{searchLoadingControls}</div>
					) : null}
				</div>
			</div>
			<div
				className={
					searchLoadingControls
						? "flex w-full items-center justify-between gap-3 md:ml-auto md:w-auto md:justify-end"
						: "flex w-full items-center justify-end gap-3 md:ml-auto md:w-auto"
				}>
				{searchLoadingControls ? (
					<div className="shrink-0 md:hidden">{searchLoadingControls}</div>
				) : null}
				<div className="flex items-center gap-3">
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
									checked={showStale}
									onCheckedChange={onShowStaleChange}
									onSelect={(event) => event.preventDefault()}>
									{config.staleLabel}
								</DropdownMenuCheckboxItem>
							</DropdownMenuGroup>
						</DropdownMenuContent>
					</DropdownMenu>
					<div className="hidden items-center gap-1.5 md:flex">
						<Checkbox
							id={staleId}
							checked={showStale}
							onCheckedChange={(checked) => onShowStaleChange(checked === true)}
							variant="compact"
						/>
						<Label
							htmlFor={staleId}
							className="text-sm font-normal text-muted-foreground">
							{config.staleLabel}
						</Label>
					</div>
				</div>
			</div>
		</div>
	);
}
