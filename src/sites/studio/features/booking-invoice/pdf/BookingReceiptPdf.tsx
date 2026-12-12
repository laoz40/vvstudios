import { exhaustiveCheck } from "#/lib/result";
import type { BookingReceiptData } from "#studio/features/booking-invoice/lib/types";
import { formatBookingTimeRange } from "#/domain/time/studio-time";
import { StudioDocumentPdf } from "#studio/features/booking-invoice/pdf/StudioDocumentPdf";

function getSessionSummary(data: BookingReceiptData) {
	switch (data.kind) {
		case "package":
			return `${data.package.size} pack · ${data.booking.duration} sessions`;
		case "booking": {
			const formattedSessionTimeRange = formatBookingTimeRange(
				data.booking.time,
				data.booking.duration
			);

			if (data.booking.service) {
				return `${data.booking.service} · ${formattedSessionTimeRange}`;
			}

			return `Add-ons only · ${formattedSessionTimeRange}`;
		}

		default:
			return exhaustiveCheck(data);
	}
}

export function BookingReceiptPdf({ data }: { data: BookingReceiptData }) {
	const totals = [{ label: "Subtotal", amount: data.amounts.subtotalAmount }];

	if (data.kind === "package" && data.package.discountAmount > 0) {
		totals.push({ label: "Package discount", amount: -data.package.discountAmount });
	}

	return (
		<StudioDocumentPdf
			data={data}
			title={data.kind === "package" ? "VV Studios Package Receipt" : "VV Studios Booking Receipt"}
			details={[
				{ label: "Receipt number:", value: data.receipt.number },
				{ label: "Receipt date:", value: data.receipt.receiptDateLabel }
			]}
			sessionLabel={data.kind === "package" ? "Package" : "Session"}
			sessionSummary={getSessionSummary(data)}
			totals={totals}
			totalLabel="Total paid"
			totalAmount={data.amounts.totalPaidAmount}
		/>
	);
}
