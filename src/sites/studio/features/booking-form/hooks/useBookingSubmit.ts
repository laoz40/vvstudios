import { useState } from "react";
import { useAction } from "convex/react";
import { toast } from "sonner";
import { api } from "#convex/_generated/api";
import { loadBookingPaymentModal } from "#studio/components/booking/load-booking-payment-modal";
import {
	bookingSchema,
	type BookingFormValues,
	type ValidatedBookingValues
} from "#studio/features/booking-form/lib/booking-form-model";
import { pickBookingAddonQuantities } from "#/domain/booking/addon-quantities";
import {
	openPaymentModal,
	openTermsModal
} from "#studio/features/booking-form/lib/booking-modal-store";
import {
	createPackageToastMessages,
	startCheckoutToastMessages
} from "#studio/features/booking-form/lib/booking-page-errors";
import { tryCatch } from "#/lib/result";

export function useBookingSubmit(persistBookingInfo: (values: ValidatedBookingValues) => void) {
	const createEmbeddedCheckoutSession = useAction(
		api.stripe.checkout.createEmbeddedCheckoutSession
	);

	const createPackageCheckoutSession = useAction(api.packages.payment.createPackageCheckoutSession);
	const [isSubmitting, setIsSubmitting] = useState(false);

	function handleSubmit(values: BookingFormValues) {
		if (isSubmitting) {
			return;
		}

		const pendingValues = bookingSchema.parse(values);
		void loadBookingPaymentModal();
		openTermsModal(pendingValues);
	}

	async function handleTermsConfirm(pendingValues: ValidatedBookingValues) {
		if (isSubmitting) {
			return;
		}

		setIsSubmitting(true);

		const addonQuantities = pickBookingAddonQuantities(pendingValues);

		const checkoutDetails = {
			name: pendingValues.name,
			phone: pendingValues.phone,
			accountName: pendingValues.accountName,
			abn: pendingValues.abn,
			email: pendingValues.email,
			duration: pendingValues.duration,
			addons: pendingValues.addons,
			essentialEditQuantity: addonQuantities.essentialEditQuantity || undefined,
			completeEditQuantity: addonQuantities.completeEditQuantity || undefined,
			clipsPackageQuantity: addonQuantities.clipsPackageQuantity || undefined,
			handcraftedClipsQuantity: addonQuantities.handcraftedClipsQuantity || undefined
		};

		try {
			if (pendingValues.bookingMode === "package") {
				const { packageSize } = pendingValues;

				if (!packageSize) {
					return;
				}

				const [error, session] = await tryCatch(
					createPackageCheckoutSession({
						...checkoutDetails,
						notes: pendingValues.notes,
						packageSize
					})
				);

				if (error !== null) {
					toast.error(createPackageToastMessages[error.reason]);

					return;
				}

				persistBookingInfo({ ...pendingValues, notes: "" });
				openPaymentModal({
					kind: "package",
					packageId: session.packageId,
					clientSecret: session.clientSecret,
					stripeSessionId: session.stripeSessionId
				});

				return;
			}

			const [error, session] = await tryCatch(
				createEmbeddedCheckoutSession({
					...checkoutDetails,
					date: pendingValues.date,
					time: pendingValues.time,
					service: pendingValues.service,
					notes: pendingValues.notes
				})
			);

			if (error !== null) {
				toast.error(startCheckoutToastMessages[error.reason]);

				return;
			}

			persistBookingInfo(pendingValues);
			openPaymentModal({
				kind: "session",
				bookingId: session.bookingId,
				clientSecret: session.clientSecret,
				stripeSessionId: session.stripeSessionId
			});
		} finally {
			setIsSubmitting(false);
		}
	}

	return { handleSubmit, handleTermsConfirm, isSubmitting };
}
