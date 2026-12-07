import type { Doc } from "#convex/_generated/dataModel";

export function isConfirmedSessionStatus(
	status: Doc<"bookings">["status"]
): status is "confirmed" | "email_failed" {
	return status === "confirmed" || status === "email_failed";
}

export function isPaidPackageStatus(
	status: Doc<"packages">["status"]
): status is "paid" | "schedule_email_failed" {
	return status === "paid" || status === "schedule_email_failed";
}
