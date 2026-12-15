import { env } from "#convex/env";
import { ok, safeTry } from "neverthrow";
import {
	renderClientAssetsEmailHtml,
	renderEditorAssignmentEmailHtml,
	renderSessionDeliverablesEmailHtml
} from "#convex/shared/lib/email/emailRenders";

import { formatTimestampDateLong } from "#/domain/time/studio-time";
import {
	sendClientAssetsEmailWithHtml,
	sendEditorAssignmentEmailWithHtml,
	sendSessionDeliverablesEmailWithHtml,
	type ClientAssetsEmailArgs,
	type EditorAssignmentEmailArgs,
	type SessionDeliverablesEmailArgs
} from "#convex/email/lib/templateEmailsSteps";

export function sendClientAssetsEmail(args: ClientAssetsEmailArgs) {
	return safeTry(async function* () {
		const html = yield* renderClientAssetsEmailHtml(args);

		const result = yield* sendClientAssetsEmailWithHtml(args, html);

		return ok(result);
	});
}

export function sendEditorAssignmentEmail(args: EditorAssignmentEmailArgs) {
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

export function sendSessionDeliverablesEmail(args: SessionDeliverablesEmailArgs) {
	return safeTry(async function* () {
		const html = yield* renderSessionDeliverablesEmailHtml(args);

		const result = yield* sendSessionDeliverablesEmailWithHtml(args, html);

		return ok(result);
	});
}
