import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "convex/react";
import { z } from "zod";
import { api } from "#convex/_generated/api";
import { buildNoIndexHead } from "#/lib/seo";
import { StudioLoadingState } from "#studio/components/StudioLoadingState";
import { BookingOutcomeActions } from "#studio/components/booking/BookingOutcomeActions";
import { CenteredStatusPageShell } from "#studio/components/booking/CenteredStatusPageShell";
import { RescheduleConfirmation } from "#studio/features/booking-complete/components/RescheduleConfirmation";
import { searchOptionalField } from "#studio/lib/search-schema";

const rescheduleCompleteSearchSchema = z.object({
	booking_id: searchOptionalField(z.string().min(1))
});

export const Route = createFileRoute("/_public/_convex/reschedule-complete")({
	validateSearch: (search) => {
		const parsedSearch = rescheduleCompleteSearchSchema.safeParse(search);

		return parsedSearch.success ? parsedSearch.data : {};
	},
	head: () => buildNoIndexHead("Reschedule Complete | VV Studios"),
	component: RescheduleCompletePage
});

function RescheduleCompletePage() {
	const { booking_id: bookingId } = Route.useSearch();

	const bookingResult = useQuery(
		api.sessions.admin.getPublicRescheduleCompleteSession,
		bookingId ? { bookingId } : "skip"
	);

	if (!bookingId) {
		return <RescheduleCompleteMissing />;
	}

	if (bookingResult === undefined) {
		return (
			<CenteredStatusPageShell>
				<StudioLoadingState label="Saving your changes..." />
			</CenteredStatusPageShell>
		);
	}

	const [error, booking] = bookingResult;

	if (error !== null) {
		return <RescheduleCompleteMissing />;
	}

	return (
		<CenteredStatusPageShell>
			<RescheduleConfirmation booking={booking} />
			<BookingOutcomeActions
				outcome="book-again-home"
				className="mt-4"
				primaryLabel="Make a new booking"
			/>
		</CenteredStatusPageShell>
	);
}

function RescheduleCompleteMissing() {
	return (
		<CenteredStatusPageShell>
			<div>
				<h1 className="text-4xl font-semibold tracking-tight">Booking not found.</h1>
				<p className="mt-4 text-muted-foreground">
					We couldn’t find this rescheduled booking. Please contact us and we’ll help you.
				</p>
			</div>
			<BookingOutcomeActions
				outcome="failed"
				className="mt-4"
			/>
		</CenteredStatusPageShell>
	);
}
