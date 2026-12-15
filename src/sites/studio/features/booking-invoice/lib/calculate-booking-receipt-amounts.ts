import {
	calculateBookingInvoiceAmounts,
	type CalculateBookingAmountsBaseInput
} from "#studio/features/booking-invoice/lib/calculate-booking-invoice-amounts";
import type { BookingReceiptMoneyAmounts } from "#studio/features/booking-invoice/lib/types";

export function calculateBookingReceiptAmounts(
	input: CalculateBookingAmountsBaseInput
): BookingReceiptMoneyAmounts {
	const { addonsAmount, baseAmount, currency, subtotalAmount, totalDueAmount } =
		calculateBookingInvoiceAmounts({ ...input, includeDepositLineItem: false });

	return { addonsAmount, baseAmount, currency, subtotalAmount, totalPaidAmount: totalDueAmount };
}
