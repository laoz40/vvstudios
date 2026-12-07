import { create } from "zustand";

import type { ValidatedBookingValues } from "#studio/features/booking-form/lib/booking-form-model";
import type { EmbeddedCheckoutSession } from "#studio/features/booking-form/lib/checkout-session";

export type BookingModalState =
	| { modal: "none" }
	| { modal: "clipsPackageRequirement"; reason: "clipsDeselected" | "selectionBlocked" }
	| { modal: "payment"; checkoutSession: EmbeddedCheckoutSession }
	| { modal: "terms"; pendingValues: ValidatedBookingValues };

const initialState: BookingModalState = { modal: "none" };

export const useBookingModalStore = create<BookingModalState>(() => initialState);

// Zustand merges setState by default. Use replacement mode to discard stale fields
// from previous modal variants and keep BookingModalState's union invariant valid.

export function openClipsPackageRequirementModal() {
	useBookingModalStore.setState(
		{ modal: "clipsPackageRequirement", reason: "selectionBlocked" },
		true
	);
}

export function openClipsPackageDeselectedModal() {
	useBookingModalStore.setState(
		{ modal: "clipsPackageRequirement", reason: "clipsDeselected" },
		true
	);
}

export function openPaymentModal(checkoutSession: EmbeddedCheckoutSession) {
	useBookingModalStore.setState({ modal: "payment", checkoutSession }, true);
}

export function openTermsModal(pendingValues: ValidatedBookingValues) {
	useBookingModalStore.setState({ modal: "terms", pendingValues }, true);
}

export function closeBookingModal() {
	useBookingModalStore.setState(initialState, true);
}
