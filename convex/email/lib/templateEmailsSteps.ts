import { sendEmail } from "#convex/shared/lib/email/emailSend";
import type { Id } from "#convex/_generated/dataModel";
import {
	type SendClientAssetsEmailArgs,
	type SendEditorAssignmentEmailArgs,
	type SendSessionDeliverablesEmailArgs
} from "#convex/shared/lib/email/emailRenders";
import { formatSessionDateShort } from "#/domain/time/studio-time";

export interface ClientAssetsEmailArgs extends SendClientAssetsEmailArgs {
	bookingId: Id<"bookings">;
	email: string;
}

export interface EditorAssignmentEmailArgs extends SendEditorAssignmentEmailArgs {
	bookingId: Id<"bookings">;
	editorEmail: string;
	claimedAt: number;
}

export interface SessionDeliverablesEmailArgs extends SendSessionDeliverablesEmailArgs {
	bookingId: Id<"bookings">;
	email: string;
}

export function sendClientAssetsEmailWithHtml(args: ClientAssetsEmailArgs, html: string) {
	return sendEmail({
		to: [args.email],
		subject: "Anything you'd like us to use in your video edit?",
		html,
		logContext: { operation: "email.sendClientAssets", bookingId: args.bookingId },
		idempotencyKey: `client-assets:${args.bookingId}:${args.assetsUrl}`
	});
}

export function sendEditorAssignmentEmailWithHtml(
	args: EditorAssignmentEmailArgs,
	sessionDate: string,

	html: string
) {
	return sendEmail({
		to: [args.editorEmail],
		subject: `New editing job assigned: ${args.sessionName}, ${sessionDate}`,
		html,
		logContext: { operation: "email.sendEditorAssignment", bookingId: args.bookingId },
		idempotencyKey: `editor-assignment:${args.editorEmail}:${args.sessionStartAt}:${args.claimedAt}`
	});
}

function buildDeliverablesEmailSubject(args: {
	date: string;
	editLabel?: string;
	isRevision?: boolean;
}) {
	const shortDate = formatSessionDateShort(args.date);

	if (args.editLabel === undefined) {
		return `Your VV Studios Deliverables Folder - ${shortDate}`;
	}

	return args.isRevision
		? `Your revised ${args.editLabel} is ready - ${shortDate}`
		: `Your ${args.editLabel} is ready - ${shortDate}`;
}

export function sendSessionDeliverablesEmailWithHtml(
	args: SessionDeliverablesEmailArgs,
	html: string
) {
	return sendEmail({
		to: [args.email],
		subject: buildDeliverablesEmailSubject(args),
		html,
		idempotencyKey: args.idempotencyKey,
		logContext: { operation: "email.sendSessionDeliverables", bookingId: args.bookingId }
	});
}
