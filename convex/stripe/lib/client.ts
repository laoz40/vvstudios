import StripeSdk from "stripe";
import { env } from "#convex/env";

export function getStripeClient() {
	return new StripeSdk(env.STRIPE_SECRET_KEY, { apiVersion: "2026-03-25.dahlia" });
}

export type StripeClient = ReturnType<typeof getStripeClient>;

export function audToStripeUnitAmount(amount: number) {
	return Math.round(amount * 100);
}

export function constructStripeWebhookEvent(
	body: string,
	signature: string,
	webhookSecret: string
) {
	return getStripeClient().webhooks.constructEventAsync(body, signature, webhookSecret);
}
