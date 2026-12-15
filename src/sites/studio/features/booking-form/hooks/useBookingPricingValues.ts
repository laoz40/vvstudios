import { useSelector } from "@tanstack/react-store";
import { useBookingFormContext } from "#studio/features/booking-form/lib/booking-form-context";
import type { BookingFormValues } from "#studio/features/booking-form/lib/booking-form-model";

interface BookingPricingFields {
	addons: BookingFormValues["addons"];
	bookingMode: BookingFormValues["bookingMode"];
	clipsPackageQuantity: BookingFormValues["clipsPackageQuantity"];
	completeEditQuantity: BookingFormValues["completeEditQuantity"];
	duration: BookingFormValues["duration"];
	essentialEditQuantity: BookingFormValues["essentialEditQuantity"];
	handcraftedClipsQuantity: BookingFormValues["handcraftedClipsQuantity"];
	packageSize: BookingFormValues["packageSize"];
	service: BookingFormValues["service"];
}

function getBookingPricingFields(values: BookingFormValues): BookingPricingFields {
	return {
		addons: values.addons,
		bookingMode: values.bookingMode,
		clipsPackageQuantity: values.clipsPackageQuantity,
		completeEditQuantity: values.completeEditQuantity,
		duration: values.duration,
		essentialEditQuantity: values.essentialEditQuantity,
		handcraftedClipsQuantity: values.handcraftedClipsQuantity,
		packageSize: values.packageSize,
		service: values.service
	};
}

function getBookingPricingKey(fields: BookingPricingFields): string {
	return [
		fields.bookingMode,
		fields.packageSize,
		fields.duration,
		fields.service,
		fields.addons.join("\0"),
		fields.essentialEditQuantity,
		fields.completeEditQuantity,
		fields.clipsPackageQuantity,
		fields.handcraftedClipsQuantity
	].join("|");
}

function areBookingPricingFieldsEqual(
	left: BookingPricingFields,
	right: BookingPricingFields
): boolean {
	return getBookingPricingKey(left) === getBookingPricingKey(right);
}

export function useBookingPricingValues(): BookingPricingFields {
	const formApi = useBookingFormContext();

	return useSelector(formApi.store, (state) => getBookingPricingFields(state.values), {
		compare: areBookingPricingFieldsEqual
	});
}
