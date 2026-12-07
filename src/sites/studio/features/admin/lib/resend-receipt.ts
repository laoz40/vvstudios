import { toast } from "sonner";
import { exhaustiveCheck, tryCatch, type UnexpectedError } from "#/lib/result";

import type { FunctionReturnType } from "convex/server";
import type { api } from "#convex/_generated/api";

type ResendReceiptResult = FunctionReturnType<typeof api.email.receiptEmails.resendBookingReceipt>;

export async function resendReceiptWithFeedback({
	customerEmail,
	run
}: {
	customerEmail: string;
	run: () => Promise<ResendReceiptResult>;
}) {
	const toastId = toast.loading("Sending receipt");
	const [error] = await tryCatch(run());

	if (error !== null) {
		toast.error(getResendReceiptError(error.reason), { id: toastId });

		return;
	}

	toast.success(`Receipt sent to ${customerEmail}.`, { id: toastId });
}

function getResendReceiptError(
	reason: (NonNullable<ResendReceiptResult[0]> | UnexpectedError)["reason"]
) {
	switch (reason) {
		case "BOOKING_NOT_CONFIRMED":
			return "Receipts are only available for confirmed bookings.";
		case "BOOKING_NOT_FOUND":
			return "That session no longer exists.";
		case "NOT_AUTHENTICATED":
			return "You are not signed in.";
		case "NOT_AUTHORIZED":
			return "You do not have access to resend receipts.";
		case "UNEXPECTED_ERROR":
			return "Something went wrong while resending the receipt.";
		case "EMAIL_REQUEST_FAILED":
		case "EMAIL_RESPONSE_FAILED":
		case "INVALID_BOOKING_DATA":
		case "EMAIL_RENDER_FAILED":
		case "RECEIPT_PDF_RENDER_FAILED":
			return "Unable to resend receipt.";
		default:
			return exhaustiveCheck(reason);
	}
}
