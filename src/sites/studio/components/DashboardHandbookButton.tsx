import { lazy, Suspense, useState } from "react";
import { BookOpen } from "lucide-react";
import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import type { Role } from "#/lib/permissions";

const DashboardHandbookDialog = lazy(() =>
	import("#studio/features/handbook/components/DashboardHandbookDialog").then((module) => ({
		default: module.DashboardHandbookDialog
	}))
);

interface DashboardHandbookButtonProps {
	handbookRole: Role;
	allowRoleSwitch?: boolean;
}

export function DashboardHandbookButton({
	handbookRole,
	allowRoleSwitch = false
}: DashboardHandbookButtonProps) {
	const [open, setOpen] = useState(false);

	return (
		<>
			<Button
				type="button"
				variant="ghost"
				size="sm"
				onClick={() => setOpen(true)}>
				<BookOpen aria-hidden />
				<span>Handbook</span>
				<Badge
					variant="outline"
					className="border-primary/40 bg-primary/10 px-1.5 py-0 text-xs font-medium text-primary">
					New
				</Badge>
			</Button>
			{open ? (
				<Suspense fallback={null}>
					<DashboardHandbookDialog
						open={open}
						onOpenChange={setOpen}
						initialRole={handbookRole}
						allowRoleSwitch={allowRoleSwitch}
					/>
				</Suspense>
			) : null}
		</>
	);
}
