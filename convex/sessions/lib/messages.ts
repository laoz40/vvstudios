import type { UserIdentity } from "convex/server";
import type { Doc, Id } from "#convex/_generated/dataModel";
import type { MutationCtx, QueryCtx } from "#convex/_generated/server";
import { isAdminIdentity } from "#convex/shared/lib/auth";

type Session = Doc<"bookings">;

type Message = Pick<Doc<"sessionMessages">, "role" | "text" | "author" | "sequence">;

const labels = { client: "Client notes", admin: "Admin", editor: "Editor" };

function legacyMessages(session: Session) {
	const messages: Message[] = [];

	function add(role: Message["role"], text?: string) {
		if (text?.trim())
			messages.push({ role, text, author: { kind: "legacy" }, sequence: messages.length + 1 });
	}

	add("client", session.notes);
	add("admin", session.adminNotes);
	add("editor", session.editorNotes);

	return messages;
}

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

export async function conversationSummary(ctx: QueryCtx, session: Session) {
	const latest =
		(await messagesForSession(ctx, session._id).order("desc").first()) ??
		legacyMessages(session).at(-1);

	return { count: latest?.sequence ?? 0, latest: latest ? displayMessage(latest) : null };
}

export async function conversationHistory(ctx: QueryCtx, session: Session) {
	const messages = await messagesForSession(ctx, session._id).collect();

	return (messages.length ? messages : legacyMessages(session)).map(displayMessage);
}

export async function latestClientNotes(ctx: QueryCtx, session: Session) {
	const latest = await ctx.db
		.query("sessionMessages")
		.withIndex("by_bookingId_role_sequence", (q) =>
			q.eq("bookingId", session._id).eq("role", "client")
		)
		.order("desc")
		.first();

	return (latest?.text ?? session.notes) || undefined;
}

// Import before the first write so an online backfill and new messages share one ordering.
export async function importSessionNotes(ctx: MutationCtx, session: Session) {
	if (
		session.notes === undefined &&
		session.adminNotes === undefined &&
		session.editorNotes === undefined
	)
		return 0;
	const messages = legacyMessages(session);

	await Promise.all(
		messages.map((message) =>
			ctx.db.insert("sessionMessages", { bookingId: session._id, ...message })
		)
	);
	await ctx.db.patch("bookings", session._id, {
		notes: undefined,
		adminNotes: undefined,
		editorNotes: undefined
	});

	return messages.length;
}

async function appendMessage(
	ctx: MutationCtx,
	session: Session,
	message: Omit<Message, "sequence">
) {
	await importSessionNotes(ctx, session);
	const latest = await messagesForSession(ctx, session._id).order("desc").first();
	await ctx.db.insert("sessionMessages", {
		bookingId: session._id,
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
	const session = await ctx.db.get("bookings", bookingId);

	if (!session) throw new Error("Session not found");

	if (((await latestClientNotes(ctx, session)) ?? "") === text) return;
	await appendMessage(ctx, session, {
		role: "client",
		text,
		author: { kind: "client", sentAt: Date.now() }
	});
}

export async function appendStaffMessage(
	ctx: MutationCtx,
	session: Session,
	identity: UserIdentity,
	text: string
) {
	if (!text) return;
	const role = isAdminIdentity(identity) ? "admin" : "editor";

	const name =
		identity.name?.trim() ||
		[identity.givenName, identity.familyName].filter(Boolean).join(" ") ||
		labels[role];

	return appendMessage(ctx, session, {
		role,
		text,
		author: { kind: "staff", tokenIdentifier: identity.tokenIdentifier, name, sentAt: Date.now() }
	});
}

export async function importNotesPage(ctx: MutationCtx, cursor: string | null) {
	const { page, continueCursor, isDone } = await ctx.db
		.query("bookings")
		.paginate({ cursor, numItems: 50 });

	const counts = await Promise.all(page.map((session) => importSessionNotes(ctx, session)));
	let imported = 0;

	for (const count of counts) imported += count;

	return { imported, continueCursor, isDone };
}
