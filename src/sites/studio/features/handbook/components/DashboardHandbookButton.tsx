import { useState } from "react";
import { BookOpen } from "lucide-react";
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
				Handbook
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
