import type { UserIdentity } from "convex/server";
import type { Doc, Id } from "#convex/_generated/dataModel";
import type { MutationCtx, QueryCtx } from "#convex/_generated/server";
import { isAdminIdentity } from "#convex/shared/lib/auth";

type Message = Pick<Doc<"sessionMessages">, "role" | "text" | "author" | "sequence">;

const labels = { client: "Client notes", admin: "Admin", editor: "Editor" };

function displayMessage({ sequence, role, author, text }: Message) {
	return {
		sequence,
		role,
		text,
		sender: author.kind === "staff" ? author.name : labels[role],
		sentAt: author.kind === "legacy" ? undefined : author.sentAt
	};
}

function messagesForSession(ctx: QueryCtx, bookingId: Id<"bookings">) {
	return ctx.db
		.query("sessionMessages")
		.withIndex("by_bookingId_sequence", (q) => q.eq("bookingId", bookingId));
}

export async function conversationSummary(ctx: QueryCtx, bookingId: Id<"bookings">) {
	const latest = await messagesForSession(ctx, bookingId).order("desc").first();

	return { count: latest?.sequence ?? 0, latest: latest ? displayMessage(latest) : null };
}

export async function conversationHistory(ctx: QueryCtx, bookingId: Id<"bookings">) {
	const messages = await messagesForSession(ctx, bookingId).collect();

	return messages.map(displayMessage);
}

export async function latestClientNotes(ctx: QueryCtx, bookingId: Id<"bookings">) {
	const latest = await ctx.db
		.query("sessionMessages")
		.withIndex("by_bookingId_role_sequence", (q) =>
			q.eq("bookingId", bookingId).eq("role", "client")
		)
		.order("desc")
		.first();

	return latest?.text || undefined;
}

async function appendMessage(
	ctx: MutationCtx,
	bookingId: Id<"bookings">,
	message: Omit<Message, "sequence">
) {
	const latest = await messagesForSession(ctx, bookingId).order("desc").first();
	await ctx.db.insert("sessionMessages", {
		bookingId,
		sequence: (latest?.sequence ?? 0) + 1,
		...message
	});
}

export async function appendClientNotes(
	ctx: MutationCtx,
	bookingId: Id<"bookings">,
	text: string | undefined
) {
	if (text === undefined) return;

	if (((await latestClientNotes(ctx, bookingId)) ?? "") === text) return;
	await appendMessage(ctx, bookingId, {
		role: "client",
		text,
		author: { kind: "client", sentAt: Date.now() }
	});
}

export async function appendStaffMessage(
	ctx: MutationCtx,
	bookingId: Id<"bookings">,
	identity: UserIdentity,
	text: string
) {
	if (!text) return;
	const role = isAdminIdentity(identity) ? "admin" : "editor";

	const name =
		identity.name?.trim() ||
		[identity.givenName, identity.familyName].filter(Boolean).join(" ") ||
		labels[role];

	return appendMessage(ctx, bookingId, {
		role,
		text,
		author: { kind: "staff", tokenIdentifier: identity.tokenIdentifier, name, sentAt: Date.now() }
	});
}
