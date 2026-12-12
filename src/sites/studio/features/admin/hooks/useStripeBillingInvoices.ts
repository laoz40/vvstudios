import { useQuery } from "convex/react";
import { api } from "#convex/_generated/api";
import type { Id } from "#convex/_generated/dataModel";

export function useStripeBillingInvoices(
	target: { bookingId: Id<"bookings"> } | { packageId: Id<"packages"> } | null
) {
	const bookingInvoices = useQuery(
		api.stripe.invoiceRecords.listStripeInvoicesForBooking,
		target && "bookingId" in target ? target : "skip"
	);

	const packageInvoices = useQuery(
		api.stripe.invoiceRecords.listStripeInvoicesForPackage,
		target && "packageId" in target ? target : "skip"
	);

	return (bookingInvoices ?? packageInvoices)?.[1] ?? undefined;
}
