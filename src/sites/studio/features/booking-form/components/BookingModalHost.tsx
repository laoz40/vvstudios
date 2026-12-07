import type { ValidatedBookingValues } from "#studio/features/booking-form/lib/booking-form-model";
import { Suspense, lazy } from "react";
import { exhaustiveCheck } from "#/lib/result";

import { ClipsPackageRequirementDialog } from "#studio/features/booking-form/components/ClipsPackageRequirementDialog";
import { TermsDialog } from "#studio/features/booking-form/components/TermsDialog";
import type { EmbeddedCheckoutSession } from "#studio/features/booking-form/lib/checkout-session";
import {
	closeBookingModal,
	useBookingModalStore
} from "#studio/features/booking-form/lib/booking-modal-store";

import { loadBookingPaymentModal } from "#studio/components/booking/load-booking-payment-modal";

const BookingPaymentModal = lazy(loadBookingPaymentModal);

interface BookingModalHostProps {
	isSubmitting: boolean;
	onPaymentClose: (checkoutSession: EmbeddedCheckoutSession) => Promise<void>;
	onTermsConfirm: (values: ValidatedBookingValues) => Promise<void>;
}

export function BookingModalHost({
	isSubmitting,
	onPaymentClose,
	onTermsConfirm
}: BookingModalHostProps) {
	const bookingModalState = useBookingModalStore((state) => state);

	const modal = bookingModalState.modal;

	switch (modal) {
		case "clipsPackageRequirement":
			return <ClipsPackageRequirementDialog reason={bookingModalState.reason} />;

		case "payment":
			return (
				<Suspense fallback={null}>
					<BookingPaymentModal
						clientSecret={bookingModalState.checkoutSession.clientSecret}
						onClose={() => {
							const activeCheckoutSession = bookingModalState.checkoutSession;
							closeBookingModal();
							void onPaymentClose(activeCheckoutSession);
						}}
					/>
				</Suspense>
			);

		case "terms":
			return (
				<TermsDialog
					open
					isSubmitting={isSubmitting}
					onConfirm={() => void onTermsConfirm(bookingModalState.pendingValues)}
					onOpenChange={(open) => {
						if (!open) {
							closeBookingModal();
						}
					}}
				/>
			);

		case "none":
			return null;
		default:
			return exhaustiveCheck(modal);
	}
}
