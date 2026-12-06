import { env } from "#convex/env";
import { ok, safeTry } from "neverthrow";
import {
	renderClientAssetsEmailHtml,
	renderEditorAssignmentEmailHtml,
	renderSessionDeliverablesEmailHtml,
	type SendClientAssetsEmailArgs,
	type SendEditorAssignmentEmailArgs,
	type SendSessionDeliverablesEmailArgs
} from "#convex/shared/lib/email/emailRenders";

import { formatTimestampDateLong } from "#/domain/time/studio-time";
import {
	sendClientAssetsEmailWithHtml,
	sendEditorAssignmentEmailWithHtml,
	sendSessionDeliverablesEmailWithHtml
} from "#convex/email/lib/templateEmailsSteps";

export function sendClientAssetsEmail(args: SendClientAssetsEmailArgs & { email: string }) {
	return safeTry(async function* () {
		const html = yield* renderClientAssetsEmailHtml(args);

		const result = yield* sendClientAssetsEmailWithHtml(args, html);

		return ok(result);
	});
}

export function sendEditorAssignmentEmail(
	args: SendEditorAssignmentEmailArgs & { editorEmail: string; claimedAt: number }
) {
	const sessionDate = formatTimestampDateLong(
		args.sessionStartAt,
		env.GOOGLE_CALENDAR_TIMEZONE,
		"long"
	);

	return safeTry(async function* () {
		const html = yield* renderEditorAssignmentEmailHtml(args);

		const result = yield* sendEditorAssignmentEmailWithHtml(args, sessionDate, html);

		return ok(result);
	});
}

export function sendSessionDeliverablesEmail(
	args: SendSessionDeliverablesEmailArgs & { email: string }
) {
	return safeTry(async function* () {
		const html = yield* renderSessionDeliverablesEmailHtml(args);

		const result = yield* sendSessionDeliverablesEmailWithHtml(args, html);

		return ok(result);
	});
}
