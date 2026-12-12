import { BookingOutcomeActions } from "#studio/components/booking/BookingOutcomeActions";
import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useAction, useQuery } from "convex/react";
import { toast } from "sonner";
import { Button } from "#/components/ui/button";
import { api } from "#convex/_generated/api";
import { studioSite } from "#/config/sites";
import { StudioLoadingState } from "#studio/components/StudioLoadingState";
import { CenteredStatusPageShell } from "#studio/components/booking/CenteredStatusPageShell";
import { BookingDateTimePicker } from "#studio/features/booking-form/components/BookingDateTimePicker";
import { RescheduleConfirmationDialog } from "#studio/features/reschedule/components/RescheduleConfirmationDialog";
import { RescheduleBookingSummary } from "#studio/features/reschedule/components/RescheduleBookingSummary";
import { formatBookingTimeRange, formatTimestampDateLong } from "#/domain/time/studio-time";
import { formatBookingDateSummary, formatBookingTimestampTime } from "#studio/lib/bookingdatetime";
import { useRescheduleAvailability } from "#studio/features/booking-form/hooks/useRescheduleAvailability";
import { tryCatch } from "#/lib/result";
import { buildNoIndexHead } from "#/lib/seo";
import { getRescheduleUpdateToastMessage } from "#studio/features/booking-form/lib/reschedule-errors";

export const Route = createFileRoute("/_public/_convex/reschedule/$token")({
	head: () => buildNoIndexHead("Reschedule Booking | VV Studios"),
	component: ReschedulePage
});

function ReschedulePage() {
	const { token } = Route.useParams();
	const navigate = useNavigate();

	const rescheduleSession = useAction(api.googleCalendar.calendar.rescheduleSession);

	const getRescheduleBooking = useQuery(api.sessions.reschedule.getRescheduleSessionByToken, {
		token
	});

	const bookingDuration = getRescheduleBooking?.[1]?.session.duration ?? "";

	const {
		availability,
		hasCompleteSelection,
		invalidLinkMessage,
		selectedDateValue,
		selectedTime,
		handleDateChange,
		handleTimeChange,
		timeSelectionMessage
	} = useRescheduleAvailability({ duration: bookingDuration, token });

	const [isUpdatingBooking, setIsUpdatingBooking] = useState(false);
	const [confirmation, setConfirmation] = useState<{ date: string; time: string } | null>(null);

	if (getRescheduleBooking === undefined) {
		return (
			<CenteredStatusPageShell>
				<StudioLoadingState label="Loading your session..." />
			</CenteredStatusPageShell>
		);
	}

	const [error, data] = getRescheduleBooking;

	if (isUpdatingBooking) {
		return (
			<CenteredStatusPageShell>
				<StudioLoadingState label="Updating your booking..." />
			</CenteredStatusPageShell>
		);
	}

	if (error !== null) {
		return (
			<CenteredStatusPageShell>
				<div>
					<h1 className="text-4xl font-semibold tracking-tight">
						This reschedule link is no longer valid.
					</h1>
					<p className="mt-4 text-muted-foreground">
						Please use the reschedule button in your latest booking email.
					</p>
				</div>
				<BookingOutcomeActions
					outcome="failed"
					className="mt-4"
				/>
			</CenteredStatusPageShell>
		);
	}

	const booking = data.session;

	async function navigateToRescheduleComplete(bookingId: string): Promise<void> {
		await navigate({
			to: studioSite.routes.rescheduleComplete,
			search: { booking_id: bookingId },
			replace: true
		});
	}

	function handleRequestUpdateBooking(): void {
		if (!hasCompleteSelection) {
			toast.error("Please choose a new date and time first.");

			return;
		}

		setConfirmation({ date: selectedDateValue, time: selectedTime });
	}

	async function handleConfirmUpdateBooking(): Promise<void> {
		if (!confirmation || isUpdatingBooking) {
			return;
		}

		if (
			!hasCompleteSelection ||
			confirmation.date !== selectedDateValue ||
			confirmation.time !== selectedTime
		) {
			setConfirmation(null);
			toast.error("Please choose an available date and time again.");

			return;
		}

		setIsUpdatingBooking(true);

		try {
			const [rescheduleError, result] = await tryCatch(
				rescheduleSession({ date: confirmation.date, time: confirmation.time, token })
			);

			if (rescheduleError !== null) {
				toast.error(getRescheduleUpdateToastMessage(rescheduleError));

				return;
			}

			setConfirmation(null);
			await navigateToRescheduleComplete(result.bookingId);
		} finally {
			setIsUpdatingBooking(false);
		}
	}

	if (invalidLinkMessage !== null) {
		return (
			<CenteredStatusPageShell>
				<div>
					<h1 className="text-4xl font-semibold tracking-tight">{invalidLinkMessage.title}</h1>
					<p className="mt-4 text-muted-foreground">{invalidLinkMessage.description}</p>
				</div>
				<BookingOutcomeActions
					outcome="failed"
					className="mt-4"
				/>
			</CenteredStatusPageShell>
		);
	}

	return (
		<CenteredStatusPageShell className="max-w-4xl">
			<div>
				<h1 className="font-brand text-left text-5xl leading-none uppercase md:text-center md:text-6xl">
					Reschedule your booking
				</h1>

				<RescheduleBookingSummary
					addons={booking.addons}
					date={booking.date}
					duration={booking.duration}
					service={booking.service}
					time={booking.time}
				/>

				<div className="mt-12">
					<BookingDateTimePicker
						availability={availability}
						duration={booking.duration}
						onDateChange={handleDateChange}
						onTimeChange={handleTimeChange}
						selectedTime={selectedTime}
						timeSelectionMessage={timeSelectionMessage}
					/>
				</div>

				<div className="mt-6">
					<Button
						type="button"
						className="h-12 w-full rounded-lg text-base font-bold! tracking-wider shadow-lg shadow-primary/45"
						disabled={!hasCompleteSelection || isUpdatingBooking}
						onClick={handleRequestUpdateBooking}>
						UPDATE BOOKING
					</Button>
				</div>
				<p className="mt-4 text-center text-xs text-muted-foreground">
					Reschedule link expires {formatBookingTimestampTime(data.expiresAt)},{" "}
					{formatTimestampDateLong(data.expiresAt)}
				</p>
			</div>
			{confirmation ? (
				<RescheduleConfirmationDialog
					dateSummary={formatBookingDateSummary(confirmation.date)}
					timeSummary={formatBookingTimeRange(confirmation.time, booking.duration)}
					isSubmitting={isUpdatingBooking}
					onClose={() => setConfirmation(null)}
					onConfirm={() => void handleConfirmUpdateBooking()}
				/>
			) : null}
		</CenteredStatusPageShell>
	);
}
