import { PACKAGE_SIZES } from "#/domain/booking/price-constants";
import { z } from "zod";
import {
	ADDON_OPTIONS,
	BOOKING_MODES,
	DELIVERABLE_COUNT_OPTIONS,
	DURATION_OPTIONS,
	SERVICES
} from "#/domain/booking/catalog";
import { type BookingFormValues } from "#studio/features/booking-form/lib/booking-form-model";

const SAVED_BOOKING_INFO_STORAGE_KEY = "vvstudios.booking.saved-info";

const availabilityRateLimitKeyStorageKey = "vvstudios.availabilityRateLimitKey";

const savedBookingInfoSchema = z.object({
	bookingMode: z.enum(BOOKING_MODES).default("single"),
	packageSize: z.literal(["", ...PACKAGE_SIZES]).default(""),
	service: z.union([z.literal(""), z.enum(SERVICES)]),
	duration: z.union([z.literal(""), z.enum(DURATION_OPTIONS)]),
	addons: z.array(z.enum(ADDON_OPTIONS)),
	essentialEditQuantity: z.union([z.literal(""), z.enum(DELIVERABLE_COUNT_OPTIONS)]).default(""),
	completeEditQuantity: z.union([z.literal(""), z.enum(DELIVERABLE_COUNT_OPTIONS)]).default(""),
	clipsPackageQuantity: z.union([z.literal(""), z.enum(DELIVERABLE_COUNT_OPTIONS)]).default(""),
	handcraftedClipsQuantity: z.union([z.literal(""), z.enum(DELIVERABLE_COUNT_OPTIONS)]).default(""),
	name: z.string(),
	phone: z.string(),
	accountName: z.string(),
	abn: z.string(),
	email: z.string(),
	notes: z.string()
});

export type SavedBookingInfo = z.infer<typeof savedBookingInfoSchema>;

function parseSavedBookingInfo(rawValue: string | null) {
	if (!rawValue) {
		return null;
	}

	try {
		return savedBookingInfoSchema.parse(JSON.parse(rawValue));
	} catch {
		return null;
	}
}

export function toSavedBookingInfo(values: BookingFormValues): SavedBookingInfo {
	return {
		bookingMode: values.bookingMode || "single",
		packageSize: values.packageSize,
		service: values.service,
		duration: values.duration,
		addons: [...values.addons],
		essentialEditQuantity: values.essentialEditQuantity ?? "",
		completeEditQuantity: values.completeEditQuantity ?? "",
		clipsPackageQuantity: values.clipsPackageQuantity ?? "",
		handcraftedClipsQuantity: values.handcraftedClipsQuantity ?? "",
		name: values.name,
		phone: values.phone,
		accountName: values.accountName,
		abn: values.abn ?? "",
		email: values.email,
		notes: values.bookingMode === "single" ? values.notes : ""
	};
}

function getLocalStorage() {
	try {
		return typeof window === "undefined" ? null : window.localStorage;
	} catch {
		return null;
	}
}

export function getStoredSavedBookingInfo() {
	try {
		return parseSavedBookingInfo(
			getLocalStorage()?.getItem(SAVED_BOOKING_INFO_STORAGE_KEY) ?? null
		);
	} catch {
		return null;
	}
}

export function storeSavedBookingInfo(savedBookingInfo: SavedBookingInfo) {
	try {
		getLocalStorage()?.setItem(SAVED_BOOKING_INFO_STORAGE_KEY, JSON.stringify(savedBookingInfo));
	} catch {
		// Ignore storage failures so booking can continue without persistence.
	}
}

export function removeStoredSavedBookingInfo() {
	try {
		getLocalStorage()?.removeItem(SAVED_BOOKING_INFO_STORAGE_KEY);
	} catch {
		// Ignore storage failures so booking can continue without persistence.
	}
}

export function getAvailabilityRateLimitKey() {
	const localStorage = getLocalStorage();

	if (!localStorage) {
		return "";
	}

	const nextKey = window.crypto.randomUUID();

	try {
		const existingKey = localStorage.getItem(availabilityRateLimitKeyStorageKey);

		if (existingKey) {
			return existingKey;
		}

		localStorage.setItem(availabilityRateLimitKeyStorageKey, nextKey);
	} catch {
		// Ignore storage failures so availability can still load without persistence.
	}

	return nextKey;
}
