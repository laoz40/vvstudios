import type { BookingInvoiceBuilderInput } from "#studio/features/booking-invoice/lib/types";
import { pdf } from "@react-pdf/renderer";
import { buildBookingInvoiceData } from "#studio/features/booking-invoice/lib/build-booking-invoice-data";
import { BookingInvoicePdf } from "#studio/features/booking-invoice/pdf/BookingInvoicePdf";
import { downloadBlob } from "#studio/features/booking-invoice/pdf/download-blob";

export async function downloadBookingInvoicePdf(input: BookingInvoiceBuilderInput) {
	const data = buildBookingInvoiceData(input);
	const blob = await pdf(<BookingInvoicePdf data={data} />).toBlob();

	downloadBlob(blob, `booking-invoice-${data.invoice.number.toLowerCase()}.pdf`);

	return data.invoice.number;
}
