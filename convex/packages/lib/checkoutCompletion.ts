import type { BookingAvailabilitySettings } from "#/domain/booking/availability";
import type { PaidPackageResult } from "#convex/packages/lib/payment";

export type ClaimedCheckoutEmailContext = {
	bookingSettings: BookingAvailabilitySettings;
	checkoutReturnOrigin: string;
	paymentResult: PaidPackageResult;
};

export function checkoutReturnOrigin(checkoutReturnUrl: string) {
	return new URL(checkoutReturnUrl).origin;
}
