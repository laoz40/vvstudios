import { useState } from "react";
import { Button } from "#/components/ui/button";
import type { PackageData } from "#studio/features/booking-form/lib/package-scheduling-types";
import { Modal } from "#studio/components/Modal";
import { formatEditingAddonList } from "#/domain/booking/addon-quantities";
import { selectablePillButtonClassName } from "#studio/features/booking-form/lib/booking-form-styles";
import { cn } from "#/lib/utils";

interface PackageSessionDetailsModalProps {
	packageData: PackageData;
}

export function PackageSessionDetailsModal({ packageData }: PackageSessionDetailsModalProps) {
	const [isOpen, setIsOpen] = useState(false);

	return (
		<>
			<Button
				type="button"
				variant="ghost"
				size="sm"
				className={cn(selectablePillButtonClassName, "py-1! text-sm!")}
				onClick={() => {
					setIsOpen(true);
				}}>
				See Details
			</Button>
			<Modal
				open={isOpen}
				onOpenChange={setIsOpen}
				title="Your Package session details"
				closeLabel="Close package session details">
				<dl className="flex flex-col gap-2 text-sm">
					<div className="flex gap-4">
						<dt className="w-36 shrink-0 text-muted-foreground">Session duration</dt>
						<dd className="font-medium">{packageData.duration}</dd>
					</div>
					<div className="flex gap-4">
						<dt className="w-36 shrink-0 text-muted-foreground">Recording space</dt>
						<dd className="font-medium">Choose a space for each session.</dd>
					</div>
					{packageData.addons.length > 0 ? (
						<div className="flex gap-4">
							<dt className="w-36 shrink-0 text-muted-foreground">Add-ons</dt>
							<dd className="font-medium">
								{formatEditingAddonList(packageData.addons, packageData)}
							</dd>
						</div>
					) : null}
				</dl>
			</Modal>
		</>
	);
}
