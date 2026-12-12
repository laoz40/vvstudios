import { PACKAGE_SIZES } from "#/domain/booking/price-constants";
import { paginationOptsValidator } from "convex/server";
import { ConvexError, v } from "convex/values";
import { ok, safeTry } from "neverthrow";
import { tupleErr, tupleOk } from "#/lib/result";
import { internalMutation, internalQuery, mutation, query } from "#convex/_generated/server";
import { bookingDetailsFieldsValidator } from "#convex/sessions/checkout";
import {
	archivePackageFromAdmin,
	createPendingPackageRecord,
	loadAdminPackageUpdateValidation,
	writeAdminPackageFields
} from "#convex/packages/services/adminMutations";
import { listAdminPackages } from "#convex/packages/services/listAdminPackages";
import { checkBookingSubmitRateLimit } from "#convex/shared/services/rateLimits";
import { requirePermission } from "#convex/shared/services/auth";
import {
	writePackageReceiptEmailAttempt,
	writePackageScheduleEmailAttempt
} from "#convex/packages/services/emailAttempts";
import {
	loadPackageEligibleForInstagramUpdate,
	savePackageInstagramHandle as applyPackageInstagramHandleUpdate
} from "#convex/packages/services/instagram";
import { queryPackageByIdOrNull } from "#convex/packages/services/lookup";
import { markPackagePaidWithScheduleToken } from "#convex/packages/services/paid";
import { refreshPaidPackageScheduleToken } from "#convex/packages/services/tokens";

const packageInvoiceLineItemValidator = v.object({
	amount: v.number(),
	description: v.string(),
	quantity: v.number(),
	rate: v.number()
});

export const checkPackageSubmitRateLimit = internalMutation({
	args: { submitRateLimitKey: v.string() },
	handler: (ctx, args) =>
		checkBookingSubmitRateLimit(ctx, args.submitRateLimitKey).match(tupleOk, tupleErr)
});

export const createPendingPackage = internalMutation({
	args: {
		...bookingDetailsFieldsValidator,
		packageSize: v.union(...PACKAGE_SIZES.map((size) => v.literal(size))),
		singleSessionAmount: v.number(),
		packageSubtotalAmount: v.number(),
		discountPercent: v.number(),
		discountAmount: v.number(),
		totalDueAmount: v.number(),
		invoiceLineItems: v.array(packageInvoiceLineItemValidator)
	},
	handler: (ctx, args) => createPendingPackageRecord(ctx, args).match(tupleOk, tupleErr)
});

export const listPackages = query({
	args: {
		paginationOpts: paginationOptsValidator,
		sortDirection: v.optional(v.union(v.literal("asc"), v.literal("desc"))),
		view: v.optional(v.union(v.literal("inbox"), v.literal("all"))),
		includeStale: v.optional(v.boolean()),
		searchQuery: v.optional(v.string())
	},
	handler: async (ctx, args) => {
		const page = await safeTry(async function* () {
			yield* requirePermission(ctx, "view:packages");
			const packagesPage = yield* listAdminPackages(ctx, args);

			return ok(packagesPage);
		});

		if (page.isErr()) throw new ConvexError(page.error);

		return page.value;
	}
});

export const updatePackageFromAdmin = mutation({
	args: {
		packageId: v.id("packages"),
		...bookingDetailsFieldsValidator,
		packageSize: v.union(...PACKAGE_SIZES.map((size) => v.literal(size))),
		expiresAt: v.optional(v.number())
	},
	handler: (ctx, args) =>
		safeTry(async function* () {
			const validated = yield* loadAdminPackageUpdateValidation(ctx, args);
			const updated = yield* writeAdminPackageFields(ctx, args, validated);

			return ok(updated);
		}).match(tupleOk, tupleErr)
});

export const archivePackage = mutation({
	args: { packageId: v.id("packages"), archived: v.boolean() },
	handler: (ctx, args) => archivePackageFromAdmin(ctx, args).match(tupleOk, tupleErr)
});

export const markPackagePaidAndCreateScheduleToken = internalMutation({
	args: { packageId: v.id("packages"), paidAt: v.number() },
	handler: (ctx, args) => markPackagePaidWithScheduleToken(ctx, args).match(tupleOk, tupleErr)
});

export const refreshPackageScheduleToken = internalMutation({
	args: { packageId: v.id("packages") },
	handler: (ctx, args) =>
		refreshPaidPackageScheduleToken(ctx, args.packageId).match(tupleOk, tupleErr)
});

export const markPackageScheduleEmailAttempt = internalMutation({
	args: { packageId: v.id("packages"), status: v.union(v.literal("sent"), v.literal("failed")) },
	handler: (ctx, args) => writePackageScheduleEmailAttempt(ctx, args).match(tupleOk, tupleErr)
});

export const markPackageReceiptEmailAttempt = internalMutation({
	args: {
		packageId: v.id("packages"),
		status: v.union(v.literal("sent"), v.literal("failed")),
		receiptNumber: v.optional(v.string()),
		failureCode: v.optional(v.string())
	},
	handler: (ctx, args) => writePackageReceiptEmailAttempt(ctx, args).match(tupleOk, tupleErr)
});

export const savePackageInstagramHandle = mutation({
	args: { packageId: v.id("packages"), instagramHandle: v.string() },
	handler: (ctx, args) =>
		safeTry(async function* () {
			const packageFromDb = yield* loadPackageEligibleForInstagramUpdate(ctx, args.packageId);

			const updated = yield* applyPackageInstagramHandleUpdate(ctx, {
				packageFromDb,
				instagramHandle: args.instagramHandle
			});

			return ok(updated);
		}).match(tupleOk, tupleErr)
});

export const getPackageById = internalQuery({
	args: { packageId: v.id("packages") },
	handler: (ctx, args) => queryPackageByIdOrNull(ctx, args.packageId)
});
