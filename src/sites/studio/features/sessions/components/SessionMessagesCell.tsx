import { useState, type ReactNode } from "react";
import { useMutation, useQuery } from "convex/react";
import { ArrowUp, LoaderCircle, MessageCircle, XIcon } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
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
import { cn } from "#/lib/utils";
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
			viewer={viewer}
			conversation={session.conversation}>
			<SessionConversation bookingId={session._id} />
		</SessionMessagesDialog>
	);
}

function SessionConversation({ bookingId }: { bookingId: Id<"bookings"> }) {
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
			onSend={(text) => send({ bookingId, text })}
		/>
	);
}

export function SessionMessagesDialog({
	name,
	date,
	viewer,
	conversation,
	children
}: Pick<MessageSession, "name" | "date" | "conversation"> & {
	viewer: Viewer;
	children: ReactNode;
}) {
	const { count, latest } = conversation;
	const sessionLabel = `${name} · ${formatBookingDateMedium(date)}`;
	const title = viewer === "admin" ? "Messages to editor" : "Messages to admin";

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
			<DialogContent className="flex h-5/6 flex-col gap-4 overflow-hidden sm:max-w-4xl">
				<DialogHeader className="shrink-0 gap-1.5 pr-8">
					<DialogTitle>{title}</DialogTitle>
					<DialogDescription className="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-base wrap-anywhere">
						<span>
							Client: <span className="font-medium text-foreground">{name}</span>
						</span>
						<span>
							Session date:{" "}
							<span className="font-medium text-foreground">{formatBookingDateMedium(date)}</span>
						</span>
					</DialogDescription>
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
	onSend
}: {
	messages: readonly SessionMessage[];
	onSend: (text: string) => Promise<Result<unknown, { reason: string }>>;
}) {
	const [draft, setDraft] = useState("");
	const [sending, setSending] = useState(false);
	const reduceMotion = useReducedMotion();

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
				className="-mx-4 min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 sm:-mx-6 sm:px-6">
				{messages.length === 0 && (
					<p className="py-3 text-base text-muted-foreground">No messages yet.</p>
				)}
				{messages.map((message) => (
					<div
						key={message.sequence}
						ref={message === messages.at(-1) ? scrollToLatestMessage : undefined}
						className="border-t py-4 wrap-anywhere">
						<div className="mb-1.5 flex flex-wrap items-baseline gap-x-2 text-base text-muted-foreground">
							<span className={cn("font-semibold", messageRoleClassNames[message.role])}>
								{message.sender}
							</span>
							{message.role === "client" ? (
								<span>
									{message.sender !== messageRoleLabels.client
										? `${messageRoleLabels.client} · `
										: ""}
									Client can&apos;t see replies here
								</span>
							) : (
								message.sender !== messageRoleLabels[message.role] && (
									<span>{messageRoleLabels[message.role]}</span>
								)
							)}
							{message.sentAt !== undefined && (
								<time
									className="ml-auto text-muted-foreground"
									dateTime={Temporal.Instant.fromEpochMilliseconds(message.sentAt).toString()}>
									{formatShortMonthFullDate(message.sentAt)} ·{" "}
									{formatBookingTimestampTime(message.sentAt)}
								</time>
							)}
						</div>
						<p className="text-base leading-relaxed font-normal whitespace-pre-wrap text-foreground">
							{sessionMessageText(message)}
						</p>
					</div>
				))}
			</div>
			<div className="flex shrink-0 items-end gap-2 rounded-xl border border-input bg-input/30 px-3 py-2 transition-shadow focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/50">
				<Textarea
					variant="plain"
					rows={1}
					className="max-h-64 flex-1"
					aria-label="Write a message"
					placeholder="Write a message"
					value={draft}
					disabled={sending}
					onChange={(event) => setDraft(event.target.value)}
				/>
				<Button
					type="button"
					size="icon-sm"
					className="rounded-full"
					aria-label={sending ? "Sending message" : "Send message"}
					disabled={!draft.trim() || sending}
					onClick={() => void sendMessage()}>
					<AnimatePresence
						initial={false}
						mode="wait">
						<motion.span
							key={sending ? "sending" : "idle"}
							aria-hidden
							className="inline-flex shrink-0"
							initial={{ opacity: 0 }}
							animate={{ opacity: 1 }}
							exit={{ opacity: 0 }}
							transition={{ duration: reduceMotion ? 0 : 0.12 }}>
							{sending ? <LoaderCircle className="animate-spin" /> : <ArrowUp />}
						</motion.span>
					</AnimatePresence>
				</Button>
			</div>
		</>
	);
}
