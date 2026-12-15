import { getHostEmails } from "#convex/shared/lib/email/emailSend";

type SessionNotesEmailArgs = {
	clientName: string;
	sessionDate: string;
	notes: string;
	idempotencyKey: string;
} & ({ kind: "admin"; editorEmail: string } | { kind: "editor" });

export function buildSessionNotesEmailRequest(args: SessionNotesEmailArgs, html: string) {
	const subjectPrefix =
		args.kind === "admin" ? "New message from VV Studios" : "New message from editor";

	const recipients = args.kind === "admin" ? [args.editorEmail] : getHostEmails();

	return recipients.length === 0
		? null
		: {
				to: recipients,
				subject: `${subjectPrefix}: ${args.clientName} (${args.sessionDate})`,
				html,
				logContext: {
					operation: `email.sendSessionNotes.${args.kind}`,
					notificationKey: args.idempotencyKey
				},
				idempotencyKey: args.idempotencyKey
			};
}
