import { ok, ResultAsync, safeTry } from "neverthrow";
import type { Id, Doc } from "#convex/_generated/dataModel";
import type { MutationCtx, QueryCtx } from "#convex/_generated/server";
import { isAdminIdentity } from "#convex/shared/lib/auth";
import { requirePermission } from "#convex/shared/services/auth";
import { requireDeliverablesOwnership } from "#convex/editor/lib/editorSessions";
import { getSessionFromDb } from "#convex/sessions/services/lookup";
import {
	appendStaffMessage,
	conversationHistory,
	setMessageReads
} from "#convex/sessions/lib/messages";
import { importLegacySessionNotes } from "#convex/sessions/lib/notesMigration";
import {
	loadEditorForAdminNotesNotification,
	scheduleAdminNotesEmail,
	scheduleEditorNotesEmail
} from "#convex/sessions/lib/notesNotification";

function authorizeConversation(
	ctx: QueryCtx,
	bookingId: Id<"bookings">,
	permission: "view:sessions" | "update:deliverables"
) {
	return safeTry(async function* () {
		const identity = yield* requirePermission(ctx, permission);
		const session = yield* getSessionFromDb(ctx, bookingId);
		yield* requireDeliverablesOwnership({ identity, session });

		return ok({ identity, session });
	});
}

export function readConversation(ctx: QueryCtx, bookingId: Id<"bookings">) {
	return authorizeConversation(ctx, bookingId, "view:sessions").map(({ identity, session }) =>
		conversationHistory(ctx, session._id, identity.tokenIdentifier)
	);
}

export function changeMessageReads(
	ctx: MutationCtx,
	bookingId: Id<"bookings">,
	sequences: number[],
	isRead: boolean
) {
	return authorizeConversation(ctx, bookingId, "view:sessions").map(({ identity, session }) =>
		setMessageReads(ctx, session._id, identity.tokenIdentifier, sequences, isRead)
	);
}

export function postMessage(ctx: MutationCtx, bookingId: Id<"bookings">, text: string) {
	return safeTry(async function* () {
		const { identity, session } = yield* authorizeConversation(
			ctx,
			bookingId,
			"update:deliverables"
		);

		yield* ResultAsync.fromSafePromise(appendStaffMessage(ctx, session._id, identity, text));

		return ok({ session, admin: isAdminIdentity(identity) });
	});
}

export function notifyEditor(ctx: MutationCtx, session: Doc<"bookings">, text: string) {
	return safeTry(async function* () {
		const editor = yield* loadEditorForAdminNotesNotification(ctx, session);

		return ok(yield* scheduleAdminNotesEmail(ctx, session, text, editor));
	});
}

export function notifyAdmin(ctx: MutationCtx, session: Doc<"bookings">, text: string) {
	return scheduleEditorNotesEmail(ctx, session, text);
}

export function backfillSessionNotes(ctx: MutationCtx, session: Doc<"bookings">) {
	return importLegacySessionNotes(ctx, session);
}
