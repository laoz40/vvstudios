"use node";

import { errAsync, type ResultAsync } from "neverthrow";
import type Stripe from "stripe";
import { internal } from "#convex/_generated/api";
import type { Id } from "#convex/_generated/dataModel";
import type { ActionCtx } from "#convex/_generated/server";
import { env } from "#convex/env";
import { logError } from "#convex/shared/lib/logger";
import { fromConvexTuple, tryPromise } from "#convex/shared/lib/result";
import { audToStripeUnitAmount } from "#convex/stripe/lib/client";
import type { SessionAvailabilityValidationError } from "#convex/sessions/lib/calendarTime";
import type {
	BuildSessionCheckoutLineItemsInput,
	PackageCheckoutDiscount,
	SessionCheckoutLineItem
} from "#studio/features/booking-invoice/lib/stripe-checkout-line-items";

export interface StripeCheckoutCreateFailed {
	reason: "STRIPE_CHECKOUT_CREATE_FAILED";
}

export interface StripeCheckoutCloseFailed {
	reason: "STRIPE_CHECKOUT_CLOSE_FAILED";
}

export interface SessionCheckoutBooking extends BuildSessionCheckoutLineItemsInput {
	name: string;
	phone: string;
	accountName: string;
	abn?: string;
	email: string;
	date: string;
	time: string;
	service: string;
	notes?: string;
}

interface SessionCheckoutDraft {
	bookingId: Id<"bookings">;
	lineItems: SessionCheckoutLineItem[];
}

interface SessionCheckoutDraftWithCustomer extends SessionCheckoutDraft {
	stripeCustomerId: string;
}

interface StripeCheckoutDraft extends SessionCheckoutDraftWithCustomer {
	session: Stripe.Checkout.Session;
}

export function createPendingSessionForCheckout(
	ctx: ActionCtx,
	booking: SessionCheckoutBooking
): ResultAsync<{ bookingId: Id<"bookings"> }, SessionAvailabilityValidationError> {
	return fromConvexTuple(
		ctx.runMutation(internal.sessions.checkout.createPendingSession, {
			name: booking.name,
			phone: booking.phone,
			accountName: booking.accountName,
			abn: booking.abn,
			email: booking.email,
			date: booking.date,
			time: booking.time,
			duration: booking.duration,
			service: booking.service,
			addons: [...booking.addons],
			essentialEditQuantity: booking.essentialEditQuantity || undefined,
			completeEditQuantity: booking.completeEditQuantity || undefined,
			clipsPackageQuantity: booking.clipsPackageQuantity || undefined,
			handcraftedClipsQuantity: booking.handcraftedClipsQuantity || undefined,
			notes: booking.notes || undefined
		})
	);
}

export function createStripeCheckoutCustomer(
	stripe: Stripe,
	booking: { email: string; name: string },
	checkoutDraft: SessionCheckoutDraft
): ResultAsync<SessionCheckoutDraftWithCustomer, StripeCheckoutCreateFailed>;
export function createStripeCheckoutCustomer(
	stripe: Stripe,
	booking: { email: string; name: string },
	checkoutDraft: PackageCheckoutDraft
): ResultAsync<PackageCheckoutCustomerDraft, StripeCheckoutCreateFailed>;
export function createStripeCheckoutCustomer(
	stripe: Stripe,
	booking: { email: string; name: string },
	checkoutDraft: SessionCheckoutDraft | PackageCheckoutDraft
): ResultAsync<
	SessionCheckoutDraftWithCustomer | PackageCheckoutCustomerDraft,
	StripeCheckoutCreateFailed
> {
	return tryPromise({
		try: () =>
			stripe.customers
				.create({ email: booking.email, name: booking.name })
				.then((customer) => ({ ...checkoutDraft, stripeCustomerId: customer.id })),
		catch: (cause) => {
			const failure = { reason: "STRIPE_CHECKOUT_CREATE_FAILED" } as const;

			logError(
				{
					operation: "stripe.checkout.customer.create",
					...failure,
					bookingId: "bookingId" in checkoutDraft ? checkoutDraft.bookingId : undefined,
					packageId: "packageId" in checkoutDraft ? checkoutDraft.packageId : undefined
				},
				cause
			);

			return failure;
		}
	});
}

export function createEmbeddedStripeCheckoutSession(
	stripe: Stripe,
	checkoutDraft: SessionCheckoutDraftWithCustomer
): ResultAsync<StripeCheckoutDraft, StripeCheckoutCreateFailed> {
	return tryPromise({
		try: () =>
			stripe.checkout.sessions
				.create({
					mode: "payment",
					ui_mode: "embedded_page",
					payment_method_types: ["card"],
					return_url: `${env.STRIPE_CHECKOUT_RETURN_URL}?session_id={CHECKOUT_SESSION_ID}`,
					customer: checkoutDraft.stripeCustomerId,
					metadata: { bookingId: checkoutDraft.bookingId },
					line_items: checkoutDraft.lineItems,
					payment_intent_data: { description: "Studio booking" }
				})
				.then((session) => ({ ...checkoutDraft, session })),
		catch: (cause) => {
			const failure = { reason: "STRIPE_CHECKOUT_CREATE_FAILED" } as const;

			logError(
				{
					operation: "stripe.checkout.session.create",
					...failure,
					bookingId: checkoutDraft.bookingId
				},
				cause
			);

			return failure;
		}
	});
}

export function linkStripeCheckoutToPendingBooking(
	ctx: ActionCtx,
	checkoutDraft: StripeCheckoutDraft
): ResultAsync<
	{ bookingId: Id<"bookings">; clientSecret: string; stripeSessionId: string },
	StripeCheckoutCreateFailed
