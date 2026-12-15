import { err, ok, type Result, type ResultAsync } from "neverthrow";
import type { Doc, Id } from "#convex/_generated/dataModel";
import { internal } from "#convex/_generated/api";
import type { ActionCtx, MutationCtx, QueryCtx } from "#convex/_generated/server";
import { okOrThrow } from "#convex/shared/lib/result";
import { isPaidPackageStatus } from "#convex/shared/lib/status";

export interface PackageLookupError {
	reason: "PACKAGE_NOT_FOUND";
}

export function packageOrNotFound(packageFromDb: Doc<"packages"> | null) {
	if (packageFromDb === null) {
		return err({ reason: "PACKAGE_NOT_FOUND" as const } satisfies PackageLookupError);
	}

	return ok(packageFromDb);
}

export type ValidPackageByTokenError =
	| { reason: "PACKAGE_LINK_INVALID" }
	| { reason: "PACKAGE_LINK_EXPIRED" }
	| { reason: "PACKAGE_LINK_INACTIVE" }
	| { reason: "PACKAGE_NOT_PAID" };

export interface ValidPackage extends Doc<"packages"> {
	expiresAt: number;
}

export function normalizePackageId(ctx: QueryCtx | MutationCtx, packageId: string) {
	const normalizedPackageId = ctx.db.normalizeId("packages", packageId);

	return normalizedPackageId
		? ok(normalizedPackageId)
		: err({ reason: "PACKAGE_NOT_FOUND" as const });
}

export function lookupPackageByStripeSessionId(
	ctx: QueryCtx | MutationCtx,
	stripeSessionId: string
) {
	return okOrThrow(
		ctx.db
			.query("packages")
			.withIndex("by_stripeSessionId", (indexQuery) =>
				indexQuery.eq("stripeSessionId", stripeSessionId)
			)
			.unique()
	);
}

export function lookupPackageRow(ctx: QueryCtx | MutationCtx, packageId: Id<"packages">) {
	return okOrThrow(ctx.db.get("packages", packageId));
}

export function lookupPackageRowForQuery(ctx: QueryCtx, packageId: Id<"packages">) {
	return ctx.db.get("packages", packageId);
}

export function lookupPackageByIdForAction(ctx: ActionCtx, packageId: Id<"packages">) {
	return okOrThrow(ctx.runQuery(internal.packages.admin.getPackageById, { packageId: packageId }));
}

export function lookupPackageByScheduleTokenHash(
	ctx: QueryCtx | MutationCtx,
	scheduleTokenHash: string
): ResultAsync<Doc<"packages"> | null, never> {
	return okOrThrow(
		ctx.db
			.query("packages")
			.withIndex("by_scheduleTokenHash", (query) =>
				query.eq("scheduleTokenHash", scheduleTokenHash)
			)
			.unique()
	);
}

export function validPackageByToken(
	packageFromDb: Doc<"packages"> | null,
	now: number
): Result<ValidPackage, ValidPackageByTokenError> {
	if (!packageFromDb) return err({ reason: "PACKAGE_LINK_INVALID" });

	if (!isPaidPackageStatus(packageFromDb.status)) {
		return err({ reason: "PACKAGE_NOT_PAID" });
	}

	if (packageFromDb.scheduleLinkStatus !== "active") {
		return err({ reason: "PACKAGE_LINK_INACTIVE" });
	}

	if (packageFromDb.expiresAt === undefined || now >= packageFromDb.expiresAt) {
		return err({ reason: "PACKAGE_LINK_EXPIRED" });
	}

	return ok({ ...packageFromDb, expiresAt: packageFromDb.expiresAt });
}
