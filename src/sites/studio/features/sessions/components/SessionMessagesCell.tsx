import { useState, type ReactNode } from "react";
import { useMutation, useQuery } from "convex/react";
import { LoaderCircle, MessageCircle, XIcon } from "lucide-react";
import { toast } from "sonner";
import { api } from "#convex/_generated/api";
import type { Id } from "#convex/_generated/dataModel";
import { Button } from "#/components/ui/button";
import {
	Dialog,
	DialogClose,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
	DialogTrigger
} from "#/components/ui/dialog";
import { Textarea } from "#/components/ui/textarea";
import { tryCatch, type Result } from "#/lib/result";
import {
	formatBookingDateMedium,
	formatBookingTimestampTime,
	formatShortMonthFullDate
} from "#studio/lib/bookingdatetime";
import {
	messageRoleClassNames,
	messageRoleLabels,
	sessionMessageText,
	type SessionMessage
} from "#studio/features/sessions/lib/session-messages";

type Viewer = "admin" | "editor";

type MessageSession = {
	_id: Id<"bookings">;
	name: string;
	date: string;
	conversation: { count: number; latest: SessionMessage | null };
};

export function SessionMessagesCell({
	session,
	viewer
}: {
	session: MessageSession;
	viewer: Viewer;
}) {
	return (
		<SessionMessagesDialog
			name={session.name}
			date={session.date}
			conversation={session.conversation}>
			<SessionConversation
				bookingId={session._id}
				viewer={viewer}
			/>
		</SessionMessagesDialog>
	);
}

function SessionConversation({ bookingId, viewer }: { bookingId: Id<"bookings">; viewer: Viewer }) {
	const result = useQuery(api.sessions.messages.list, { bookingId });
	const send = useMutation(api.sessions.messages.send);

	if (!result) {
		return (
			<p
				role="status"
				className="flex items-center gap-2">
				<LoaderCircle
					aria-hidden
					className="size-4 animate-spin"
				/>
				Loading messages
			</p>
		);
	}

	const [error, messages] = result;

	if (error !== null) {
		return (
			<p
				role="alert"
				className="text-destructive">
				Unable to load messages.
			</p>
		);
	}

	return (
		<MessageHistory
			messages={messages}
			viewer={viewer}
			onSend={(text) => send({ bookingId, text })}
		/>
	);
}

export function SessionMessagesDialog({
	name,
	date,
	conversation,
	children
}: Pick<MessageSession, "name" | "date" | "conversation"> & { children: ReactNode }) {
	const { count, latest } = conversation;
	const sessionLabel = `${name} · ${formatBookingDateMedium(date)}`;

	return (
		<Dialog>
			<DialogTrigger asChild>
				<Button
					type="button"
					variant="ghost"
					className="h-auto w-full px-1 py-1.5 text-left font-normal"
					aria-label={`Open messages for ${sessionLabel}, ${count} total`}>
					<span className="min-w-0 flex-1 text-muted-foreground">
						{latest ? (
							<>
								<span className="flex items-baseline gap-2">
									<strong className="truncate text-sm font-semibold text-foreground">
										{latest.sender}
									</strong>
									{latest.sentAt !== undefined && (
										<time
											className="text-xs"
											dateTime={Temporal.Instant.fromEpochMilliseconds(latest.sentAt).toString()}>
											{formatBookingTimestampTime(latest.sentAt)}
										</time>
									)}
								</span>
								<span className="block truncate">{sessionMessageText(latest)}</span>
							</>
						) : (
							"No messages"
						)}
					</span>
					<span className="inline-flex shrink-0 items-center gap-1.5 rounded-md border px-2 py-1 text-xs font-medium text-foreground">
						<MessageCircle aria-hidden />
						{count}
					</span>
				</Button>
			</DialogTrigger>
			<DialogContent className="flex h-5/6 flex-col gap-3 overflow-hidden sm:max-w-4xl">
				<DialogHeader className="shrink-0 gap-1 pr-8">
					<DialogTitle>Messages</DialogTitle>
					<DialogDescription className="wrap-anywhere">{sessionLabel}</DialogDescription>
				</DialogHeader>
				<DialogClose asChild>
					<Button
						type="button"
						variant="ghost"
						size="icon-sm"
						className="absolute top-3 right-3"
						aria-label="Close messages">
						<XIcon aria-hidden />
					</Button>
				</DialogClose>
				{children}
			</DialogContent>
		</Dialog>
	);
}

function scrollToLatestMessage(element: HTMLDivElement | null) {
	const history = element?.parentElement;

	if (history) history.scrollTop = history.scrollHeight;
}

export function MessageHistory({
	messages,
	viewer,
	onSend
}: {
	messages: readonly SessionMessage[];
	viewer: Viewer;
	onSend: (text: string) => Promise<Result<unknown, { reason: string }>>;
}) {
	const [draft, setDraft] = useState("");
	const [sending, setSending] = useState(false);

	async function sendMessage() {
		const text = draft.trim();

		if (!text || sending) return;

		setSending(true);

		const [error] = await tryCatch(onSend(text));

		setSending(false);

		if (error !== null) {
			toast.error("Unable to send message. Please try again.");

			return;
		}

		setDraft("");
	}

	return (
		<>
			<div
				role="log"
				aria-label="Session messages"
				className="min-h-0 flex-1 overflow-y-auto overscroll-contain pr-2">
				{messages.length === 0 && <p className="py-3 text-muted-foreground">No messages yet.</p>}
				{messages.map((message) => (
					<div
						key={message.sequence}
						ref={message === messages.at(-1) ? scrollToLatestMessage : undefined}
						className="border-t py-3 wrap-anywhere">
						<div className="mb-1 flex flex-wrap items-baseline gap-x-1.5 text-xs text-muted-foreground">
							<strong className={messageRoleClassNames[message.role]}>
								{messageRoleLabels[message.role]}
							</strong>
							{message.sender !== messageRoleLabels[message.role] && <span>{message.sender}</span>}
							{message.sentAt !== undefined && (
								<time
									className="ml-auto"
									dateTime={Temporal.Instant.fromEpochMilliseconds(message.sentAt).toString()}>
									{formatShortMonthFullDate(message.sentAt)} ·{" "}
									{formatBookingTimestampTime(message.sentAt)}
								</time>
							)}
						</div>
						<p className="whitespace-pre-wrap">{sessionMessageText(message)}</p>
					</div>
				))}
			</div>
			<Textarea
				rows={4}
				className="max-h-64 min-h-24 shrink-0"
				aria-label="Write a message"
				placeholder="Write a message"
				value={draft}
				disabled={sending}
				onChange={(event) => setDraft(event.target.value)}
			/>
			<div className="flex shrink-0 items-center justify-between gap-3">
				<p className="text-xs text-muted-foreground">
					{viewer === "admin"
						? "If assigned, the editor gets an email."
						: "The studio admin gets an email."}
				</p>
				<Button
					type="button"
					disabled={!draft.trim() || sending}
					onClick={() => void sendMessage()}>
					{sending && (
						<LoaderCircle
							aria-hidden
							className="animate-spin"
						/>
					)}
					{sending ? "Sending" : "Send message"}
				</Button>
			</div>
		</>
	);
}
