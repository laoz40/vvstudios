import { useRef, useState } from "react";
import { useForm } from "@tanstack/react-form";
import { ClientOnly, createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";
import { BookingModeSection } from "#studio/features/booking-form/components/BookingModeSection";
import { BookingPackageSection } from "#studio/features/booking-form/components/BookingPackageSection";
import { BookingContactSection } from "#studio/features/booking-form/components/BookingContactSection";
import { BookingRecordingSpaceDurationSection } from "#studio/features/booking-form/components/BookingRecordingSpaceDurationSection.tsx";
import { BookingAddonsSection } from "#studio/features/booking-form/components/BookingAddonsSection.tsx";
import { BookingModalHost } from "#studio/features/booking-form/components/BookingModalHost";
import { BookingSavedInfoControls } from "#studio/features/booking-form/components/BookingSavedInfoControls";
import { BookingDateTimeSection } from "#studio/features/booking-form/components/BookingDateTimeSection";
import { CompleteBookingScrollShortcut } from "#studio/features/booking-form/components/CompleteBookingScrollShortcut";
import { BookingSummary } from "#studio/features/booking-form/components/BookingSummary";
import {
	BookingFormContext,
	type BookingFormApi
} from "#studio/features/booking-form/lib/booking-form-context";
import { INITIAL_FORM, bookingSchema } from "#studio/features/booking-form/lib/booking-form-model";
import { useBookingSubmit } from "#studio/features/booking-form/hooks/useBookingSubmit";
import { BookingSavedInfoBanner } from "#studio/features/booking-form/components/BookingSavedInfoBanner";
import { useSavedBookingInfo } from "#studio/features/booking-form/hooks/useSavedBookingInfo";
import { Button } from "#/components/ui/button";
import { FieldGroup } from "#/components/ui/field";
import { buildSeoHead, seoMetadata } from "#/lib/seo";
import { useBookingCheckoutClose } from "#studio/features/booking-form/hooks/useBookingCheckoutClose";
import { scrollToFirstBookingFormError } from "#studio/features/booking-form/lib/form-error-scroll";
import { cn } from "#/lib/utils";
import { landingSectionHeadingClassName } from "#studio/lib/landing-styles";

export const Route = createFileRoute("/_public/_convex/book")({
	head: () => buildSeoHead(seoMetadata.book),
	component: BookingPage
});

function BookingPage() {
	const handlePaymentModalClose = useBookingCheckoutClose();

	const formRef = useRef<HTMLFormElement>(null);
	const dateTimeSectionRef = useRef<HTMLDivElement>(null);
	const completeBookingButtonRef = useRef<HTMLDivElement>(null);
	const [scrollShortcutVisible, setScrollShortcutVisible] = useState(false);

	const formApi: BookingFormApi = useForm({
		defaultValues: INITIAL_FORM,
		validators: { onSubmit: bookingSchema },
		onSubmit: ({ value }) => {
			bookingSubmit.handleSubmit(value);
		}
	});

	const savedInfo = useSavedBookingInfo({
		formApi,
		onReuseSavedBookingInfo: () => setScrollShortcutVisible(true)
	});

	const bookingSubmit = useBookingSubmit(savedInfo.persistBookingInfoFromForm);

	return (
		<main className="mx-auto flex min-h-dvh max-w-4xl flex-col gap-8 px-4 pt-8 pb-12 sm:pt-10">
			<div>
				<h1 className={cn(landingSectionHeadingClassName, "text-center")}>Studio Hire Booking</h1>
			</div>
			<ClientOnly>
				{savedInfo.savedBookingInfo ? (
					<BookingSavedInfoBanner
						onRemove={savedInfo.handleRemoveSavedBookingInfo}
						onReuse={savedInfo.handleReuseSavedBookingInfo}
					/>
				) : null}
			</ClientOnly>

			<BookingFormContext value={formApi}>
				<form
					ref={formRef}
					onSubmit={(event) => {
						event.preventDefault();
						event.stopPropagation();
						void formApi
							.handleSubmit()
							.then(() => {
								if (!formApi.state.isValid) {
									scrollToFirstBookingFormError(formRef);
								}
							})
							.catch((submissionError) => {
								const message =
									submissionError instanceof Error
										? submissionError.message
										: "Something went wrong.";

								toast.error(message);
							});
					}}
					className="flex flex-col gap-10">
					<FieldGroup className="flex flex-col gap-8 md:gap-12">
						<div>
							<BookingModeSection />
							<BookingPackageSection />
						</div>
						<BookingRecordingSpaceDurationSection />
						<BookingAddonsSection />
						<BookingDateTimeSection dateTimeSectionRef={dateTimeSectionRef} />
						<BookingContactSection />
					</FieldGroup>

					<ClientOnly>
						<BookingSavedInfoControls
							checked={savedInfo.shouldSaveBookingInfo}
							onCheckedChange={savedInfo.handleSaveBookingInfoChange}
						/>
					</ClientOnly>

					<div
						ref={completeBookingButtonRef}
						className="space-y-12">
						<BookingSummary />
						<Button
							type="submit"
							className="mb-20 h-12 w-full rounded-lg text-base font-bold! tracking-wider shadow-lg shadow-primary/45"
							disabled={bookingSubmit.isSubmitting}>
							{bookingSubmit.isSubmitting ? "PROCESSING" : "COMPLETE BOOKING"}
						</Button>
					</div>
				</form>
				<CompleteBookingScrollShortcut
					dateTimeSectionRef={dateTimeSectionRef}
					completeBookingTargetRef={completeBookingButtonRef}
					visible={scrollShortcutVisible}
				/>
			</BookingFormContext>
			<BookingModalHost
				isSubmitting={bookingSubmit.isSubmitting}
				onPaymentClose={handlePaymentModalClose}
				onTermsConfirm={bookingSubmit.handleTermsConfirm}
			/>
		</main>
	);
}
