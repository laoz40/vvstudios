import { useState } from "react";
import { useQuery } from "convex/react";
import { LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { api } from "#convex/_generated/api";
import type { Id } from "#convex/_generated/dataModel";
import { Button } from "#/components/ui/button";
import { DialogFooter, DialogHeader, DialogTitle } from "#/components/ui/dialog";
import { exhaustiveCheck, tryCatch } from "#/lib/result";
import { BusyDialog } from "#studio/features/admin/components/BusyDialog";
import { PreviousCustomInvoices } from "#studio/features/admin/components/PreviousCustomInvoices";
import { SessionCustomerSummary } from "#studio/features/admin/components/SessionCustomerSummary";
import type { SessionRecord } from "#studio/features/admin/lib/admin-sessions";
import type { DownloadAdminBookingInvoiceResult } from "#studio/features/admin/lib/download-admin-booking-invoice";
import {
	downloadSessionCustomInvoice,
	mapSessionCustomInvoicesToListItems
} from "#studio/features/admin/lib/legacy-custom-invoices";

type LegacyCustomInvoicesDialogProps = { session: SessionRecord; onClose: () => void };

export function LegacyCustomInvoicesDialog({ session, onClose }: LegacyCustomInvoicesDialogProps) {
	const customInvoicesResult = useQuery(api.stripe.customInvoices.listCustomInvoicesForBooking, {
		bookingId: session._id
	});

	const bookingSettings = useQuery(api.booking.settings.get, {});

	const [downloadingInvoiceId, setDownloadingInvoiceId] = useState<Id<"customInvoices"> | null>(
		null
	);

	const customInvoices = customInvoicesResult?.[1];

	const invoices =
		customInvoices === undefined || customInvoices === null
			? undefined
			: mapSessionCustomInvoicesToListItems(customInvoices, session);

	async function handleDownload(customInvoiceId: Id<"customInvoices">) {
		const customInvoice = customInvoices?.find((invoice) => invoice._id === customInvoiceId);

		if (!customInvoice) {
			return;
		}

		if (!bookingSettings) {
			toast.error("Booking settings are still loading.");

			return;
		}

		setDownloadingInvoiceId(customInvoice._id);

		const [error] = await tryCatch<DownloadAdminBookingInvoiceResult>(
			downloadSessionCustomInvoice({
				customInvoice,
				leadTimeMinutes: bookingSettings.leadTimeMinutes,
				session
			})
		);

		setDownloadingInvoiceId(null);

		if (error === null) {
			toast.success("Custom invoice download started.");

			return;
		}

		switch (error.reason) {
			case "INVALID_INVOICE_INPUT":
				toast.error(error.message);

				return;
			case "UNEXPECTED_ERROR":
				toast.error("Unable to generate custom invoice.");

				return;
			default:
				exhaustiveCheck(error);
		}
	}

	const isLoading = invoices === undefined;
	const hasInvoices = invoices !== undefined && invoices.length > 0;

	return (
		<BusyDialog
			onClose={onClose}
			closeLabel="Close custom invoices dialog"
			className="overflow-y-auto sm:max-w-lg"
			data-lenis-prevent
			isBusy={downloadingInvoiceId !== null}>
			<DialogHeader className="text-left">
				<DialogTitle>Custom invoices</DialogTitle>
			</DialogHeader>

			<SessionCustomerSummary
				bookingEmail={session.email}
				bookingName={session.name}
			/>

			{isLoading ? (
				<div className="flex items-center gap-2 text-sm text-muted-foreground">
					<LoaderCircle className="size-4 animate-spin" />
					Loading custom invoices
				</div>
			) : null}

			{!isLoading && !hasInvoices ? (
				<p className="text-sm text-muted-foreground">No custom invoices for this record.</p>
			) : null}

			{hasInvoices ? (
				<PreviousCustomInvoices
					downloadingInvoiceId={downloadingInvoiceId}
					invoices={invoices}
					onDownload={(invoiceId) => {
						void handleDownload(invoiceId);
					}}
				/>
			) : null}

			<DialogFooter>
				<Button
					type="button"
					variant="outline"
					disabled={downloadingInvoiceId !== null}
					onClick={onClose}>
					Close
				</Button>
			</DialogFooter>
		</BusyDialog>
	);
}
