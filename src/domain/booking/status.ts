export const BOOKING_STATUSES = [
	"pending_payment",
	"confirmed",
	"cancelled",
	"failed",
	"email_failed",
	"expired",
	"abandoned"
] as const;

export type BookingStatus = (typeof BOOKING_STATUSES)[number];
