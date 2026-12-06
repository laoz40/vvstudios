import { useState } from "react";
import type { BookingFormApi } from "#studio/features/booking-form/lib/booking-form-context";
import {
	filterAddonsAvailableForService,
	isPackageUnavailableAddon
} from "#/domain/booking/catalog";
import {
	BOOKING_ADDON_QUANTITY_FIELD_BY_ADDON,
	QUANTITY_TRACKED_ADDONS
} from "#/domain/booking/addon-quantities";
import { type BookingFormValues } from "#studio/features/booking-form/lib/booking-form-model";
import {
	getStoredSavedBookingInfo,
	removeStoredSavedBookingInfo,
	storeSavedBookingInfo,
	toSavedBookingInfo,
	type SavedBookingInfo
} from "#studio/features/booking-form/lib/saved-booking-info";

type UseSavedBookingInfoParams = { formApi: BookingFormApi; onReuseSavedBookingInfo: () => void };

export function useSavedBookingInfo({
	formApi,
	onReuseSavedBookingInfo
}: UseSavedBookingInfoParams) {
	const [savedBookingInfo, setSavedBookingInfo] = useState<SavedBookingInfo | null>(() => {
		const nextSavedBookingInfo = getStoredSavedBookingInfo();

		if (!nextSavedBookingInfo) {
			removeStoredSavedBookingInfo();

			return null;
		}

		return nextSavedBookingInfo;
	});

	const [shouldSaveBookingInfo, setShouldSaveBookingInfo] = useState(savedBookingInfo !== null);

	function persistBookingInfoFromForm(parsedValue: BookingFormValues) {
		if (shouldSaveBookingInfo) {
			const nextSavedBookingInfo = toSavedBookingInfo(parsedValue);
			storeSavedBookingInfo(nextSavedBookingInfo);
			setSavedBookingInfo(nextSavedBookingInfo);

			return;
		}

		removeStoredSavedBookingInfo();
		setSavedBookingInfo(null);
	}

	function handleReuseSavedBookingInfo() {
		if (!savedBookingInfo) {
			return;
		}

		const { bookingMode, packageSize, duration } = savedBookingInfo;
		const service = bookingMode === "package" ? "" : savedBookingInfo.service;

		const addons =
			bookingMode === "package"
				? savedBookingInfo.addons.filter((addon) => !isPackageUnavailableAddon(addon))
				: filterAddonsAvailableForService(service, savedBookingInfo.addons);

		formApi.setFieldValue("bookingMode", bookingMode);
		formApi.setFieldValue("packageSize", packageSize);
		formApi.setFieldValue("service", service);
		formApi.setFieldValue("duration", duration);
		formApi.setFieldValue("addons", addons);

		for (const addon of QUANTITY_TRACKED_ADDONS) {
			const field = BOOKING_ADDON_QUANTITY_FIELD_BY_ADDON[addon];
			formApi.setFieldValue(field, addons.includes(addon) ? savedBookingInfo[field] : "");
		}

		formApi.setFieldValue("name", savedBookingInfo.name);
		formApi.setFieldValue("phone", savedBookingInfo.phone);
		formApi.setFieldValue("accountName", savedBookingInfo.accountName);
		formApi.setFieldValue("abn", savedBookingInfo.abn);
		formApi.setFieldValue("email", savedBookingInfo.email);
		formApi.setFieldValue(
			"notes",
			savedBookingInfo.bookingMode === "single" ? savedBookingInfo.notes : ""
		);
		onReuseSavedBookingInfo();
	}

	function handleRemoveSavedBookingInfo() {
		removeStoredSavedBookingInfo();
		setSavedBookingInfo(null);
		setShouldSaveBookingInfo(false);
	}

	function handleSaveBookingInfoChange(checked: boolean) {
		setShouldSaveBookingInfo(checked);

		if (!checked) {
			removeStoredSavedBookingInfo();
			setSavedBookingInfo(null);
		}
	}

	return {
		handleRemoveSavedBookingInfo,
		handleReuseSavedBookingInfo,
		handleSaveBookingInfoChange,
		persistBookingInfoFromForm,
		savedBookingInfo,
		shouldSaveBookingInfo
	};
}
