import { pdf } from "@react-pdf/renderer";
import type { BookingReceiptData } from "#studio/features/booking-invoice/lib/types";
import { BookingReceiptPdf } from "#studio/features/booking-invoice/pdf/BookingReceiptPdf";
import { readPdfStream } from "#studio/features/booking-invoice/pdf/pdf-stream";

export async function renderBookingReceiptPdf(data: BookingReceiptData) {
	return readPdfStream(await pdf(<BookingReceiptPdf data={data} />).toBuffer());
}
