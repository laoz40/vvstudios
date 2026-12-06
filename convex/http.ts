import { httpRouter } from "convex/server";
import { PAID_REVISION_PRICE_AUD } from "#/domain/revisions/rules";
import { exhaustiveCheck } from "#/lib/result";
import { httpAction, type ActionCtx } from "#convex/_generated/server";
import { internal } from "#convex/_generated/api";
import type StripeSdk from "stripe";
import { env } from "#convex/env";
import { completeSessionCheckoutService } from "#convex/booking/services/confirmation";
import type { PackageAdjustmentInvoicePaymentClaimError } from "#convex/packages/lib/adjustmentInvoicePayment";
import {
	completeStripeInvoicePaymentService,
	readCompletedCheckoutPayment,
	verifyStripeWebhookEvent
} from "#convex/stripe/services/invoicePayment";
import { completePackageCheckoutService } from "#convex/packages/services/checkoutCompletion";
import { logError } from "#convex/shared/lib/logger";
import { fromConvexTuple } from "#convex/shared/lib/result";

const http = httpRouter();

async function handleCompletedPackageCheckout(
	ctx: ActionCtx,
	event: StripeSdk.CheckoutSessionCompletedEvent,
	packageId: string
) {
	const session = event.data.object;

	const { originalPaidAmount, stripePaymentIntentId } = readCompletedCheckoutPayment(session);

	const checkoutCompletion = await completePackageCheckoutService(ctx, {
		packageId,
		stripeSessionId: session.id,
		originalPaidAmount,
		stripePaymentIntentId
	});

	if (checkoutCompletion.isErr()) {
		const failure = checkoutCompletion.error;

		const failureKind = failure.kind;

		switch (failureKind) {
			case "claim_failed":
				logError({
					operation: "stripe.checkout.package.claim",
					reason: failure.error.reason,
					eventId: event.id,
					sessionId: session.id,
					packageId
				});

				return new Response("claim failed", { status: 200 });
			case "completion_failed":
				logError({
					operation: "stripe.checkout.package.complete",
					reason: failure.error.reason,
					eventId: event.id,
					sessionId: session.id,
					packageId
				});

				return new Response("completion failed", { status: 200 });
			default:
				return exhaustiveCheck(failureKind);
		}
	}

	const { outcome } = checkoutCompletion.value;

	switch (outcome) {
		case "already_completed":
			return new Response("already completed", { status: 200 });
		case "completed":
			return new Response("confirmed", { status: 200 });
		default:
			return exhaustiveCheck(outcome);
	}
}

async function handleCompletedSessionCheckout(
	ctx: ActionCtx,
	event: StripeSdk.CheckoutSessionCompletedEvent,
	bookingId: string
) {
	const session = event.data.object;

	const { originalPaidAmount, stripePaymentIntentId } = readCompletedCheckoutPayment(session);

	const checkoutCompletion = await completeSessionCheckoutService(ctx, {
		bookingId,
		stripeSessionId: session.id,
		originalPaidAmount,
		stripePaymentIntentId,
		stripeEventId: event.id
	});

	if (checkoutCompletion.isErr()) {
		const failure = checkoutCompletion.error;

		const failureKind = failure.kind;

		switch (failureKind) {
			case "claim_failed":
				logError({
					operation: "stripe.checkout.booking.claim",
					reason: failure.error.reason,
					eventId: event.id,
					sessionId: session.id,
					bookingId
				});

				return new Response("claim failed", { status: 200 });
			case "completion_failed":
				logError({
					operation: "stripe.checkout.booking.complete",
					reason: failure.error.reason,
					eventId: event.id,
					sessionId: session.id,
					bookingId
				});

				return new Response("completion failed", { status: 200 });
			default:
				return exhaustiveCheck(failureKind);
		}
	}

	const { outcome } = checkoutCompletion.value;

	switch (outcome) {
		case "already_confirmed":
			return new Response("already confirmed", { status: 200 });
		case "already_claimed":
			return new Response("already claimed", { status: 200 });
		case "completed":
		case "already_completed":
			return new Response("confirmed", { status: 200 });
		case "booking_time_unavailable":
		case "booking_invalid_input":
		case "google_calendar_create_failed":
		case "reservation_lost":
			return new Response(outcome, { status: 200 });
		default:
			return exhaustiveCheck(outcome);
	}
}

