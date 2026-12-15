import type { Doc } from "#convex/_generated/dataModel";
import type { MutationCtx } from "#convex/_generated/server";
import type { PackageReminderType } from "#convex/packages/lib/reminders";
import { okOrThrow } from "#convex/shared/lib/result";

interface PackageReminderArgs {
	packageId: Doc<"packages">["_id"];
	reminderType: PackageReminderType;
}

interface PackageReminderTimestampArgs extends PackageReminderArgs {
	now: number;
}

interface PackageReminderFailureArgs extends PackageReminderArgs {
	failureCode: string;
}

export function patchPackageReminderEmailClaimed(
	ctx: MutationCtx,
	args: PackageReminderTimestampArgs
) {
	return okOrThrow(
		ctx.db
			.patch("packages", args.packageId, {
				packageReminderState: { type: args.reminderType, status: "claimed", claimedAt: args.now }
			})
			.then(() => null)
	);
}

export function patchPackageReminderEmailSent(
	ctx: MutationCtx,
	args: PackageReminderTimestampArgs
) {
	return okOrThrow(
		ctx.db
			.patch("packages", args.packageId, {
				packageReminderState: { type: args.reminderType, status: "sent", sentAt: args.now }
			})
			.then(() => null)
	);
}

export function patchPackageReminderEmailFailed(
	ctx: MutationCtx,
	args: PackageReminderFailureArgs
) {
	return okOrThrow(
		ctx.db
			.patch("packages", args.packageId, {
				packageReminderState: {
					type: args.reminderType,
					status: "failed",
					failureCode: args.failureCode
				}
			})
			.then(() => null)
	);
}
