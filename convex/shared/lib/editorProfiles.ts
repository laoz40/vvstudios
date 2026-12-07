import type { UserIdentity } from "convex/server";
import type { Doc } from "#convex/_generated/dataModel";
import type { MutationCtx, QueryCtx } from "#convex/_generated/server";
import { okOrThrow } from "#convex/shared/lib/result";

export function lookupEditorProfileByToken(
	ctx: QueryCtx | MutationCtx,
	tokenIdentifier: UserIdentity["tokenIdentifier"]
) {
	return okOrThrow(
		ctx.db
			.query("editorProfiles")
			.withIndex("by_tokenIdentifier", (query) => query.eq("tokenIdentifier", tokenIdentifier))
			.unique()
	);
}

export function getEditorDisplayName(
	editor: Pick<Doc<"editorProfiles">, "displayName" | "email">
): string {
	return editor.displayName || editor.email;
}
