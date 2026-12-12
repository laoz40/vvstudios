import { err, ok, type Result } from "neverthrow";
import { CONTACT_EMAIL } from "#/config/contact";
import { escapeHtml, sendEmail } from "#convex/shared/lib/email/emailSend";

export function parseFeedbackMessage(
	message: string
): Result<string, { reason: "INVALID_MESSAGE" }> {
	const trimmed = message.trim();

	return trimmed ? ok(trimmed) : err({ reason: "INVALID_MESSAGE" });
}

export function sendFeedbackEmailForMessage(message: string) {
	return sendEmail({
		to: [CONTACT_EMAIL],
		subject: "New VV Studios feedback",
		logContext: { operation: "email.sendFeedback" },
		html: [
			"<p>You received new feedback from the VV Studios website.</p>",
			"<p><strong>Message:</strong></p>",
			`<p>${escapeHtml(message).replaceAll("\n", "<br />")}</p>`
		].join("")
	});
}
