import { err, ok, type Result, type ResultAsync } from "neverthrow";
import type { Doc, Id } from "#convex/_generated/dataModel";
import type { MutationCtx } from "#convex/_generated/server";
import type { PackageSchedulingDetails } from "#convex/packages/lib/scheduling";
import type { PaidPackageResult } from "#convex/packages/lib/payment";
import { searchBlobPatchForPackage } from "#convex/shared/lib/adminSearch/adminSearchBlob";
import { okOrThrow } from "#convex/shared/lib/result";
import { isPaidPackageStatus } from "#convex/shared/lib/status";
import { resolveReceiptNumber } from "#studio/features/booking-invoice/lib/receipt-number";

export type { PackageSchedulingDetails } from "#convex/packages/lib/scheduling";

export function rejectAlreadyPaidPackage(
	packageFromDb: Doc<"packages">
): Result<Doc<"packages">, { reason: "PACKAGE_ALREADY_PAID" }> {
	if (isPaidPackageStatus(packageFromDb.status)) {
		return err({ reason: "PACKAGE_ALREADY_PAID" });
	}

	return ok(packageFromDb);
}

export interface PackagePaidLifecyclePatch {
	expiresAt: number;
	paidAt: number;
	packageReminderState: undefined;
	scheduleLinkStatus: "active";
	scheduleTokenHash: string;
	status: "schedule_email_failed";
	receiptNumber?: string;
	searchBlob?: string;
}

export function buildPackagePaidLifecyclePatch(
	packageFromDb: Doc<"packages">,
	paidAt: number,
	packageSchedulingDetails: PackageSchedulingDetails
): PackagePaidLifecyclePatch {
	const paidLifecyclePatch: PackagePaidLifecyclePatch = {
		expiresAt: packageSchedulingDetails.expiresAt,
		paidAt,
		packageReminderState: undefined,
		scheduleLinkStatus: "active",
		scheduleTokenHash: packageSchedulingDetails.scheduleTokenHash,
		status: "schedule_email_failed"
	};

	if (packageFromDb.receiptNumber) {
		return paidLifecyclePatch;
	}

	const receiptNumber = resolveReceiptNumber(packageFromDb, paidAt);
	const searchBlobPatch = searchBlobPatchForPackage(packageFromDb, { receiptNumber });

	return { ...paidLifecyclePatch, receiptNumber, ...searchBlobPatch };
}

export function patchPackagePaidLifecycle(
	ctx: MutationCtx,
	packageId: Id<"packages">,
	patch: PackagePaidLifecyclePatch
): ResultAsync<null, never> {
	return okOrThrow(ctx.db.patch("packages", packageId, patch).then(() => null));
}

export function patchPackagePaidAfterSchedulingDetails(
	ctx: MutationCtx,
	packageId: Id<"packages">,
	paidAt: number,
	packageSchedulingDetails: PackageSchedulingDetails
) {
	const patch = buildPackagePaidLifecyclePatch(
		packageSchedulingDetails.packageFromDb,
		paidAt,
		packageSchedulingDetails
	);

	return patchPackagePaidLifecycle(ctx, packageId, patch).map(() => packageSchedulingDetails);
}

export function buildPaidPackageResult(
	packageSchedulingDetails: PackageSchedulingDetails,
	paidAt: number
): PaidPackageResult {
	const packageFromDb = packageSchedulingDetails.packageFromDb;
	const receiptNumber = resolveReceiptNumber(packageFromDb, paidAt);

	return {
		expiresAt: packageSchedulingDetails.expiresAt,
		paidAt,
		packageRecord: {
			...packageFromDb,
			expiresAt: packageSchedulingDetails.expiresAt,
			paidAt,
			receiptNumber,
			scheduleLinkStatus: "active",
			scheduleTokenHash: packageSchedulingDetails.scheduleTokenHash,
			status: "schedule_email_failed"
		},
		token: packageSchedulingDetails.token
	};
}

interface PaidPackageDoc extends Doc<"packages"> {
	expiresAt: number;
	paidAt: number;
}

export function refreshedScheduleTokenResultForPackage(
	packageFromDb: PaidPackageDoc,
	scheduleTokenHash: string,
	token: string
): PaidPackageResult {
	return {
		expiresAt: packageFromDb.expiresAt,
		paidAt: packageFromDb.paidAt,
		packageRecord: { ...packageFromDb, scheduleLinkStatus: "active", scheduleTokenHash },
		token
	};
}
