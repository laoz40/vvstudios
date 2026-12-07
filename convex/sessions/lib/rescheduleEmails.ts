import type { Doc } from "#convex/_generated/dataModel";
import { pickBookingAddonQuantities } from "#/domain/booking/addon-quantities";

export function bookingRescheduledCustomerEmailArgs(
	booking: Doc<"bookings">,
	options: { originalDate: string; originalTime: string; rescheduleUrl?: string }
) {
	return {
		bookingId: booking._id,
		addons: booking.addons,
		date: booking.date,
		duration: booking.duration,
		email: booking.email,
		name: booking.name,
		originalDate: options.originalDate,
		originalTime: options.originalTime,
		rescheduleUrl: options.rescheduleUrl,
		service: booking.service,
		time: booking.time,
		...pickBookingAddonQuantities(booking)
	};
}
