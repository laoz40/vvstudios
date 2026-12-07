import { Label } from "#/components/ui/label";
import { Checkbox } from "#/components/ui/checkbox";
import { Field, FieldContent } from "#/components/ui/field";

export function BookingSavedInfoControls({
	checked,
	onCheckedChange
}: {
	checked: boolean;
	onCheckedChange: (checked: boolean) => void;
}) {
	return (
		<Field
			orientation="horizontal"
			className="items-center! gap-2">
			<Checkbox
				id="save-booking-info"
				checked={checked}
				className="size-5 rounded-full data-[state=checked]:border-transparent"
				onCheckedChange={(value) => onCheckedChange(value === true)}
			/>
			<FieldContent className="justify-center gap-0">
				<Label
					htmlFor="save-booking-info"
					className="cursor-pointer text-sm">
					Save booking information on this device for next time
				</Label>
			</FieldContent>
		</Field>
	);
}
