import { useSelector } from "@tanstack/react-store";
import { BookingAddonCard } from "#studio/features/booking-form/components/BookingAddonCard";
import { BookingAddonQuantityField } from "#studio/features/booking-form/components/BookingAddonQuantityField";
import { useBookingFormContext } from "#studio/features/booking-form/lib/booking-form-context";
import {
	isAddonAvailableForService,
	isPackageUnavailableAddon,
	type BookingAddon
} from "#/domain/booking/catalog";
import { isQuantityTrackedAddon } from "#/domain/booking/addon-quantities";
import { toggleBookingAddon } from "#studio/features/booking-form/lib/toggle-booking-addon";

interface BookingAddonOptionProps {
	addon: BookingAddon;
	isPackageBooking: boolean;
	shouldShowFieldError: boolean;
}

export function BookingAddonOption({
	addon,
	isPackageBooking,
	shouldShowFieldError
}: BookingAddonOptionProps) {
	const formApi = useBookingFormContext();

	const isAvailable = useSelector(formApi.store, (state) =>
		isAddonAvailableForService(state.values.service, addon)
	);

	const isChecked = useSelector(formApi.store, (state) => state.values.addons.includes(addon));

	if (!isAvailable) {
		return null;
	}

	function handleCheckedChange(_selectedAddon: BookingAddon, checked: boolean) {
		toggleBookingAddon(formApi, addon, checked);
	}

	return (
		<BookingAddonCard
			addon={addon}
			checked={isChecked}
			disabled={isPackageBooking && isPackageUnavailableAddon(addon)}
			onCheckedChange={handleCheckedChange}>
			{isQuantityTrackedAddon(addon) ? (
				<BookingAddonQuantityField
					addon={addon}
					isOpen={isChecked}
					isPackageBooking={isPackageBooking}
					shouldShowFieldError={shouldShowFieldError}
				/>
			) : null}
		</BookingAddonCard>
	);
}
