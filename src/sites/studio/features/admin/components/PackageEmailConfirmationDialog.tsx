import { useState } from "react";
import { useAction } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { toast } from "sonner";
import { api } from "#convex/_generated/api";
import { exhaustiveCheck, tryCatch, type UnexpectedError } from "#/lib/result";
import { AdminConfirmDialog } from "#studio/features/admin/components/AdminConfirmDialog";
import { SessionCustomerSummary } from "#studio/features/admin/components/SessionCustomerSummary";
import type { AdminPackageRow } from "#studio/features/admin/lib/admin-packages";

type RetryAdjustmentInvoiceResult = FunctionReturnType<
	typeof api.packages.adjustmentInvoices.retryPackageAdjustmentInvoiceEmail
>;

type RetryAdjustmentInvoiceErrorReason = (
	| NonNullable<RetryAdjustmentInvoiceResult[0]>
	| UnexpectedError
)["reason"];

function isStripeFailure(
	reason: RetryAdjustmentInvoiceErrorReason
): reason is Extract<RetryAdjustmentInvoiceErrorReason, `STRIPE_${string}`> {
	return reason.startsWith("STRIPE_");
}

function showRetryAdjustmentInvoiceError(reason: RetryAdjustmentInvoiceErrorReason) {
	switch (reason) {
		case "NOT_AUTHENTICATED":
			toast.error("You are not signed in.");

			return;
		case "NOT_AUTHORIZED":
			toast.error("You do not have access to retry adjustment invoices.");

			return;
		case "PACKAGE_ADJUSTMENT_NOT_FOUND":
		case "PACKAGE_NOT_FOUND":
			toast.error("This package adjustment no longer exists.");

			return;
		case "PACKAGE_ADJUSTMENT_EMAIL_NOT_SENDABLE":
			toast.error("Only failed adjustment emails can be retried.");

			return;
		case "STRIPE_CUSTOMER_NOT_FOUND":
			toast.error("This package has no Stripe customer ID.");

			return;
		case "UNEXPECTED_ERROR":
			toast.error("Something went wrong while retrying the adjustment invoice.");

			return;
		default:
			if (isStripeFailure(reason)) {
				toast.error("The adjustment invoice email failed again.");

				return;
			}

			toast.error("Something went wrong while retrying the adjustment invoice.");
	}
}

type PackageEmailDialogProps = { packageRow: AdminPackageRow; onClose: () => void };

export function PackageAdjustmentEmailDialog({ packageRow, onClose }: PackageEmailDialogProps) {
	const retryAdjustmentInvoiceEmail = useAction(
		api.packages.adjustmentInvoices.retryPackageAdjustmentInvoiceEmail
	);

	const [isSending, setIsSending] = useState(false);

	async function handleRetryAdjustmentInvoice() {
		if (!packageRow.adjustment) return;

		setIsSending(true);

		const [error] = await tryCatch(
			retryAdjustmentInvoiceEmail({ adjustmentId: packageRow.adjustment.id })
		);

		if (error !== null) {
			showRetryAdjustmentInvoiceError(error.reason);
			setIsSending(false);

			return;
		}

		toast.success("Adjustment invoice sent.");
		onClose();
		setIsSending(false);
	}

	return (
		<AdminConfirmDialog
			isBusy={isSending}
			onClose={onClose}
			onConfirm={() => void handleRetryAdjustmentInvoice()}
			title="Retry adjustment invoice email?"
			description="Retry the failed adjustment invoice email without creating a new invoice."
			closeLabel="Close package email confirmation dialog"
			confirmLabel="Retry invoice"
			busyLabel="Sending invoice">
			<SessionCustomerSummary
				bookingName={packageRow.customerName}
				bookingEmail={packageRow.customerEmail}
			/>
		</AdminConfirmDialog>
	);
}

export function PackageResendEmailDialog({ packageRow, onClose }: PackageEmailDialogProps) {
	const resendPackageEmail = useAction(api.packages.payment.resendPackageEmail);
	const [isSending, setIsSending] = useState(false);

	async function handleResendPackageEmail() {
		setIsSending(true);

		const [error] = await tryCatch(resendPackageEmail({ packageId: packageRow.id }));

		if (error !== null) {
			const reason = error.reason;

			switch (reason) {
				case "NOT_AUTHENTICATED":
					toast.error("You are not signed in.");
					break;
				case "NOT_AUTHORIZED":
					toast.error("You do not have access to send package emails.");
					break;
				case "PACKAGE_NOT_FOUND":
					toast.error("This package no longer exists.");
					break;
				case "PACKAGE_NOT_PAID":
					toast.error("Package emails are only available after payment is confirmed.");
					break;
				case "PACKAGE_SCHEDULE_EMAIL_NOT_RETRYABLE":
					toast.error("Only paid packages can receive a new package email.");
					break;
				case "PACKAGE_SCHEDULE_LINK_NOT_READY":
					toast.error("This package does not have an active scheduling window yet.");
					break;
				case "EMAIL_REQUEST_FAILED":
				case "EMAIL_RESPONSE_FAILED":
					toast.error("Receipt and scheduling email failed to send.");
					break;
				case "INVALID_BOOKING_DATA":
				case "RECEIPT_EMAIL_RENDER_FAILED":
				case "RECEIPT_PDF_RENDER_FAILED":
					toast.error("Could not generate the package receipt email.");
					break;
				case "UNEXPECTED_ERROR":
					toast.error("Something went wrong while sending the package email.");
					break;
				default:
					exhaustiveCheck(reason);
			}

			setIsSending(false);

			return;
		}

		toast.success(`Package email sent to ${packageRow.customerEmail}.`);
		onClose();
		setIsSending(false);
	}

	return (
		<AdminConfirmDialog
			isBusy={isSending}
			onClose={onClose}
			onConfirm={() => void handleResendPackageEmail()}
			title="Resend package email to customer?"
			description="This will email the receipt and a fresh scheduling link. Any previous scheduling link will stop working."
			closeLabel="Close package email confirmation dialog"
			confirmLabel="Resend package email"
			busyLabel="Sending package email">
			<SessionCustomerSummary
				bookingName={packageRow.customerName}
				bookingEmail={packageRow.customerEmail}
			/>
		</AdminConfirmDialog>
	);
}
