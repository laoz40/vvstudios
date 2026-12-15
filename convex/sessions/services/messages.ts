import { ok, ResultAsync, safeTry } from "neverthrow";
import type { Id, Doc } from "#convex/_generated/dataModel";
import type { MutationCtx, QueryCtx } from "#convex/_generated/server";
import { isAdminIdentity } from "#convex/shared/lib/auth";
import { requirePermission } from "#convex/shared/services/auth";
import { requireDeliverablesOwnership } from "#convex/editor/lib/editorSessions";
import { getSessionFromDb } from "#convex/sessions/services/lookup";
import { appendStaffMessage, conversationHistory } from "#convex/sessions/lib/messages";
import { importLegacySessionNotes } from "#convex/sessions/lib/notesMigration";
import {
	loadEditorForAdminNotesNotification,
	scheduleAdminNotesEmail,
	scheduleEditorNotesEmail
} from "#convex/sessions/lib/notesNotification";

export function readConversation(ctx: QueryCtx, bookingId: Id<"bookings">) {
	return safeTry(async function* () {
		const identity = yield* requirePermission(ctx, "view:sessions");
		const session = yield* getSessionFromDb(ctx, bookingId);
		yield* requireDeliverablesOwnership({ identity, session });

		return ok(yield* ResultAsync.fromSafePromise(conversationHistory(ctx, session._id)));
	});
}

export function postMessage(ctx: MutationCtx, bookingId: Id<"bookings">, text: string) {
	return safeTry(async function* () {
		const identity = yield* requirePermission(ctx, "update:deliverables");
		const session = yield* getSessionFromDb(ctx, bookingId);
		yield* requireDeliverablesOwnership({ identity, session });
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
