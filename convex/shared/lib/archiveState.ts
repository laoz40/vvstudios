import type { Id } from "#convex/_generated/dataModel";
import type { MutationCtx } from "#convex/_generated/server";
import { okOrThrow } from "#convex/shared/lib/result";

export function setBookingArchived(ctx: MutationCtx, bookingId: Id<"bookings">, archived: boolean) {
	return okOrThrow(ctx.db.patch("bookings", bookingId, { archived }).then(() => null));
}

export function setPackageArchived(ctx: MutationCtx, packageId: Id<"packages">, archived: boolean) {
	return okOrThrow(ctx.db.patch("packages", packageId, { archived }).then(() => null));
}
