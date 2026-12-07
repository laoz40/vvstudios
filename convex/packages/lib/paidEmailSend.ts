import type { Id } from "#convex/_generated/dataModel";
import { internal } from "#convex/_generated/api";
import type { ActionCtx } from "#convex/_generated/server";
import { fromConvexTuple } from "#convex/shared/lib/result";

export type PackageReceiptEmailAttempt =
	| { status: "sent"; receiptNumber: string }
	| { status: "failed"; failureCode: string };

export function packageReceiptEmailAttemptArgs(
	packageId: Id<"packages">,
	attempt: PackageReceiptEmailAttempt
) {
	return attempt.status === "sent"
		? { packageId, status: attempt.status, receiptNumber: attempt.receiptNumber }
		: { packageId, status: attempt.status, failureCode: attempt.failureCode };
}

export function recordPackageScheduleEmailAttempt(
	ctx: ActionCtx,
	packageId: Id<"packages">,
	status: "sent" | "failed"
) {
	return fromConvexTuple(
		ctx.runMutation(internal.packages.admin.markPackageScheduleEmailAttempt, { packageId, status })
	);
}

export function recordPackageReceiptEmailAttempt(
	ctx: ActionCtx,
	packageId: Id<"packages">,
	attempt: PackageReceiptEmailAttempt
) {
	return fromConvexTuple(
		ctx.runMutation(
			internal.packages.admin.markPackageReceiptEmailAttempt,
			packageReceiptEmailAttemptArgs(packageId, attempt)
		)
	);
}
