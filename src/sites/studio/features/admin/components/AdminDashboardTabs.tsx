import { Tabs, TabsList, TabsTrigger } from "#/components/ui/tabs";

import type { AdminDashboardView } from "#studio/features/admin/lib/admin-dashboard-store";

interface AdminDashboardTabsProps {
	activeView: AdminDashboardView;
	onActiveViewChange: (view: AdminDashboardView) => void;
}

export function AdminDashboardTabs({ activeView, onActiveViewChange }: AdminDashboardTabsProps) {
	function handleValueChange(value: string) {
		if (value === "sessions" || value === "packages" || value === "contractors") {
			onActiveViewChange(value);
		}
	}

	return (
		<Tabs
			value={activeView}
			onValueChange={handleValueChange}>
			<TabsList variant="line">
				<TabsTrigger value="sessions">Sessions</TabsTrigger>
				<TabsTrigger value="packages">Packages</TabsTrigger>
				<TabsTrigger value="contractors">Contractors</TabsTrigger>
			</TabsList>
		</Tabs>
	);
}
