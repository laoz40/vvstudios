/**
 * Package adjustment invoices retain their billing and retry behavior across Stripe failures.
 *
 * 1. Delivery
 *    Remote Podcast invoices retain their price, quantity, metadata, and idempotency keys.
 *    Existing products are reused; missing products are created with the adjustment metadata.
 *
 * 2. Failure recovery
 *    Every Stripe operation preserves its domain error and leaves delivery retryable.
 *    Unexpected API failures return the Stripe fallback reason without sending an invoice.
 *    Missing Stripe customers fail before any invoice is created.
 */
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { api, internal } from "#convex/_generated/api";
import type { Id } from "#convex/_generated/dataModel";
import { createConvexTest } from "#convex/test.setup";
import { adminIdentity, seedPackage } from "#convex/tests/insertDocumentDefaults";
import { mswServer } from "#/tests/mswServer";

const now = Date.parse("2030-01-10T00:00:00.000Z");

interface StripeRequest {
	method: string;
	path: string;
	params: Record<string, string>;
	idempotencyKey: string | null;
}

let requests: StripeRequest[];

let rejectPath: string | undefined;

let rejectUnexpected = false;

let noExistingProduct = false;

async function readStripeParams(request: Request) {
	const url = new URL(request.url);

	const searchParams =
		request.method === "GET" ? url.searchParams : new URLSearchParams(await request.text());

	return Object.fromEntries(searchParams.entries());
}

beforeEach(() => {
	requests = [];
	rejectPath = undefined;
	rejectUnexpected = false;
	noExistingProduct = false;
	vi.useFakeTimers({ toFake: ["Date"] });
	vi.setSystemTime(now);
	mswServer.use(
		http.all("https://api.stripe.com/*", async ({ request }) => {
			const url = new URL(request.url);
			const path = url.pathname;
			const params = await readStripeParams(request);
			const idempotencyKey = request.headers.get("idempotency-key");
			requests.push({ method: request.method, path, params, idempotencyKey });

			if (path === rejectPath) {
				return HttpResponse.json(
					{
						error: { type: "invalid_request_error", message: "Rejected", code: "resource_missing" }
					},
					{ status: 400 }
				);
			}

			if (rejectUnexpected && path === "/v1/products/search") {
				return new HttpResponse("Bad Gateway", {
					status: 502,
					headers: { "stripe-should-retry": "false" }
				});
			}

			if (path === "/v1/products/search") {
				return HttpResponse.json({ data: noExistingProduct ? [] : [{ id: "prod_existing" }] });
			}

			if (path === "/v1/invoices") return HttpResponse.json({ id: "in_draft" });

			if (path === "/v1/products") return HttpResponse.json({ id: "prod_created" });

			if (path === "/v1/invoiceitems") return HttpResponse.json({ id: "ii_adjustment" });

			if (path === "/v1/invoices/in_draft/finalize") {
				return HttpResponse.json({ id: "in_finalized" });
			}

			if (path === "/v1/invoices/in_finalized/send") {
				return HttpResponse.json({ id: "in_finalized" });
			}

			throw new Error(`Unexpected Stripe request: ${request.method} ${path}`);
		})
	);
});

afterEach(() => {
	vi.useRealTimers();
});

