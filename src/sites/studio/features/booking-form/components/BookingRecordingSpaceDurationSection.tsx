import { useSelector } from "@tanstack/react-store";
import { FieldDescription, FieldError, FieldLegend, FieldSet } from "#/components/ui/field";
import { RadioGroup, RadioGroupItem } from "#/components/ui/radio-group";
import { BookingSelectionCheck } from "#studio/features/booking-form/components/BookingSelectionCheck";
import { RecordingSpaceField } from "#studio/features/booking-form/components/RecordingSpaceField";
import { useBookingFormContext } from "#studio/features/booking-form/lib/booking-form-context";
import {
	getCardStateClassName,
	sectionHeadingClassName,
	transitionClassName
} from "#studio/features/booking-form/lib/booking-form-styles";
import {
	bookingFieldBlurValidator,
	toFieldErrorObjects,
	type BookingFormValues
} from "#studio/features/booking-form/lib/booking-form-model";
import { isDurationOption } from "#/domain/booking/catalog";
import { DURATION_PRICES } from "#/domain/booking/price-constants";
import { formatBookingPrice } from "#/domain/booking/money";
import { syncAddonsForService } from "#studio/features/booking-form/lib/sync-addons-for-service";
import { toOptionId } from "#studio/lib/bookingdatetime";
import { cn } from "#/lib/utils";

const sectionCopy = {
	recordingSpaceLabel: "Recording Space",
	durationLabel: "Session Duration *",
	recordingSpaceNote:
		"Each session includes three Sony cameras, up to four RØDE PodMics, and cinematic overhead lighting."
} as const;

type DurationOption = {
	value: BookingFormValues["duration"];
	label: string;
	originalPrice: string;
	discountedPrice: string;
	priceNote?: string;
	badgeLabel?: string;
};

const durationOptions: DurationOption[] = [
	{
		value: "1h" as const,
		label: "1 Hour",
		originalPrice: formatBookingPrice(DURATION_PRICES["1h"]),
		discountedPrice: formatBookingPrice(DURATION_PRICES["1h"]),
		priceNote: "Standard rate"
	},
	{
		value: "2h" as const,
		label: "2 Hours",
		originalPrice: formatBookingPrice(DURATION_PRICES["1h"] * 2),
		discountedPrice: formatBookingPrice(DURATION_PRICES["2h"]),
		badgeLabel: "MOST POPULAR"
	},
	{
		value: "3h" as const,
		label: "3 Hours",
		originalPrice: formatBookingPrice(DURATION_PRICES["1h"] * 3),
		discountedPrice: formatBookingPrice(DURATION_PRICES["3h"])
	}
] as const;

export function BookingRecordingSpaceDurationSection() {
	const formApi = useBookingFormContext();
	const submissionAttempts = useSelector(formApi.store, (state) => state.submissionAttempts);

	const isPackageBooking = useSelector(
		formApi.store,
		(state) => state.values.bookingMode === "package"
	);

	const shouldShowFieldError = submissionAttempts > 0;

	return (
		<>
			<formApi.Field
				name="duration"
				validators={bookingFieldBlurValidator("duration")}>
				{(field) => (
					<section
						data-field-name="duration"
						className="scroll-mt-32 space-y-1 sm:scroll-mt-40">
						<FieldSet className="gap-1">
							<FieldLegend className={sectionHeadingClassName}>
								{sectionCopy.durationLabel}
							</FieldLegend>
							<RadioGroup
								value={field.state.value}
								onValueChange={(value) => {
									if (isDurationOption(value)) {
										field.handleChange(value);
										field.handleBlur();
									}
								}}
								className="grid gap-4 sm:grid-cols-3">
								{durationOptions.map((option) => {
									const isSelected = field.state.value === option.value;
									const hasDiscount = option.originalPrice !== option.discountedPrice;

									return (
										<div key={option.value}>
											<RadioGroupItem
												value={option.value}
												id={`duration-${toOptionId(option.value)}`}
												className="peer sr-only size-0"
											/>
											<label
												htmlFor={`duration-${toOptionId(option.value)}`}
												className={cn(
													"pressable relative flex cursor-pointer items-center justify-between gap-3 rounded-lg border bg-input/30 p-4 shadow-lg shadow-background/25 peer-focus-visible:border-primary peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-background",
													transitionClassName,
													getCardStateClassName(isSelected),
													isSelected && "shadow-primary/20"
												)}>
												{option.badgeLabel ? (
													<span className="absolute -top-2 -right-2 rounded-full bg-primary px-3 py-1 text-[10px] leading-none font-semibold text-primary-foreground">
														{option.badgeLabel}
													</span>
												) : null}
												<div>
													<p className="text-base font-semibold text-foreground">{option.label}</p>
													<div className="flex items-baseline gap-1.5 whitespace-nowrap">
														<p className="text-base font-semibold text-primary">
															{option.discountedPrice}
														</p>
														{hasDiscount ? (
															<p className="text-base font-light text-muted-foreground line-through">
																{option.originalPrice}
															</p>
														) : null}
													</div>
												</div>
												{isSelected ? <BookingSelectionCheck /> : null}
											</label>
										</div>
									);
								})}
							</RadioGroup>
							{field.state.meta.isBlurred || shouldShowFieldError ? (
								<FieldError errors={toFieldErrorObjects(field.state.meta.errors)} />
							) : null}
						</FieldSet>
					</section>
				)}
			</formApi.Field>

			<formApi.Field
				name="service"
				validators={bookingFieldBlurValidator("service")}>
				{(field) => (
					<RecordingSpaceField
						disabled={isPackageBooking}
						idPrefix="service"
						label={`${sectionCopy.recordingSpaceLabel}${isPackageBooking ? "" : " *"}`}
						value={field.state.value}
						onChange={(value) => {
							field.handleChange(value);
							field.handleBlur();
							syncAddonsForService(formApi, value);
						}}>
						<FieldDescription className="mt-2! text-pretty italic">
							{isPackageBooking
								? "Recording space and/or Remote Podcast addon is selected when you schedule your sessions."
								: sectionCopy.recordingSpaceNote}
						</FieldDescription>
						{field.state.meta.isBlurred || shouldShowFieldError ? (
							<FieldError errors={toFieldErrorObjects(field.state.meta.errors)} />
						) : null}
					</RecordingSpaceField>
				)}
			</formApi.Field>
		</>
	);
}
