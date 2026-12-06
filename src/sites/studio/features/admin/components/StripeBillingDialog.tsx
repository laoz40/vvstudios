import { BusyDialog } from "#studio/features/admin/components/BusyDialog";
import { useStripeBillingInvoices } from "#studio/features/admin/hooks/useStripeBillingInvoices";
import { useState } from "react";
import { useAction } from "convex/react";
import { LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "#/components/ui/button";
import ExternalLinkIcon from "#/components/ui/external-link-icon";
import { AnimatedIconButton } from "#/components/AnimatedIconButton";
import { DialogFooter, DialogHeader, DialogTitle } from "#/components/ui/dialog";
import { exhaustiveCheck, tryCatch } from "#/lib/result";
import { api } from "#convex/_generated/api";
import type { Doc } from "#convex/_generated/dataModel";
import { copyText } from "#studio/features/admin/lib/clipboard";
import { CopyableText } from "#studio/features/admin/components/AdminDashboardTableUtils";
import { SessionCustomerSummary } from "#studio/features/admin/components/SessionCustomerSummary";
import {
	formatStripeInvoiceAmount,
	formatStripeInvoiceBillingLinkLabel,
	formatStripeInvoiceKindLabel,
	getStripeInvoiceAmountClassName,
	getStripeInvoiceBillingLinks,
	type StripeInvoiceBillingLink
} from "#studio/features/admin/lib/stripe-invoice-billing";

type StripeBillingDialogProps = {
	target: NonNullable<Parameters<typeof useStripeBillingInvoices>[0]>;
	customerEmail: string;
	customerName: string;
	onClose: () => void;
};

type LoadingBillingLink = { link: StripeInvoiceBillingLink; stripeInvoiceId: string };

type StripeBillingLinkButtonProps = {
	disabled: boolean;
	isLoading: boolean;
	label: string;
	onClick: () => void;
};

function StripeBillingLinkButton({
	disabled,
	isLoading,
	label,
	onClick
}: StripeBillingLinkButtonProps) {
	return (
		<AnimatedIconButton
			variant="outline"
			size="sm"
			disabled={disabled}
			onClick={onClick}
			icon={ExternalLinkIcon}
			iconPosition="before"
			iconProps={{
				size: 16,
				"aria-hidden": true,
				className: isLoading ? "hidden" : "shrink-0 text-current"
			}}>
			<button type="button">
				{isLoading ? <LoaderCircle className="size-4 animate-spin" /> : null}
				{label}
			</button>
		</AnimatedIconButton>
	);
}

function getBillingUrl(
	urls: { invoicePdf?: string; receiptUrl?: string },
	link: StripeInvoiceBillingLink
) {
	if (link === "invoicePdf") {
		return urls.invoicePdf;
	}

	return urls.receiptUrl;
}

export function StripeBillingDialog({
	customerEmail,
	customerName,
	target,
	onClose
}: StripeBillingDialogProps) {
	const invoices = useStripeBillingInvoices(target);
	const [loadingBillingLink, setLoadingBillingLink] = useState<LoadingBillingLink | null>(null);

	const getStripeInvoiceBillingUrls = useAction(api.stripe.invoicing.getStripeInvoiceBillingUrls);

	const isLoading = invoices === undefined;
	const hasInvoices = invoices !== undefined && invoices.length > 0;
	const isOpeningBillingLink = loadingBillingLink !== null;

	async function handleOpenBillingLink(
		invoice: Doc<"stripeInvoices">,
		link: StripeInvoiceBillingLink
	) {
		const billingWindow = window.open("", "_blank", "noopener,noreferrer");

		setLoadingBillingLink({ stripeInvoiceId: invoice.stripeInvoiceId, link });

		const [error, billingUrls] = await tryCatch(
			getStripeInvoiceBillingUrls({ stripeInvoiceId: invoice.stripeInvoiceId })
		);

		setLoadingBillingLink(null);

		if (error !== null) {
			billingWindow?.close();
			const reason = error.reason;

			switch (reason) {
				case "NOT_AUTHENTICATED":
					toast.error("You are not signed in.");

					return;
				case "NOT_AUTHORIZED":
					toast.error("You do not have access to Stripe billing links.");

					return;
				case "STRIPE_INVOICE_LOOKUP_FAILED":
					toast.error("Unable to load Stripe billing links.");

					return;
				case "UNEXPECTED_ERROR":
					toast.error("Something went wrong while opening Stripe billing.");

					return;
				default:
					exhaustiveCheck(reason);
			}
		}

		const billingUrl = getBillingUrl(billingUrls, link);

		if (!billingUrl) {
			billingWindow?.close();

			if (link === "receipt" && invoice.paymentStatus === "paid") {
				toast.error(
					"Receipt is no longer available. Copy the invoice ID and search for it in the Stripe dashboard."
				);
				await copyText(invoice.stripeInvoiceId, "Stripe invoice ID");

				return;
			}

			toast.error("This Stripe billing link is unavailable.");

			return;
		}

		if (billingWindow) {
			billingWindow.location.href = billingUrl;

			return;
		}

		window.open(billingUrl, "_blank", "noopener,noreferrer");
	}

	return (
		<BusyDialog
			onClose={onClose}
			closeLabel="Close Stripe billing dialog"
			className="overflow-y-auto sm:max-w-lg"
			data-lenis-prevent
			isBusy={isOpeningBillingLink}>
			<DialogHeader className="text-left">
				<DialogTitle>Stripe billing</DialogTitle>
			</DialogHeader>

			<SessionCustomerSummary
				bookingEmail={customerEmail}
				bookingName={customerName}
			/>

			{isLoading ? (
				<div className="flex items-center gap-2 text-sm text-muted-foreground">
					<LoaderCircle className="size-4 animate-spin" />
					Loading Stripe invoices
				</div>
			) : null}

			{!isLoading && !hasInvoices ? (
				<p className="text-sm text-muted-foreground">No Stripe invoices for this record.</p>
			) : null}

			{hasInvoices ? (
				<ul className="grid gap-2">
					{invoices.map((invoice) => (
						<li
							key={invoice._id}
							className="flex items-center justify-between gap-3 rounded-lg border bg-muted/40 p-3 text-sm">
							<div className="flex min-w-0 flex-col gap-0.5">
								<div className="flex min-w-0 items-center gap-1 font-medium">
									<span className="truncate">{formatStripeInvoiceKindLabel(invoice.kind)}</span>
									<span className="text-muted-foreground">·</span>
									<span className={getStripeInvoiceAmountClassName(invoice.paymentStatus)}>
										{formatStripeInvoiceAmount(invoice)}
									</span>
								</div>
								<CopyableText
									value={invoice.stripeInvoiceId}
									label="Stripe invoice ID">
									<span className="truncate font-mono text-xs text-muted-foreground">
										{invoice.stripeInvoiceId}
									</span>
								</CopyableText>
							</div>
							<div className="flex shrink-0 gap-2">
								{getStripeInvoiceBillingLinks(invoice).map((link) => {
									const isLoadingLink =
										loadingBillingLink?.stripeInvoiceId === invoice.stripeInvoiceId &&
										loadingBillingLink.link === link;

									return (
										<StripeBillingLinkButton
											key={link}
											disabled={isOpeningBillingLink}
											isLoading={isLoadingLink}
											label={
												isLoadingLink
													? "Opening billing link"
													: formatStripeInvoiceBillingLinkLabel(link)
											}
											onClick={() => {
												void handleOpenBillingLink(invoice, link);
											}}
										/>
									);
								})}
							</div>
						</li>
					))}
				</ul>
			) : null}

			{hasInvoices ? (
				<p className="text-sm text-muted-foreground">
					If a link fails, copy the invoice ID and search for it in the{" "}
					<a
						href="https://dashboard.stripe.com/invoices"
						target="_blank"
						rel="noopener noreferrer"
						className="text-foreground underline underline-offset-4">
						Stripe dashboard
					</a>{" "}
					to open the invoice or receipt manually.
				</p>
			) : null}

			<DialogFooter>
				<Button
					type="button"
					variant="outline"
					disabled={isOpeningBillingLink}
					onClick={onClose}>
					Close
				</Button>
			</DialogFooter>
		</BusyDialog>
	);
}
