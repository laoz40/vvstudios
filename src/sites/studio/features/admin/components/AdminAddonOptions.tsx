import { useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "#/components/ui/button";
import { AdminAddonLineItemRow } from "#studio/features/admin/components/AdminAddonLineItemRow";
import {
	adminAddonLineItemsFromState,
	adminAddonStateFromLineItems,
	createAdminAddonLineItemDraft,
	type AdminAddonLineItemDraft
} from "#studio/features/admin/lib/admin-addon-line-items";
import { type BookingAddonQuantities } from "#/domain/booking/addon-quantities";
import { type BookingFormValues } from "#studio/features/booking-form/lib/booking-form-model";

export type AdminAddonOptionsProps = {
	initialAddons: BookingFormValues["addons"];
	initialQuantities: BookingAddonQuantities;
	disabled: boolean;
	onChange: (nextValues: { addons: BookingFormValues["addons"] } & BookingAddonQuantities) => void;
};

export function AdminAddonOptions({
	initialAddons,
	initialQuantities,
	disabled,
	onChange
}: AdminAddonOptionsProps) {
	const [lineItemDrafts, setLineItemDrafts] = useState<AdminAddonLineItemDraft[]>(() =>
		adminAddonLineItemsFromState(initialAddons, initialQuantities)
	);

	function updateLineItemDrafts(nextDrafts: AdminAddonLineItemDraft[]) {
		setLineItemDrafts(nextDrafts);
		onChange(adminAddonStateFromLineItems(nextDrafts));
	}

	function updateLineItemDraft(lineItemId: string, update: Partial<AdminAddonLineItemDraft>) {
		updateLineItemDrafts(
			lineItemDrafts.map((draft) => (draft.id === lineItemId ? { ...draft, ...update } : draft))
		);
	}

	function addLineItemDraft() {
		updateLineItemDrafts([...lineItemDrafts, createAdminAddonLineItemDraft()]);
	}

	function removeLineItemDraft(lineItemId: string) {
		if (lineItemDrafts.length === 1) {
			updateLineItemDrafts([createAdminAddonLineItemDraft()]);

			return;
		}

		updateLineItemDrafts(lineItemDrafts.filter((draft) => draft.id !== lineItemId));
	}

	return (
		<section className="grid gap-2">
			<div className="grid gap-2">
				{lineItemDrafts.map((lineItemDraft, index) => (
					<AdminAddonLineItemRow
						key={lineItemDraft.id}
						drafts={lineItemDrafts}
						draft={lineItemDraft}
						index={index}
						isDisabled={disabled}
						onChange={(update) => updateLineItemDraft(lineItemDraft.id, update)}
						onRemove={() => removeLineItemDraft(lineItemDraft.id)}
					/>
				))}
				<div className="flex justify-center">
					<Button
						type="button"
						variant="ghost"
						size="sm"
						disabled={disabled}
						onClick={addLineItemDraft}>
						<Plus className="size-4" />
						Add item
					</Button>
				</div>
			</div>
		</section>
	);
}
