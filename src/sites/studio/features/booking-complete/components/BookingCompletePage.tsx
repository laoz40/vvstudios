import { type ReactNode } from "react";
import { Navigate } from "@tanstack/react-router";
import { useQuery } from "convex/react";
import { StudioLoadingState } from "#studio/components/StudioLoadingState";
import { BookingResult } from "#studio/features/booking-complete/components/BookingResult";
import { BookingStatusLayout } from "#studio/features/booking-complete/components/BookingStatusLayout";
import { PackageCompleteStatus } from "#studio/features/booking-complete/components/PackageCompleteStatus";
import type { BookingCompleteSearch } from "#studio/features/booking-complete/lib/booking-complete-search";
import {
	canCreateFailedBookingRescheduleLink,
	getBookingResultContent
} from "#studio/features/booking-complete/lib/booking-result-content";
import { api } from "#convex/_generated/api";
import { studioSite } from "#/config/sites";

function getUsableStripeSessionId(sessionId: string | undefined) {
	if ([undefined, "", "{CHECKOUT_SESSION_ID}"].includes(sessionId)) {
		return null;
	}

	return sessionId ?? null;
}

function useBookingCompletePageData(search: BookingCompleteSearch) {
	const usableStripeSessionId = getUsableStripeSessionId(search.session_id);

	const stripeQueryArgs: "skip" | { stripeSessionId: string } = usableStripeSessionId
		? { stripeSessionId: usableStripeSessionId }
		: "skip";

	const liveBookingResult = useQuery(
		api.sessions.admin.getSessionStatusByStripeSessionId,
		stripeQueryArgs
	);

	const liveBooking = liveBookingResult === undefined ? undefined : liveBookingResult[1];

	const livePackageResult = useQuery(
		api.packages.checkout.getPackageStatusByStripeSessionId,
		stripeQueryArgs !== "skip" && liveBooking === null ? stripeQueryArgs : "skip"
	);

	const livePackage = livePackageResult === undefined ? undefined : livePackageResult[1];

	const isLoading =
		stripeQueryArgs !== "skip" &&
		(liveBooking === undefined || (liveBooking === null && livePackage === undefined));

	return {
		booking: liveBooking,
		hasCheckoutRequest: Boolean(search.session_id),
		isLoading,
		package: livePackage,
		usableStripeSessionId
	};
}

export function BookingCompletePage({ search }: { search: BookingCompleteSearch }): ReactNode {
	const {
		booking,
		hasCheckoutRequest,
		isLoading,
		package: packageRecord,
		usableStripeSessionId
	} = useBookingCompletePageData(search);

	if (!hasCheckoutRequest) {
		return (
			<BookingStatusLayout>
				<BookingResult
					booking={null}
					content={{
						title: "No booking session was provided",
						description:
							"This page needs a valid booking session link. Try returning to the booking form to start a new checkout session.",
						isBookingCompletionFailure: false
					}}
				/>
			</BookingStatusLayout>
		);
	}

	if (isLoading) {
		return (
			<BookingStatusLayout showActions={false}>
				<StudioLoadingState label="Confirming your booking..." />
			</BookingStatusLayout>
		);
	}

	if (packageRecord) {
		return (
			<PackageCompleteStatus
				packageRecord={packageRecord}
				usableStripeSessionId={usableStripeSessionId}
			/>
		);
	}

	if (!booking) {
		return (
			<BookingStatusLayout>
				<BookingResult
					booking={null}
					content={{
						title: "We couldn't find this booking",
						description: "The link may be invalid or no longer available.",
						isBookingCompletionFailure: false
					}}
				/>
			</BookingStatusLayout>
		);
	}

	if (booking.status === "pending_payment") {
		return (
			<BookingStatusLayout showActions={false}>
				<StudioLoadingState label="Creating your booking..." />
			</BookingStatusLayout>
		);
	}

	if (booking.status === "expired") {
		return (
			<Navigate
				to={studioSite.routes.bookingExpired}
				search={{ session_id: usableStripeSessionId ?? undefined }}
			/>
		);
	}

	const resultContent = getBookingResultContent(booking);
	const canCreateRescheduleLink = canCreateFailedBookingRescheduleLink(booking);

	return (
		<BookingStatusLayout
			bookingStatus={booking.status}
			canCreateRescheduleLink={canCreateRescheduleLink}
			stripeSessionId={usableStripeSessionId}>
			<BookingResult
				booking={booking.status === "abandoned" ? null : booking}
				content={resultContent}
				invoiceDownloadTarget={
					booking.status !== "abandoned" && usableStripeSessionId
						? { kind: "booking", stripeSessionId: usableStripeSessionId }
						: undefined
				}
			/>
		</BookingStatusLayout>
	);
}
