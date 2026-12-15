import type { QueryCtx } from "#convex/_generated/server";
import { conversationSummary } from "#convex/sessions/lib/messages";
import type { Doc } from "#convex/_generated/dataModel";
import { parseDurationMinutes } from "#convex/sessions/lib/calendarTime";
import { isConfirmedSessionStatus } from "#convex/shared/lib/status";

export function isActiveEditorJob(booking: Doc<"bookings">, now: number) {
	if (!isConfirmedSessionStatus(booking.status) || booking.editStatus === "completed") {
		return false;
	}

	const duration = parseDurationMinutes(booking.duration);

	return duration.isOk() && booking.sessionStartAt + duration.value * 60_000 <= now;
}

export function loadActiveJobRows(ctx: QueryCtx, active: Doc<"bookings">[], viewerToken: string) {
	return Promise.all(
		active.map(async (booking) => {
			const {
				_id,
				name,
				accountName,
				date,
				time,
				duration,
				service,
				addons,
				essentialEditQuantity,
				completeEditQuantity,
				clipsPackageQuantity,
				handcraftedClipsQuantity,
				editorDueDate,
				editStatus,
				sessionStartAt
			} = booking;

			return {
				_id,
				name,
				accountName,
				date,
				time,
				duration,
				service,
				addons,
				essentialEditQuantity,
				completeEditQuantity,
				clipsPackageQuantity,
				handcraftedClipsQuantity,
				editorDueDate,
				conversation: await conversationSummary(ctx, booking._id, viewerToken),
				editStatus,
				sessionStartAt
			};
		})
	);
}
