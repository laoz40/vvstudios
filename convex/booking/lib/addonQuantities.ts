import type { BookingAddon } from "#/domain/booking/catalog";

const CLIENT_ASSETS_EMAIL_ADDONS = new Set<BookingAddon>(["Complete Edit", "Handcrafted Clips"]);

export function bookingRequiresClientAssetsEmail(addons: readonly BookingAddon[]) {
	return addons.some((addon) => CLIENT_ASSETS_EMAIL_ADDONS.has(addon));
}
