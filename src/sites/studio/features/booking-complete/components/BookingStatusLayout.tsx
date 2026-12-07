import { useState, type ReactNode } from "react";
import { useMutation } from "convex/react";
import { toast } from "sonner";
import { BookingOutcomeActions } from "#studio/components/booking/BookingOutcomeActions";
import { CenteredStatusPageShell } from "#studio/components/booking/CenteredStatusPageShell";
import { InstagramRepostPrompt } from "#studio/features/booking-complete/components/InstagramRepostPrompt";
import type {
	BookingStatus,
	InstagramPromptTarget
} from "#studio/features/booking-complete/lib/booking-status";
import { exhaustiveCheck, tryCatch } from "#/lib/result";
import { api } from "#convex/_generated/api";

interface BookingStatusLayoutProps {
	bookingStatus?: BookingStatus["status"];
	canCreateRescheduleLink?: boolean;
	children: ReactNode;
	showActions?: boolean;
	instagramPromptTarget?: InstagramPromptTarget;
	stripeSessionId?: string | null;
}

export function BookingStatusLayout({
	bookingStatus,
	canCreateRescheduleLink = false,
	children,
	showActions = true,
	instagramPromptTarget,
	stripeSessionId
}: BookingStatusLayoutProps): ReactNode {
	const [isCreatingRescheduleLink, setIsCreatingRescheduleLink] = useState(false);

	const createFailedSessionRescheduleLink = useMutation(
		api.sessions.reschedule.createPublicFailedSessionRescheduleLink
	);

	const isFailedBooking = bookingStatus === "failed";

	const resolvedInstagramPromptTarget =
		instagramPromptTarget ??
		((bookingStatus === "confirmed" || bookingStatus === "email_failed") && stripeSessionId
			? { kind: "booking", stripeSessionId }
			: null);

	async function handleRescheduleClick(): Promise<void> {
		if (!stripeSessionId) {
			toast.error("Unable to create a reschedule link for this booking.");

			return;
		}

		setIsCreatingRescheduleLink(true);

		try {
			const [error, result] = await tryCatch(
				createFailedSessionRescheduleLink({ stripeSessionId })
			);

			if (error !== null) {
				const reason = error.reason;

				switch (reason) {
					case "BOOKING_NOT_FOUND":
						toast.error("Unable to find this booking.");

						return;

					case "BOOKING_NOT_FAILED":
					case "BOOKING_NOT_RESCHEDULABLE":
						toast.error("This booking cannot be rescheduled from this page.");

						return;

					case "RESCHEDULE_LINK_EXPIRED":
						toast.error("This booking can no longer be rescheduled online.");

						return;

					case "UNEXPECTED_ERROR":
						toast.error("Something went wrong while creating the reschedule link.");

						return;
					default:
						return exhaustiveCheck(reason);
				}
			}

			window.location.assign(result.rescheduleUrl);
		} finally {
			setIsCreatingRescheduleLink(false);
		}
	}

	return (
		<CenteredStatusPageShell>
			{children}

			{showActions && isFailedBooking ? (
				<BookingOutcomeActions
					outcome="failed"
					className="mt-4"
					reschedule={
						canCreateRescheduleLink && stripeSessionId
							? {
									isCreatingLink: isCreatingRescheduleLink,
									onClick: () => void handleRescheduleClick()
								}
							: undefined
					}
				/>
			) : null}
			{showActions && !isFailedBooking ? (
				<BookingOutcomeActions
					outcome="book-again-home"
					className="mt-4"
					primaryLabel="Make a new booking"
				/>
			) : null}

			{resolvedInstagramPromptTarget ? (
				<div className="mt-8 sm:mt-24">
					<InstagramRepostPrompt target={resolvedInstagramPromptTarget} />
				</div>
			) : null}
		</CenteredStatusPageShell>
	);
}
