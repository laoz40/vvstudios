"use node";

import type { ResultAsync } from "neverthrow";
import { internal } from "#convex/_generated/api";
import type { Doc } from "#convex/_generated/dataModel";
import type { ActionCtx } from "#convex/_generated/server";
import { fromConvexTuple } from "#convex/shared/lib/result";
import type { SaveAdminSessionUpdateArgs } from "#convex/sessions/lib/schedulingArgs";
import type { AdminSessionUpdateError } from "#convex/sessions/lib/adminEdit";
import type {
	LockRescheduleLinkError,
	RescheduleLinkLookupError
} from "#convex/sessions/lib/rescheduleLinks";

type UnlockRescheduleLinkError =
	| { reason: "RESCHEDULE_LINK_NOT_FOUND" }
	| { reason: "RESCHEDULE_LINK_USED" };

export interface ValidRescheduleDetails {
	session: Doc<"bookings">;
	link: Doc<"bookingRescheduleLinks">;
}

export function loadValidRescheduleLinkAndSession(
	ctx: ActionCtx,
	args: { token: string; now: number }
): ResultAsync<ValidRescheduleDetails, RescheduleLinkLookupError> {
	return fromConvexTuple(
		ctx.runQuery(internal.sessions.reschedule.getValidRescheduleLinkAndSession, {
			now: args.now,
			token: args.token
		})
	);
}

export function lockRescheduleLink(
	ctx: ActionCtx,
	args: { linkId: Doc<"bookingRescheduleLinks">["_id"]; now: number }
): ResultAsync<null, LockRescheduleLinkError> {
	return fromConvexTuple(
		ctx.runMutation(internal.sessions.reschedule.lockRescheduleLink, {
			linkId: args.linkId,
			now: args.now
		})
	);
}

export function unlockRescheduleLink(
	ctx: ActionCtx,
	args: { linkId: Doc<"bookingRescheduleLinks">["_id"]; lockedAt: number; expiresAt?: number }
): ResultAsync<null, UnlockRescheduleLinkError> {
	if (args.expiresAt === undefined) {
		return fromConvexTuple(
			ctx.runMutation(internal.sessions.reschedule.unlockRescheduleLink, {
				linkId: args.linkId,
				lockedAt: args.lockedAt
			})
		);
	}

	return fromConvexTuple(
		ctx.runMutation(internal.sessions.reschedule.unlockRescheduleLink, {
			linkId: args.linkId,
			lockedAt: args.lockedAt,
			expiresAt: args.expiresAt
		})
	);
}

export function saveAdminSessionUpdate(
	ctx: ActionCtx,
	saveArgs: SaveAdminSessionUpdateArgs
): ResultAsync<null, AdminSessionUpdateError> {
	return fromConvexTuple(
		ctx.runMutation(internal.sessions.scheduling.saveAdminSessionUpdate, saveArgs)
	);
}
