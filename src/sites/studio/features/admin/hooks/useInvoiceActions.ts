import { useState } from "react";
import { useConvex } from "convex/react";
import { toast } from "sonner";
import { api } from "#convex/_generated/api";
import { exhaustiveCheck, tryCatch } from "#/lib/result";
import {
	type DownloadAdminBookingInvoiceResult,
	downloadAdminBookingInvoice
} from "#studio/features/admin/lib/download-admin-booking-invoice";
import type { SessionRecord } from "#studio/features/admin/lib/admin-sessions";

export function useDownloadLegacyInvoice(session: SessionRecord) {
	const convex = useConvex();
	const [isDownloadingInvoice, setIsDownloadingInvoice] = useState(false);

	async function downloadInvoice() {
		setIsDownloadingInvoice(true);

		const [error] = await tryCatch<DownloadAdminBookingInvoiceResult>(
			(async () => {
				const settings = await convex.query(api.booking.settings.get, {});

				return downloadAdminBookingInvoice({
					session,
					createdAt: session.pendingPaymentCreatedAt,
					leadTimeMinutes: settings.leadTimeMinutes
				});
			})()
		);

		setIsDownloadingInvoice(false);

		if (error !== null) {
			const reason = error.reason;

			switch (reason) {
				case "INVALID_INVOICE_INPUT":
					toast.error(error.message);

					return;
				case "UNEXPECTED_ERROR":
					toast.error("Unable to generate invoice.");

					return;
				default:
					exhaustiveCheck(reason);
			}
		}

		toast.success("Invoice download started.");
	}

	return { downloadInvoice, isDownloadingInvoice };
}
