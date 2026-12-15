import { useRef, useState, type MouseEvent } from "react";
import { DashboardSignOutButton } from "#studio/components/DashboardSignOutButton";
import {
	AdminAvailabilitySettingsButton,
	AdminAvailabilitySettingsDialog
} from "#studio/features/admin/components/AdminAvailabilitySettings";
import { AdminPrivacyToggle } from "#studio/features/admin/components/AdminPrivacyToggle";
import { AdminDashboardMenu } from "#studio/features/admin/components/AdminDashboardMenu";
import { DashboardHandbookButton } from "#studio/components/DashboardHandbookButton";
import { AdminDashboardTabs } from "#studio/features/admin/components/AdminDashboardTabs";
import type { AdminDashboardView } from "#studio/features/admin/lib/admin-dashboard-store";

interface AdminDashboardShellProps {
	activeView: AdminDashboardView;
	email: string | null;
	onActiveViewChange: (view: AdminDashboardView) => void;
}

export function AdminDashboardShell({
	activeView,
	email,
	onActiveViewChange
}: AdminDashboardShellProps) {
	const [isAvailabilityOpen, setIsAvailabilityOpen] = useState(false);
	const availabilityTrigger = useRef<HTMLButtonElement>(null);

	function openAvailabilitySettings(event: MouseEvent<HTMLButtonElement>) {
		availabilityTrigger.current = event.currentTarget;
		setIsAvailabilityOpen(true);
	}

	return (
		<>
			<div className="absolute top-3 right-3 md:hidden">
				<AdminDashboardMenu
					email={email}
					onOpenAvailabilitySettings={openAvailabilitySettings}
				/>
			</div>
			<section className="flex flex-col gap-4 pr-14 md:gap-5 md:pr-0">
				<div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
					<AdminDashboardTabs
						activeView={activeView}
						onActiveViewChange={onActiveViewChange}
					/>

					<div className="hidden md:block">
						<div className="flex flex-wrap items-center gap-2">
							<DashboardHandbookButton
								handbookRole="admin"
								allowRoleSwitch
							/>
							<AdminPrivacyToggle />
							<AdminAvailabilitySettingsButton onClick={openAvailabilitySettings} />
							<span title={`Signed in as ${email ?? "Unknown user"}`}>
								<DashboardSignOutButton />
							</span>
						</div>
					</div>
				</div>
			</section>
			<AdminAvailabilitySettingsDialog
				isOpen={isAvailabilityOpen}
				setIsOpen={setIsAvailabilityOpen}
				triggerRef={availabilityTrigger}
			/>
		</>
	);
}
