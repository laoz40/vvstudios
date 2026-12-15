import type { Id } from "#convex/_generated/dataModel";
import type { BookingAddon } from "#/domain/booking/catalog";
import {
	type BookingAddonQuantities,
	pickBookingAddonQuantities
} from "#/domain/booking/addon-quantities";
import type { SendSessionHostDetailsEmailArgs } from "#convex/shared/lib/email/emailRenders";

interface SessionHostDetails extends BookingAddonQuantities {
	name: string;
	email: string;
	phone: string;
	accountName: string;
	abn?: string;
	date: string;
	time: string;
	service: string;
	duration: string;
	addons: BookingAddon[];
	notes?: string;
}

export function buildSessionHostDetailsEmailArgs(
	bookingId: Id<"bookings">,
	booking: SessionHostDetails,
	invoiceNumber: string,
	options: { reschedule?: SendSessionHostDetailsEmailArgs["reschedule"]; skipHostEmail?: boolean }
): SendSessionHostDetailsEmailArgs | null {
	if (options.skipHostEmail) return null;

	return {
		bookingId,
		invoiceNumber,
		name: booking.name,
		email: booking.email,
		phone: booking.phone,
		accountName: booking.accountName,
		abn: booking.abn,
		date: booking.date,
		time: booking.time,
		service: booking.service,
		duration: booking.duration,
		addons: booking.addons,
		notes: booking.notes,
		reschedule: options.reschedule,
		...pickBookingAddonQuantities(booking)
	};
}
