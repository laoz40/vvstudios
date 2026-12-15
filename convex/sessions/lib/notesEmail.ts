import { getHostEmails } from "#convex/shared/lib/email/emailSend";

interface SessionNotesEmailBase {
	clientName: string;
	sessionDate: string;
	notes: string;
	idempotencyKey: string;
}

interface AdminSessionNotesEmailArgs extends SessionNotesEmailBase {
	kind: "admin";
	editorEmail: string;
}

interface EditorSessionNotesEmailArgs extends SessionNotesEmailBase {
	kind: "editor";
}

type SessionNotesEmailArgs = AdminSessionNotesEmailArgs | EditorSessionNotesEmailArgs;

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
