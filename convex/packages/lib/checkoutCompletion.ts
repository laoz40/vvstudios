import type { BookingAvailabilitySettings } from "#/domain/booking/availability";
import type { PaidPackageResult } from "#convex/packages/lib/payment";

export interface ClaimedCheckoutBaseContext {
	bookingSettings: BookingAvailabilitySettings;
	checkoutReturnOrigin: string;
}

export interface ClaimedCheckoutEmailContext extends ClaimedCheckoutBaseContext {
	paymentResult: PaidPackageResult;
}

export function checkoutReturnOrigin(checkoutReturnUrl: string) {
	return new URL(checkoutReturnUrl).origin;
}
