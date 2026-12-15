import type { Doc } from "#convex/_generated/dataModel";
import type { MutationCtx } from "#convex/_generated/server";

type LegacyMessage = { role: Doc<"sessionMessages">["role"]; text: string };

export async function importLegacySessionNotes(ctx: MutationCtx, session: Doc<"bookings">) {
	if (
		session.notes === undefined &&
		session.adminNotes === undefined &&
		session.editorNotes === undefined
	) {
		return undefined;
	}

	const entries: LegacyMessage[] = [];

	if (session.notes?.trim()) entries.push({ role: "client", text: session.notes });

	if (session.adminNotes?.trim()) entries.push({ role: "admin", text: session.adminNotes });

	if (session.editorNotes?.trim()) entries.push({ role: "editor", text: session.editorNotes });

	if (entries.length > 0) {
		const latest = await ctx.db
			.query("sessionMessages")
			.withIndex("by_bookingId_sequence", (q) => q.eq("bookingId", session._id))
			.order("desc")
			.first();

		const baseSequence = latest?.sequence ?? 0;

		await Promise.all(
			entries.map((entry, index) =>
				ctx.db.insert("sessionMessages", {
					bookingId: session._id,
					sequence: baseSequence + index + 1,
					role: entry.role,
					text: entry.text,
					author: { kind: "legacy" }
				})
			)
		);
	}

	return { notes: undefined, adminNotes: undefined, editorNotes: undefined };
}
