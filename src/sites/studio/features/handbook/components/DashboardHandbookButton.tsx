import { useState } from "react";
import { BookOpen } from "lucide-react";
import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import {
	DashboardHandbookDialog,
	type HandbookRole
} from "#studio/features/handbook/components/DashboardHandbookDialog";

type DashboardHandbookButtonProps = { handbookRole: HandbookRole; allowRoleSwitch?: boolean };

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
				<DashboardHandbookDialog
					open={open}
					onOpenChange={setOpen}
					initialRole={handbookRole}
					allowRoleSwitch={allowRoleSwitch}
				/>
			) : null}
		</>
	);
}
