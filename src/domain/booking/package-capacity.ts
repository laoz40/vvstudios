import { exhaustiveCheck } from "#/lib/result";
import type { BookingStatus } from "#/domain/booking/status";

export const capacityConsumingSessionStatuses = ["confirmed", "email_failed"] as const;

export function sessionConsumesPackageCapacity(session: { status: BookingStatus }) {
	switch (session.status) {
		case "confirmed":
		case "email_failed":
			return true;
		case "cancelled":
		case "pending_payment":
		case "failed":
		case "expired":
		case "abandoned":
			return false;
		default:
			return exhaustiveCheck(session.status);
	}
}
