import { ok, safeTry } from "neverthrow";

import type { Doc } from "#convex/_generated/dataModel";
import type { MutationCtx } from "#convex/_generated/server";

import {
	incrementEditorTotalEdits,
	loadEditorForCompletedTransition,
	patchSessionEditStatus
} from "#convex/editor/lib/editorSessions";

export function saveSessionEditStatus(
	ctx: MutationCtx,
	session: Doc<"bookings">,
	editStatus: NonNullable<Doc<"bookings">["editStatus"]>,
	deliverablesClientNotes?: string
) {
	return safeTry(async function* () {
		const editor = yield* loadEditorForCompletedTransition(ctx, session, editStatus);
		yield* patchSessionEditStatus(ctx, session._id, editStatus, deliverablesClientNotes);
		const updatedEditor = yield* incrementEditorTotalEdits(ctx, editor);

		return ok(updatedEditor);
	});
}
