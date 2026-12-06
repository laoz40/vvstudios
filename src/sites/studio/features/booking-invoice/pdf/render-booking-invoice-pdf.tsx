import { pdf } from "@react-pdf/renderer";
import type { BookingInvoiceData } from "#studio/features/booking-invoice/lib/types";
import { BookingInvoicePdf } from "#studio/features/booking-invoice/pdf/BookingInvoicePdf";
import { readPdfStream } from "#studio/features/booking-invoice/pdf/pdf-stream";

export async function renderBookingInvoicePdf(data: BookingInvoiceData) {
	return readPdfStream(await pdf(<BookingInvoicePdf data={data} />).toBuffer());
}
