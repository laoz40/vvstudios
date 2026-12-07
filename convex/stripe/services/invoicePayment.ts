import type StripeSdk from "stripe";
import { ok, safeTry } from "neverthrow";
import type { ActionCtx } from "#convex/_generated/server";
import type { PackageAdjustmentInvoicePaymentClaimError } from "#convex/packages/lib/adjustmentInvoicePayment";
import { constructStripeWebhookEvent } from "#convex/stripe/lib/client";
import { extractCompletedCheckoutPayment } from "#convex/stripe/lib/editInvoiceStripe";
import type { StripeInvoicePaymentClaim } from "#convex/stripe/lib/invoices";
import {
	claimPackageAdjustmentPaymentForAction,
	markStripeInvoicePaidForAction,
	resolveMissingAdjustmentAfterStripePaid
} from "#convex/stripe/lib/invoicePayment";

function completeAdjustmentInvoiceAfterStripePaid(
	ctx: ActionCtx,
	args: { stripeInvoiceId: string; adjustmentId?: string; paidAt: number },
	stripeInvoiceClaim: StripeInvoicePaymentClaim
) {
	return safeTry(async function* () {
		const adjustmentClaim = yield* claimPackageAdjustmentPaymentForAction(ctx, args);

		return ok({ outcome: adjustmentClaim.outcome });
	}).orElse((adjustmentError: PackageAdjustmentInvoicePaymentClaimError) =>
		resolveMissingAdjustmentAfterStripePaid(stripeInvoiceClaim, adjustmentError)
	);
}

export function completeStripeInvoicePaymentService(
	ctx: ActionCtx,
	args: { stripeInvoiceId: string; adjustmentId?: string; paidAt: number }
) {
	return safeTry(async function* () {
		const stripeInvoiceClaim = yield* markStripeInvoicePaidForAction(ctx, args);

		const paymentResult = yield* completeAdjustmentInvoiceAfterStripePaid(
			ctx,
			args,
			stripeInvoiceClaim
		);

		return ok(paymentResult);
	});
}

export function verifyStripeWebhookEvent(body: string, signature: string, webhookSecret: string) {
	return constructStripeWebhookEvent(body, signature, webhookSecret);
}

export function readCompletedCheckoutPayment(session: StripeSdk.Checkout.Session) {
	return extractCompletedCheckoutPayment(session);
}
