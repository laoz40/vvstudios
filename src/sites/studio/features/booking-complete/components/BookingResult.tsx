import { useState, type ReactNode } from "react";
import { useAction } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { CircleX, LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import CheckedIcon from "#/components/ui/checked-icon";
import { exhaustiveCheck, tryCatch } from "#/lib/result";
import { api } from "#convex/_generated/api";
import type {
	BookingStatus,
	InstagramPromptTarget
} from "#studio/features/booking-complete/lib/booking-status";
import { BookingDetails } from "#studio/features/booking-complete/components/BookingDetails";
import type { BookingResultContent } from "#studio/features/booking-complete/lib/booking-result-content";
import { downloadBlob } from "#studio/features/booking-invoice/pdf/download-blob";

type BookingReceiptErrorReason =
	| NonNullable<
			FunctionReturnType<typeof api.stripe.invoices.getBookingReceiptPdfByStripeSessionId>[0]
	  >["reason"]
	| "UNEXPECTED_ERROR";

type PackageReceiptErrorReason =
	| NonNullable<
			FunctionReturnType<typeof api.stripe.invoices.getPackageReceiptPdfById>[0]
	  >["reason"]
	| "UNEXPECTED_ERROR";

interface BookingResultProps {
	booking: BookingStatus | null;
	content: BookingResultContent;
	receiptTarget?: InstagramPromptTarget;
}

export function BookingResult({ booking, content, receiptTarget }: BookingResultProps): ReactNode {
	const status = booking?.status;

	const showSuccessIcon =
		receiptTarget?.kind === "package" || status === "confirmed" || status === "email_failed";

	return (
		<section className="flex flex-col gap-8">
			<h1 className="font-brand text-2xl leading-tight font-semibold uppercase sm:text-3xl md:text-5xl">
				{showSuccessIcon ? (
					<CheckedIcon
						className="mr-3 inline size-7 -translate-y-1 text-primary sm:size-8 md:size-9"
						aria-hidden="true"
						focusable="false"
					/>
				) : null}
				{content.isBookingCompletionFailure ? (
					<CircleX
						className="mr-3 inline size-7 -translate-y-1 text-destructive sm:size-8 md:size-9"
						aria-hidden
					/>
				) : null}
				{content.title}
			</h1>

			<BookingResultDescription
				content={content}
				receiptTarget={receiptTarget}
				status={status}
			/>

			{booking ? <BookingDetails booking={booking} /> : null}
		</section>
	);
}

interface BookingResultDescriptionProps {
	content: BookingResultContent;
	receiptTarget?: InstagramPromptTarget;
	status?: BookingStatus["status"];
}

function BookingResultDescription({
	content,
	receiptTarget,
	status
}: BookingResultDescriptionProps) {
	const className = "max-w-2xl text-base leading-normal text-muted-foreground";

	if (!receiptTarget) {
		return <p className={className}>{content.description}</p>;
	}

	if (receiptTarget.kind === "package") {
		return (
			<div className={className}>
				<p>{content.description}</p>
				<p className="mt-4">
					You can <ReceiptDownloadButton target={receiptTarget} />.
				</p>
			</div>
		);
	}

	return (
		<p className={className}>
			{status === "email_failed" ? (
				<>
					Your booking is confirmed, but{" "}
					<span className="font-bold text-destructive">we couldn’t email your receipt</span>. You
					can
				</>
			) : (
				`${content.description}, or you can`
			)}{" "}
			<ReceiptDownloadButton target={receiptTarget} />.
		</p>
	);
}

function ReceiptDownloadButton({ target }: { target: InstagramPromptTarget }) {
	const [isDownloading, setIsDownloading] = useState(false);
	const getBookingReceiptPdf = useAction(api.stripe.invoices.getBookingReceiptPdfByStripeSessionId);
	const getPackageReceiptPdf = useAction(api.stripe.invoices.getPackageReceiptPdfById);

	async function handleDownload() {
		setIsDownloading(true);

		try {
			if (target.kind === "package") {
				const [error, receipt] = await tryCatch(
					getPackageReceiptPdf({ packageId: target.packageId })
				);

				if (error !== null) {
					handlePackageReceiptError(error.reason);

					return;
				}

				downloadReceiptPdf(receipt);

				return;
			}

			const [error, receipt] = await tryCatch(
				getBookingReceiptPdf({ stripeSessionId: target.stripeSessionId })
			);

			if (error !== null) {
				handleBookingReceiptError(error.reason);

				return;
			}

			downloadReceiptPdf(receipt);
		} finally {
			setIsDownloading(false);
		}
	}

	return (
		<button
			type="button"
			className="studio-accent-link inline cursor-pointer bg-transparent p-0 text-base leading-normal font-medium text-foreground disabled:pointer-events-none disabled:opacity-50"
			disabled={isDownloading}
			onClick={() => void handleDownload()}>
			{isDownloading ? (
				<>
					<LoaderCircle
						aria-hidden="true"
						className="mr-1 inline size-4 animate-spin"
					/>
					Generating receipt
				</>
			) : (
				"download your receipt"
			)}
		</button>
	);
}

function downloadReceiptPdf(receipt: {
	content: ArrayBuffer;
	contentType: string;
	filename: string;
}) {
	const content = new Uint8Array(receipt.content);
	const pdfBuffer = new ArrayBuffer(content.byteLength);
	new Uint8Array(pdfBuffer).set(content);
	downloadBlob(new Blob([pdfBuffer], { type: receipt.contentType }), receipt.filename);
	toast.success("Receipt download started.");
}

function handleBookingReceiptError(reason: BookingReceiptErrorReason) {
	switch (reason) {
		case "BOOKING_NOT_FOUND":
			toast.error("Unable to find this booking.");

			return;
		case "BOOKING_NOT_CONFIRMED":
			toast.error("Receipt is only available for confirmed bookings.");

			return;
		case "INVOICE_DOWNLOAD_EXPIRED":
			toast.error(
				"Download link expired. Your receipt should be in your email. Please check there."
			);

			return;
		case "INVALID_BOOKING_DATA":
			toast.error("Unable to generate receipt.");

			return;
		case "RECEIPT_PDF_RENDER_FAILED":
		case "UNEXPECTED_ERROR":
			toast.error("Unable to generate receipt.");

			return;
		default:
			exhaustiveCheck(reason);
	}
}

function handlePackageReceiptError(reason: PackageReceiptErrorReason) {
	switch (reason) {
		case "PACKAGE_NOT_FOUND":
			toast.error("Unable to find this package request.");

			return;
		case "PACKAGE_NOT_PAID":
			toast.error("Receipt is only available after payment is confirmed.");

			return;
		case "INVOICE_DOWNLOAD_EXPIRED":
			toast.error(
				"Download link expired. Your receipt should be in your email. Please check there."
			);

			return;
		case "INVALID_BOOKING_DATA":
		case "RECEIPT_PDF_RENDER_FAILED":
		case "UNEXPECTED_ERROR":
			toast.error("Unable to generate receipt.");

			return;
		default:
			exhaustiveCheck(reason);
	}
}
