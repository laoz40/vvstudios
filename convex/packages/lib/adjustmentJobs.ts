import { okAsync, type ResultAsync } from "neverthrow";
import { internal } from "#convex/_generated/api";
import type { Id } from "#convex/_generated/dataModel";
import type { MutationCtx } from "#convex/_generated/server";
import { okOrThrow } from "#convex/shared/lib/result";

export function scheduleExpiredPackageAdjustmentCheck(
	ctx: MutationCtx,
	args: { packageId: Id<"packages">; expectedExpiresAt: number },
	nextCheckAt: number
): ResultAsync<null, never> {
	return okOrThrow(
		ctx.scheduler.runAt(
			nextCheckAt,
			internal.packages.scheduling.processPackageAdjustmentAtExpiry,
			args
		)
	).map(() => null);
}

export function schedulePackageAdjustmentWhenSessionsComplete(
	ctx: MutationCtx,
	packageId: Id<"packages">
): ResultAsync<null, never> {
	return okOrThrow(
		ctx.scheduler
			.runAfter(0, internal.packages.scheduling.processPackageAdjustmentWhenSessionsComplete, {
				packageId
			})
			.then(() => null)
	);
}

export function scheduleCompletedPackageAdjustmentCheck(
	ctx: MutationCtx,
	packageId: Id<"packages">,
	nextCheckAt: number
): ResultAsync<null, never> {
	return okOrThrow(
		ctx.scheduler.runAt(
			nextCheckAt,
			internal.packages.scheduling.processPackageAdjustmentWhenSessionsComplete,
			{ packageId }
		)
	).map(() => null);
}

export function schedulePackageAdjustmentInvoice(
	ctx: MutationCtx,
	adjustmentId: Id<"packageAdjustments"> | null
): ResultAsync<null, never> {
	if (adjustmentId === null) return okAsync(null);

	return okOrThrow(
		ctx.scheduler.runAfter(0, internal.packages.adjustmentInvoices.sendPackageAdjustmentInvoice, {
			adjustmentId,
			attempt: "automatic"
		})
	).map(() => null);
}