> {
	const clientSecret = checkoutDraft.session.client_secret;

	if (!clientSecret) {
		return errAsync({ reason: "STRIPE_CHECKOUT_CREATE_FAILED" });
	}

	return fromConvexTuple(
		ctx.runMutation(internal.sessions.checkout.setSessionStripeSessionId, {
			bookingId: checkoutDraft.bookingId,
			stripeSessionId: checkoutDraft.session.id,
			stripeCustomerId: checkoutDraft.stripeCustomerId
		})
	).map(() => ({
		bookingId: checkoutDraft.bookingId,
		clientSecret,
		stripeSessionId: checkoutDraft.session.id
	}));
}

interface PackageCheckoutDraft {
	packageId: Id<"packages">;
	lineItems: SessionCheckoutLineItem[];
	discount: PackageCheckoutDiscount;
}

interface PackageCheckoutCustomerDraft extends PackageCheckoutDraft {
	stripeCustomerId: string;
}

interface PackageCheckoutSessionDraft extends PackageCheckoutCustomerDraft {
	couponId: string;
}

interface StripePackageCheckoutDraft extends PackageCheckoutCustomerDraft {
	session: Stripe.Checkout.Session;
}

export function createStripeCheckoutDiscountCoupon(
	stripe: Stripe,
	discount: PackageCheckoutDiscount
): ResultAsync<{ couponId: string }, StripeCheckoutCreateFailed> {
	return tryPromise({
		try: () =>
			stripe.coupons
				.create({
					amount_off: audToStripeUnitAmount(discount.amount),
					currency: "aud",
					duration: "once",
					name: discount.description
				})
				.then((coupon) => ({ couponId: coupon.id })),
		catch: (cause) => {
			const failure = { reason: "STRIPE_CHECKOUT_CREATE_FAILED" } as const;

			logError({ operation: "stripe.checkout.coupon.create", ...failure }, cause);

			return failure;
		}
	});
}

export function createEmbeddedStripePackageCheckoutSession(
	stripe: Stripe,
	checkoutDraft: PackageCheckoutSessionDraft
): ResultAsync<StripePackageCheckoutDraft, StripeCheckoutCreateFailed> {
	return tryPromise({
		try: () =>
			stripe.checkout.sessions
				.create({
					mode: "payment",
					ui_mode: "embedded_page",
					payment_method_types: ["card"],
					return_url: `${env.STRIPE_CHECKOUT_RETURN_URL}?session_id={CHECKOUT_SESSION_ID}`,
					customer: checkoutDraft.stripeCustomerId,
					metadata: { packageId: checkoutDraft.packageId },
					line_items: checkoutDraft.lineItems,
					discounts: [{ coupon: checkoutDraft.couponId }],
					payment_intent_data: { description: "Package booking" }
				})
				.then((session) => ({
					packageId: checkoutDraft.packageId,
					lineItems: checkoutDraft.lineItems,
					discount: checkoutDraft.discount,
					stripeCustomerId: checkoutDraft.stripeCustomerId,
					session
				})),
		catch: (cause) => {
			const failure = { reason: "STRIPE_CHECKOUT_CREATE_FAILED" } as const;

			logError(
				{
					operation: "stripe.packageCheckout.session.create",
					...failure,
					packageId: checkoutDraft.packageId
				},
				cause
			);

			return failure;
		}
	});
}

interface StripeCheckoutCloseArgs {
	stripeSessionId: string;
	bookingId?: Id<"bookings">;
	packageId?: Id<"packages">;
	revisionRoundId?: Id<"revisionRounds">;
}

async function expireCheckoutSessionOrReadTerminal(stripe: Stripe, stripeSessionId: string) {
	return stripe.checkout.sessions.expire(stripeSessionId).catch(async (expireError) => {
		const current = await stripe.checkout.sessions.retrieve(stripeSessionId);

		if (current.status !== "open") {
			return current;
		}

		throw expireError;
	});
}

export function closeOpenStripeCheckoutSession(
	stripe: Stripe,
	args: StripeCheckoutCloseArgs
): ResultAsync<Stripe.Checkout.Session, StripeCheckoutCloseFailed> {
	return tryPromise({
		try: () => expireCheckoutSessionOrReadTerminal(stripe, args.stripeSessionId),
		catch: (cause) => {
			const failure = { reason: "STRIPE_CHECKOUT_CLOSE_FAILED" } as const;

			logError(
				{
					operation: "stripe.checkout.session.close",
					stripeSessionId: args.stripeSessionId,
					bookingId: args.bookingId,
					packageId: args.packageId,
					revisionRoundId: args.revisionRoundId,
					...failure
				},
				cause
			);

			return failure;
		}
	});
}

export function linkStripeCheckoutToPendingPackage(
	ctx: ActionCtx,
	checkoutDraft: StripePackageCheckoutDraft
): ResultAsync<
	{ packageId: Id<"packages">; clientSecret: string; stripeSessionId: string },
	StripeCheckoutCreateFailed
> {
	const clientSecret = checkoutDraft.session.client_secret;

	if (!clientSecret) {
		return errAsync({ reason: "STRIPE_CHECKOUT_CREATE_FAILED" });
	}

	return fromConvexTuple(
		ctx.runMutation(internal.packages.checkout.setPackageStripeSessionId, {
			packageId: checkoutDraft.packageId,
			stripeSessionId: checkoutDraft.session.id,
			stripeCustomerId: checkoutDraft.stripeCustomerId
		})
	).map(() => ({
		packageId: checkoutDraft.packageId,
		clientSecret,
		stripeSessionId: checkoutDraft.session.id
	}));
}
