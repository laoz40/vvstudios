import type { UserIdentity } from "convex/server";
import type { Doc, Id } from "#convex/_generated/dataModel";
import type { MutationCtx, QueryCtx } from "#convex/_generated/server";
import { isAdminIdentity } from "#convex/shared/lib/auth";

interface NewMessage {
	role: Doc<"sessionMessages">["role"];
	text: string;
	author: Doc<"sessionMessages">["author"];
}

interface Message extends NewMessage {
	sequence: number;
}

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

async function loadMessageReads(ctx: QueryCtx, bookingId: Id<"bookings">, viewerToken: string) {
	const rows = await ctx.db
		.query("sessionMessageReads")
		.withIndex("by_bookingId_tokenIdentifier_sequence", (q) =>
			q.eq("bookingId", bookingId).eq("tokenIdentifier", viewerToken)
		)
		.collect();

	return new Map(rows.map((row) => [row.sequence, row]));
}

function messageState(
	message: Message,
	viewerToken: string,
	readsBySequence: Map<number, Doc<"sessionMessageReads">>
) {
	const isOwn = message.author.kind === "staff" && message.author.tokenIdentifier === viewerToken;
	const isRead = readsBySequence.get(message.sequence)?.isRead ?? message.author.kind === "legacy";

	return { isOwn, isUnread: !isOwn && !isRead };
}

export async function conversationSummary(
	ctx: QueryCtx,
	bookingId: Id<"bookings">,
	viewerToken: string
) {
	const readsBySequence = await loadMessageReads(ctx, bookingId, viewerToken);
	let latest = null;
	let hasUnread = false;

	for await (const message of messagesForSession(ctx, bookingId).order("desc")) {
		const state = messageState(message, viewerToken, readsBySequence);

		if (latest === null) {
			latest = { ...displayMessage(message), ...state };
		}

		if (state.isUnread) {
			hasUnread = true;
			break;
		}
	}

	return { count: latest?.sequence ?? 0, latest, hasUnread };
}

async function loadConversation(ctx: QueryCtx, bookingId: Id<"bookings">, viewerToken: string) {
	const [messages, readsBySequence] = await Promise.all([
		messagesForSession(ctx, bookingId).collect(),
		loadMessageReads(ctx, bookingId, viewerToken)
	]);

	return { messages, readsBySequence };
}

export async function conversationHistory(
	ctx: QueryCtx,
	bookingId: Id<"bookings">,
	viewerToken: string
) {
	const { messages, readsBySequence } = await loadConversation(ctx, bookingId, viewerToken);

	return messages.map((message) => ({
		...displayMessage(message),
		...messageState(message, viewerToken, readsBySequence)
	}));
}

export async function setMessageReads(
	ctx: MutationCtx,
	bookingId: Id<"bookings">,
	viewerToken: string,
	sequences: number[],
	isRead: boolean
) {
	const selected = new Set(sequences);
	const { messages, readsBySequence } = await loadConversation(ctx, bookingId, viewerToken);
	const writes = [];

	for (const message of messages) {
		const { sequence } = message;

		if (!selected.has(sequence)) continue;
		const { isOwn, isUnread } = messageState(message, viewerToken, readsBySequence);

		if (isOwn || isUnread === !isRead) continue;
		// Only store rows that differ from the default read state (legacy = read, others = unread).
		const existingRead = readsBySequence.get(sequence);
		writes.push(
			existingRead
				? ctx.db.delete("sessionMessageReads", existingRead._id)
				: ctx.db.insert("sessionMessageReads", {
						bookingId,
						tokenIdentifier: viewerToken,
						sequence,
						isRead
					})
		);
	}

	await Promise.all(writes);

	return null;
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

async function appendMessage(ctx: MutationCtx, bookingId: Id<"bookings">, message: NewMessage) {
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
