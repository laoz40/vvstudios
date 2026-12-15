import { useState } from "react";
import { useAction } from "convex/react";
import { toast } from "sonner";
import { api } from "#convex/_generated/api";
import { exhaustiveCheck, tryCatch } from "#/lib/result";
import { AdminConfirmDialog } from "#studio/features/admin/components/AdminConfirmDialog";
import type { SessionRecord } from "#studio/features/admin/lib/admin-sessions";
import { resolveBookingReceiptNumberForDisplay } from "#studio/features/booking-invoice/lib/receipt-number";
import { formatBookingDateMedium, formatBookingTimeLabel } from "#studio/lib/bookingdatetime";

interface SessionCancelBookingDialogProps {
	session: SessionRecord;
	onClose: () => void;
}

export function SessionCancelBookingDialog({ session, onClose }: SessionCancelBookingDialogProps) {
	const cancelBookingFromAdmin = useAction(api.googleCalendar.calendar.cancelBookingFromAdmin);
	const [isCancelling, setIsCancelling] = useState(false);

	async function handleCancelBooking() {
		setIsCancelling(true);

		const [error] = await tryCatch(cancelBookingFromAdmin({ bookingId: session._id }));

		if (error !== null) {
			const reason = error.reason;

			switch (reason) {
				case "NOT_AUTHENTICATED":
					toast.error("You are not signed in.");
					break;
				case "NOT_AUTHORIZED":
					toast.error("You do not have access to cancel bookings.");
					break;
				case "BOOKING_NOT_FOUND":
					toast.error("That session no longer exists.");
					break;
				case "GOOGLE_CALENDAR_AUTH_FAILED":
					toast.error("Google Calendar authentication failed. Booking was not cancelled.");
					break;
				case "GOOGLE_CALENDAR_DELETE_FAILED":
					toast.error("Google Calendar failed to remove the event. Please try again.");
					break;
				case "GOOGLE_CALENDAR_RATE_LIMITED":
					toast.error("Google Calendar is busy right now. Wait a minute, then try again.");
					break;
				case "UNEXPECTED_ERROR":
					toast.error("Something went wrong while cancelling the booking. Please try again.");
					break;
				default:
					exhaustiveCheck(reason);
			}

			setIsCancelling(false);

			return;
		}

		onClose();
		toast.success("Booking cancelled.");
		setIsCancelling(false);
	}

	const bookingId = resolveBookingReceiptNumberForDisplay(session) ?? session._id;

	return (
		<AdminConfirmDialog
			isBusy={isCancelling}
			onClose={onClose}
			onConfirm={() => {
				void handleCancelBooking();
			}}
			title="Cancel booking?"
			description={
				<>
					This removes the Google Calendar event and marks the booking as cancelled. The session
					will be archived automatically.
				</>
			}
			closeLabel="Close cancel booking dialog"
			confirmLabel="Cancel booking"
			busyLabel="Cancelling"
			destructive>
			<div className="rounded-lg border bg-muted/40 p-4">
				<dl className="grid gap-3 text-sm sm:grid-cols-2">
					<div className="grid gap-1">
						<dt className="text-muted-foreground">Customer</dt>
						<dd className="font-medium">{session.name}</dd>
					</div>
					<div className="grid gap-1">
						<dt className="text-muted-foreground">Session</dt>
						<dd className="font-medium">
							{formatBookingDateMedium(session.date)} at {formatBookingTimeLabel(session.time)}
						</dd>
					</div>
					<div className="grid gap-1 sm:col-span-2">
						<dt className="text-muted-foreground">Session ID</dt>
						<dd className="font-medium">{bookingId}</dd>
					</div>
				</dl>
			</div>
		</AdminConfirmDialog>
	);
}
