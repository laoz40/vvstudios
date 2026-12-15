import { err, ok, okAsync, type Result } from "neverthrow";
import { internal } from "#convex/_generated/api";
import type { Doc, Id } from "#convex/_generated/dataModel";
import type { ActionCtx, MutationCtx, QueryCtx } from "#convex/_generated/server";
import { fromConvexTuple, okOrThrow } from "#convex/shared/lib/result";

import { latestClientNotes } from "#convex/sessions/lib/messages";

// Node actions render receipts and host emails from this internal booking projection.
export async function bookingWithClientNotes(ctx: QueryCtx, booking: Doc<"bookings"> | null) {
	if (!booking) return null;

	return { ...booking, notes: await latestClientNotes(ctx, booking._id) };
}

export function requireBookingRow(
	session: Doc<"bookings"> | null
): Result<Doc<"bookings">, { reason: "BOOKING_NOT_FOUND" }> {
	if (session === null) {
		return err({ reason: "BOOKING_NOT_FOUND" });
	}

	return ok(session);
}

export function getBookingRow(ctx: QueryCtx | MutationCtx, bookingId: Id<"bookings"> | null) {
	if (bookingId === null) {
		return okAsync<Doc<"bookings"> | null>(null);
	}

	return okOrThrow(ctx.db.get("bookings", bookingId));
}

export function getBookingRowForAction(ctx: ActionCtx, bookingId: Id<"bookings">) {
	return fromConvexTuple(ctx.runQuery(internal.sessions.admin.getSessionById, { bookingId }));
}

export function normalizeBookingId(ctx: QueryCtx | MutationCtx, bookingId: string) {
	const normalizedBookingId = ctx.db.normalizeId("bookings", bookingId);

	return normalizedBookingId
		? ok(normalizedBookingId)
		: err({ reason: "BOOKING_NOT_FOUND" as const });
}

export function lookupBookingByStripeSessionId(
	ctx: QueryCtx | MutationCtx,
	stripeSessionId: string
) {
	return okOrThrow(
		ctx.db
			.query("bookings")
			.withIndex("by_stripeSessionId", (indexQuery) =>
				indexQuery.eq("stripeSessionId", stripeSessionId)
			)
			.unique()
	);
}