async function handleCompletedRevisionCheckout(
	ctx: ActionCtx,
	event: StripeSdk.CheckoutSessionCompletedEvent,
	revisionRoundId: string
) {
	const session = event.data.object;
	const { originalPaidAmount: paidAmount } = readCompletedCheckoutPayment(session);

	if (paidAmount !== PAID_REVISION_PRICE_AUD) {
		logError({
			operation: "stripe.checkout.revision.payment.verify",
			reason: "STRIPE_REVISION_PAYMENT_UNVERIFIED",
			eventId: event.id,
			sessionId: session.id,
			revisionRoundId
		});

		return new Response("revision payment not verified", { status: 200 });
	}

	const completion = await fromConvexTuple(
		ctx.runMutation(internal.revisions.checkout.completePaidRevisionRound, {
			revisionRoundId,
			stripeSessionId: session.id
		})
	);

	if (completion.isErr()) {
		logError({
			operation: "stripe.checkout.revision.complete",
			reason: completion.error.reason,
			eventId: event.id,
			sessionId: session.id,
			revisionRoundId
		});

		return new Response("revision activation failed", { status: 200 });
	}

	const { outcome } = completion.value;

	switch (outcome) {
		case "already_activated":
			return new Response("already activated", { status: 200 });
		case "activated":
			return new Response("activated", { status: 200 });
		default:
			return exhaustiveCheck(outcome);
	}
}

async function handleCompletedCheckout(
	ctx: ActionCtx,
	event: StripeSdk.CheckoutSessionCompletedEvent
) {
	const session = event.data.object;
	const revisionRoundId = session.metadata?.revisionRoundId;

	if (revisionRoundId) return handleCompletedRevisionCheckout(ctx, event, revisionRoundId);

	const packageId = session.metadata?.packageId;

	if (packageId) return handleCompletedPackageCheckout(ctx, event, packageId);

	const bookingId = session.metadata?.bookingId;

	if (!bookingId) {
		logError({
			operation: "stripe.checkout.metadata.validate",
			reason: "STRIPE_CHECKOUT_BOOKING_ID_METADATA_MISSING",
			eventId: event.id,
			sessionId: session.id
		});

		return new Response("Missing bookingId metadata", { status: 400 });
	}

	return handleCompletedSessionCheckout(ctx, event, bookingId);
}

function isManagedStripeInvoice(invoice: StripeSdk.Invoice) {
	const metadata = invoice.metadata;

	return (
		metadata?.kind === "booking" ||
		metadata?.kind === "package" ||
		metadata?.kind === "package_adjustment" ||
		metadata?.adjustmentId !== undefined
	);
}

function shouldRetryStripeInvoicePaymentWebhook(
	invoice: StripeSdk.Invoice,
	failure:
		| { kind: "not_found" }
		| { kind: "claim_failed"; error: PackageAdjustmentInvoicePaymentClaimError }
) {
	if (!isManagedStripeInvoice(invoice)) {
		return false;
	}

	if (failure.kind === "not_found") {
		return true;
	}

	return failure.error.reason === "PACKAGE_ADJUSTMENT_INVOICE_NOT_SENT";
}

