import { appendClientNotes } from "#convex/sessions/lib/messages";
import type { Doc } from "#convex/_generated/dataModel";
import type { MutationCtx } from "#convex/_generated/server";
import { buildBookingSearchBlob } from "#convex/shared/lib/adminSearch/adminSearchBlob";
import { okOrThrow } from "#convex/shared/lib/result";

type BookingInsert = Omit<Doc<"bookings">, "_id" | "_creationTime" | "searchBlob"> & {
	notes?: string;
};

export function insertBookingWithClientNotes(ctx: MutationCtx, bookingFields: BookingInsert) {
	const { notes, ...fields } = bookingFields;

	return okOrThrow(
		ctx.db.insert("bookings", { ...fields, searchBlob: buildBookingSearchBlob(bookingFields) })
	).map(async (bookingId) => {
		await appendClientNotes(ctx, bookingId, notes);

		return bookingId;
	});
}
