import type { FunctionReturnType } from "convex/server";
import type { api } from "#convex/_generated/api";

export type SessionMessage = NonNullable<
	FunctionReturnType<typeof api.sessions.messages.list>[1]
>[number];

export const messageRoleLabels = { admin: "Admin", editor: "Editor", client: "Client notes" };

export const messageRoleClassNames = {
	admin: "text-destructive",
	editor: "text-primary",
	client: "text-admin-review"
} satisfies Record<SessionMessage["role"], string>;

export function sessionMessageText(message: SessionMessage) {
	return message.role === "client" && !message.text.trim() ? "Client notes cleared" : message.text;
}