async function handlePaidInvoice(ctx: ActionCtx, event: StripeSdk.InvoicePaidEvent) {
	const invoice = event.data.object;
	const stripeInvoiceId = invoice.id;
	const adjustmentId = invoice.metadata?.adjustmentId;

	const paymentCompletion = await completeStripeInvoicePaymentService(ctx, {
		stripeInvoiceId,
		adjustmentId,
		paidAt: Date.now()
	});

	if (paymentCompletion.isErr()) {
		const failure = paymentCompletion.error;

		const retryWebhook = shouldRetryStripeInvoicePaymentWebhook(invoice, failure);

		switch (failure.kind) {
			case "not_found":
				if (isManagedStripeInvoice(invoice)) {
					logError({
						operation: "stripe.invoice.payment.lookup",
						reason: "STRIPE_INVOICE_PAYMENT_RECORD_NOT_FOUND",
						eventId: event.id,
						stripeInvoiceId,
						adjustmentId
					});
				}

				return new Response("not found", { status: retryWebhook ? 500 : 200 });
			case "claim_failed":
				logError({
					operation: "stripe.invoice.payment.claim",
					reason: failure.error.reason,
					eventId: event.id,
					stripeInvoiceId,
					adjustmentId
				});

				return new Response("claim failed", { status: retryWebhook ? 500 : 200 });
			default:
				return exhaustiveCheck(failure);
		}
	}

	const { outcome } = paymentCompletion.value;

	switch (outcome) {
		case "already_completed":
			return new Response("already completed", { status: 200 });
		case "completed":
			return new Response("paid", { status: 200 });
		default:
			return exhaustiveCheck(outcome);
	}
}

function getExpiredCheckoutTarget(metadata: StripeSdk.Checkout.Session["metadata"]) {
	if (metadata?.revisionRoundId) {
		return {
			operation: "stripe.checkout.revision.expire",
			context: { revisionRoundId: metadata.revisionRoundId },
			mutation: internal.revisions.checkout.expirePendingRevisionByStripeSessionId
		};
	}

	if (metadata?.packageId) {
		return {
			operation: "stripe.checkout.package.expire",
			context: { packageId: metadata.packageId },
			mutation: internal.packages.checkout.markPackageExpiredByStripeSessionId
		};
	}

	if (metadata?.bookingId) {
		return {
			operation: "stripe.checkout.booking.expire",
			context: { bookingId: metadata.bookingId },
			mutation: internal.sessions.checkout.markSessionExpiredByStripeSessionId
		};
	}

	return null;
}

async function handleExpiredCheckout(ctx: ActionCtx, event: StripeSdk.CheckoutSessionExpiredEvent) {
	const session = event.data.object;
	const stripeSessionId = session.id;
	const expireTarget = getExpiredCheckoutTarget(session.metadata);

	if (expireTarget === null) {
		logError({
			operation: "stripe.checkout.expired.metadata.validate",
			reason: "STRIPE_CHECKOUT_METADATA_MISSING",
			eventId: event.id,
			sessionId: stripeSessionId
		});

		return new Response("expired", { status: 200 });
	}

	const result = await fromConvexTuple(ctx.runMutation(expireTarget.mutation, { stripeSessionId }));

	if (result.isErr()) {
		logError({
			operation: expireTarget.operation,
			reason: result.error.reason,
			eventId: event.id,
			sessionId: stripeSessionId,
			...expireTarget.context
		});
	}

	return new Response("expired", { status: 200 });
}

async function handleStripeEvent(ctx: ActionCtx, event: StripeSdk.Event) {
	if (event.type === "checkout.session.completed") {
		return handleCompletedCheckout(ctx, event);
	}

	if (event.type === "invoice.paid") {
		return handlePaidInvoice(ctx, event);
	}

	if (event.type === "checkout.session.expired") {
		return handleExpiredCheckout(ctx, event);
	}

	return new Response("ignored", { status: 200 });
}

http.route({
	path: "/stripe/webhook",
	method: "POST",
	handler: httpAction(async (ctx, req) => {
		const signature = req.headers.get("stripe-signature");

		if (!signature) {
			return new Response("Missing Stripe signature header", { status: 400 });
		}

		const body = await req.text();
		let event: StripeSdk.Event;

		try {
			event = await verifyStripeWebhookEvent(body, signature, env.STRIPE_WEBHOOK_SECRET);
		} catch (error) {
			logError(
				{
					operation: "stripe.webhook.signature.verify",
					reason: "STRIPE_WEBHOOK_SIGNATURE_INVALID"
				},
				error
			);

			return new Response("Invalid Stripe webhook signature", { status: 400 });
		}

		return handleStripeEvent(ctx, event);
	})
});

export default http;
