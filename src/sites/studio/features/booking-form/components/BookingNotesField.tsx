import { BOOKING_NOTES_MAX_LENGTH } from "#studio/features/booking-form/lib/booking-form-model";
import type { ReactNode } from "react";
import { Field, FieldLabel, FieldLegend, FieldSet } from "#/components/ui/field";
import { Textarea } from "#/components/ui/textarea";
import {
	fieldSetClassName,
	fieldStackClassName,
	sectionLegendClassName,
	formControlShadowClassName
} from "#studio/features/booking-form/lib/booking-form-styles";

interface BookingNotesFieldProps {
	children?: ReactNode;
	disabled?: boolean;
	value: string;
	onBlur?: () => void;
	onChange: (value: string) => void;
}

export function BookingNotesField({
	children,
	disabled = false,
	value,
	onBlur,
	onChange
}: BookingNotesFieldProps) {
	return (
		<FieldSet className={fieldSetClassName}>
			<FieldLegend className={sectionLegendClassName}>Session Notes + Questions</FieldLegend>
			<Field
				className={fieldStackClassName}
				data-field-name="notes">
				<FieldLabel
					htmlFor="notes"
					className="sr-only">
					Session Notes + Questions
				</FieldLabel>
				<Textarea
					id="notes"
					name="notes"
					autoComplete="off"
					value={value}
					disabled={disabled}
					placeholder="Number of people, remote guest details, or session questions..."
					className={formControlShadowClassName}
					maxLength={BOOKING_NOTES_MAX_LENGTH}
					onChange={(event) => onChange(event.target.value)}
					onBlur={onBlur}
					rows={2}
				/>
				{children}
			</Field>
		</FieldSet>
	);
}
