/**
 * Package receipt resend reports the failure that it records.
 *
 * 1. Email delivery failures
 *    Request and response failures return their original domain reason to the caller.
 *
 * 2. Failure recording
 *    Resend persists the same reason and marks the paid package's email as failed.
 */
import { http, HttpResponse } from "msw";
import { describe, expect, test } from "vitest";
import { api } from "#convex/_generated/api";
import { createConvexTest } from "#convex/test.setup";
import { packageDocument } from "#convex/tests/insertDocumentDefaults";
import { mswServer } from "#convex/tests/mswServer";

describe("package receipt email errors", () => {
	test.each([
		{ reason: "EMAIL_REQUEST_FAILED", respond: () => HttpResponse.error() },
		{
			reason: "EMAIL_RESPONSE_FAILED",
			respond: () => new HttpResponse("Email rejected", { status: 503 })
		}
	] as const)(
		"returns and records $reason without replacing the reason",
		async ({ reason, respond }) => {
			const t = createConvexTest();

			const staff = t.withIdentity({
				email: "admin@vvstudios.com.au",
				publicMetadata: { role: "admin" }
			});

			const packageId = await t.run((ctx) =>
				ctx.db.insert(
					"packages",
					packageDocument({
						name: "Package customer",
						phone: "0400000000",
						accountName: "Package account",
						email: "customer@example.com",
						duration: "1h",
						addons: [],
						packageSize: 4,
						singleSessionAmount: 100,
						packageSubtotalAmount: 400,
						discountPercent: 10,
						discountAmount: 40,
						totalDueAmount: 360,
						status: "paid",
						archived: false,
						createdAt: Date.parse("2030-01-01T00:00:00.000Z"),
						paidAt: Date.parse("2030-01-01T00:00:00.000Z"),
						expiresAt: Date.parse("2030-04-01T00:00:00.000Z"),
						receiptEmailStatus: "pending"
					})
				)
			);

			mswServer.use(http.post("https://api.resend.com/emails", respond));

			const result = await staff.action(api.packages.payment.resendPackageEmail, { packageId });

			const packageRecord = await t.run((ctx) => ctx.db.get("packages", packageId));

			expect({
				result,
				status: packageRecord?.status,
				emailStatus: packageRecord?.receiptEmailStatus,
				error: packageRecord?.receiptEmailFailureCode
			}).toEqual({
				result: [{ reason }, null],
				status: "schedule_email_failed",
				emailStatus: "failed",
				error: reason
			});
		}
	);
});