describe("package adjustment Stripe delivery", () => {
	test("sends an invoice with the adjustment terms and stable retry keys", async () => {
		const t = createConvexTest();
		const { adjustmentId, packageId } = await seedAdjustment(t);

		expect(await sendInvoice(t, adjustmentId)).toEqual([null, null]);

		const invoiceRequest = requests.find(({ path }) => path === "/v1/invoices");
		const invoiceItemRequest = requests.find(({ path }) => path === "/v1/invoiceitems");
		const finalizeRequest = requests.find(({ path }) => path === "/v1/invoices/in_draft/finalize");
		const sendRequest = requests.find(({ path }) => path === "/v1/invoices/in_finalized/send");

		expect(invoiceRequest).toMatchObject({
			method: "POST",
			params: {
				customer: "cus_adjustment",
				collection_method: "send_invoice",
				days_until_due: "7",
				"metadata[adjustmentId]": adjustmentId,
				"metadata[packageId]": packageId
			}
		});
		expect(invoiceItemRequest).toMatchObject({
			method: "POST",
			params: {
				customer: "cus_adjustment",
				invoice: "in_draft",
				quantity: "2",
				"price_data[currency]": "aud",
				"price_data[product]": "prod_existing",
				"price_data[unit_amount]": "5900"
			}
		});
		expect(finalizeRequest?.method).toBe("POST");
		expect(sendRequest?.method).toBe("POST");

		const mutationKeys = [
			invoiceRequest?.idempotencyKey,
			invoiceItemRequest?.idempotencyKey,
			finalizeRequest?.idempotencyKey,
			sendRequest?.idempotencyKey
		];

		expect(mutationKeys.every((key) => key !== undefined && key !== null && key.length > 0)).toBe(
			true
		);
		expect(new Set(mutationKeys).size).toBe(4);

		expect(await readAdjustment(t, adjustmentId)).toMatchObject({
			invoiceEmailStatus: "sent",
			stripeInvoiceId: "in_finalized"
		});
	});

	test("creates a Remote Podcast product when Stripe has no active adjustment product", async () => {
		const t = createConvexTest();
		const { adjustmentId } = await seedAdjustment(t);
		noExistingProduct = true;

		expect(await sendInvoice(t, adjustmentId)).toEqual([null, null]);
		expect(requests.find(({ path }) => path === "/v1/products")).toMatchObject({
			method: "POST",
			path: "/v1/products",
			params: { name: "Remote Podcast", "metadata[kind]": "package_adjustment_remote_podcast" }
		});
		const invoiceItemRequest = requests.find(({ path }) => path === "/v1/invoiceitems");
		expect(invoiceItemRequest).toMatchObject({
			params: {
				"price_data[currency]": "aud",
				"price_data[product]": "prod_created",
				"price_data[unit_amount]": "5900"
			}
		});
	});

	test.each([
		["invoice creation", "/v1/invoices"],
		["product search", "/v1/products/search"],
		["product creation", "/v1/products"],
		["invoice item creation", "/v1/invoiceitems"],
		["finalization", "/v1/invoices/in_draft/finalize"],
		["sending", "/v1/invoices/in_finalized/send"]
	])("preserves Stripe errors and allows retry after %s fails", async (_operation, path) => {
		const t = createConvexTest();
		const { adjustmentId } = await seedAdjustment(t);

		if (path === "/v1/products") noExistingProduct = true;

		rejectPath = path;

		expect(await sendInvoice(t, adjustmentId)).toEqual([
			{ reason: "STRIPE_RESOURCE_MISSING" },
			null
		]);
		const failedAdjustment = await readAdjustment(t, adjustmentId);
		expect(failedAdjustment).toMatchObject({ invoiceEmailStatus: "failed" });
		expect(failedAdjustment).not.toHaveProperty("invoiceEmailClaimedAt");
		expect(failedAdjustment).not.toHaveProperty("stripeInvoiceId");

		rejectPath = undefined;
		expect(
			await t
				.withIdentity(adminIdentity)
				.action(api.packages.adjustmentInvoices.retryPackageAdjustmentInvoiceEmail, {
					adjustmentId
				})
		).toEqual([null, null]);
		expect(await readAdjustment(t, adjustmentId)).toMatchObject({
			invoiceEmailStatus: "sent",
			stripeInvoiceId: "in_finalized"
		});

		const invoiceKeys = requests
			.filter((request) => request.path === "/v1/invoices")
			.map((request) => request.idempotencyKey);

		expect(invoiceKeys).toHaveLength(2);
		expect(invoiceKeys[0]).toBeTruthy();
		expect(invoiceKeys[1]).toBe(invoiceKeys[0]);
	});

	test("returns the Stripe fallback reason for an unexpected API failure", async () => {
		const t = createConvexTest();
		const { adjustmentId } = await seedAdjustment(t);
		rejectUnexpected = true;

		expect(await sendInvoice(t, adjustmentId)).toEqual([{ reason: "STRIPE_API" }, null]);
		const failedAdjustment = await readAdjustment(t, adjustmentId);
		expect(failedAdjustment).toMatchObject({ invoiceEmailStatus: "failed" });
		expect(failedAdjustment).not.toHaveProperty("stripeInvoiceId");
	});

	test("records missing Stripe customers as a failed delivery", async () => {
		const t = createConvexTest();
		const { adjustmentId } = await seedAdjustment(t, {});

		expect(await sendInvoice(t, adjustmentId)).toEqual([
			{ reason: "STRIPE_CUSTOMER_NOT_FOUND" },
			null
		]);
		const failedAdjustment = await readAdjustment(t, adjustmentId);
		expect(failedAdjustment).toMatchObject({ invoiceEmailStatus: "failed" });
		expect(failedAdjustment).not.toHaveProperty("stripeInvoiceId");
	});
});

type TestClient = ReturnType<typeof createConvexTest>;

async function seedAdjustment(
	t: TestClient,
	{ stripeCustomerId }: { stripeCustomerId?: string } = { stripeCustomerId: "cus_adjustment" }
) {
	const packageId = await seedPackage(t, {
		name: "Invoice customer",
		accountName: "Invoice account",
		email: "invoice@example.com",
		singleSessionAmount: 100,
		packageSubtotalAmount: 400,
		discountPercent: 0,
		discountAmount: 0,
		totalDueAmount: 400,
		createdAt: now,
		paidAt: now,
		receiptEmailStatus: "sent",
		stripeCustomerId
	});

	const adjustmentId = await t.run((ctx) =>
		ctx.db.insert("packageAdjustments", {
			outcome: "invoice_required",
			packageId,
			trigger: "package_expired",
			remotePodcastBookingIds: [],
			quantity: 2,
			rate: 59,
			totalAmount: 118,
			invoiceNumber: "TEST-ADJ-1",
			createdAt: now,
			invoiceDueAt: now + 7 * 24 * 60 * 60 * 1000,
			invoiceEmailStatus: "pending",
			paymentStatus: "unpaid"
		})
	);

	return { packageId, adjustmentId };
}

function sendInvoice(t: TestClient, adjustmentId: Id<"packageAdjustments">) {
	return t.action(internal.packages.adjustmentInvoices.sendPackageAdjustmentInvoice, {
		adjustmentId,
		attempt: "automatic"
	});
}

function readAdjustment(t: TestClient, adjustmentId: Id<"packageAdjustments">) {
	return t.run((ctx) => ctx.db.get("packageAdjustments", adjustmentId));
}
