import { useRef, useState, type ReactNode, type RefObject } from "react";
import { useMutation, useQuery } from "convex/react";
import { ArrowUp, LoaderCircle, MessageCircle, MessageSquareDot, XIcon } from "lucide-react";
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
import { Tooltip, TooltipContent, TooltipTrigger } from "#/components/ui/tooltip";
import { formatTimestampDateShort } from "#/domain/time/studio-time";
import { cn } from "#/lib/utils";
import { tryCatch, type Result } from "#/lib/result";
import { useMountEffect } from "#/lib/use-mount-effect";
import { formatBookingDateMedium, formatBookingTimestampTime } from "#studio/lib/bookingdatetime";
import {
	messageRoleClassNames,
	messageRoleLabels,
	sessionMessageText,
	type SessionMessage
} from "#studio/features/sessions/lib/session-messages";

type Viewer = "admin" | "editor";

interface MessageSession {
	_id: Id<"bookings">;
	name: string;
	date: string;
	conversation: { count: number; hasUnread: boolean; latest: SessionMessage | null };
}

export function SessionMessagesCell({
	session,
	viewer,
	previewLines = 1
}: {
	session: MessageSession;
	viewer: Viewer;
	previewLines?: 1 | 2;
}) {
	const markRead = useMutation(api.sessions.messages.markRead);
	const unreadRef = useRef(new Set<number>());

	async function markMessagesRead(sequences: number[]) {
		const [error] = await tryCatch(markRead({ bookingId: session._id, sequences }));

		if (error) toast.error("Unable to mark messages as read.");
	}

	function handleClose() {
		const sequences = [...unreadRef.current];

		unreadRef.current.clear();

		if (sequences.length > 0) void markMessagesRead(sequences);
	}

	return (
		<SessionMessagesDialog
			name={session.name}
			date={session.date}
			viewer={viewer}
			previewLines={previewLines}
			conversation={session.conversation}
			onClose={handleClose}>
			<SessionConversation
				unreadRef={unreadRef}
				bookingId={session._id}
			/>
		</SessionMessagesDialog>
	);
}

function SessionConversation({
	bookingId,
	unreadRef
}: {
	unreadRef: RefObject<Set<number>>;
	bookingId: Id<"bookings">;
}) {
	const result = useQuery(api.sessions.messages.list, { bookingId });
	const markUnread = useMutation(api.sessions.messages.markUnread);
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
			unreadRef={unreadRef}
			onUnread={(sequence) => markUnread({ bookingId, sequence })}
			onSend={(text) => send({ bookingId, text })}
		/>
	);
}

interface SessionMessagesDialogProps {
	name: MessageSession["name"];
	date: MessageSession["date"];
	conversation: MessageSession["conversation"];
	viewer: Viewer;
	previewLines?: 1 | 2;
	onClose: () => void;
	children: ReactNode;
}

export function SessionMessagesDialog({
	name,
	date,
	viewer,
	previewLines = 1,
	conversation,
	onClose,
	children
}: SessionMessagesDialogProps) {
	const { count, latest, hasUnread } = conversation;
	const sessionLabel = `${name} · ${formatBookingDateMedium(date)}`;
	const title = viewer === "admin" ? "Messages to editor" : "Messages to admin";

	return (
		<Dialog
			onOpenChange={(open) => {
				if (!open) onClose();
			}}>
			<DialogTrigger asChild>
				<Button
					type="button"
					variant="ghost"
					className="group/messages h-auto w-full px-1 py-1.5 text-left font-normal"
					aria-label={`Open messages for ${sessionLabel}, ${count} total${hasUnread ? ", unread messages" : ""}`}>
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
								<span
									className={cn(
										previewLines === 2
											? "line-clamp-2 wrap-anywhere whitespace-normal"
											: "block truncate",
										hasUnread && "text-foreground"
									)}>
									{sessionMessageText(latest)}
								</span>
							</>
						) : (
							"No messages"
						)}
					</span>
					<span className="relative inline-flex shrink-0 items-center gap-1.5 rounded-md bg-foreground/8 px-2 py-1 text-xs font-medium text-foreground transition-colors group-hover/messages:bg-foreground/14">
						<MessageCircle aria-hidden />
						{count}
						{hasUnread && (
							<span
								aria-hidden
								className="absolute -top-0.75 -right-0.75 size-2.25 rounded-full bg-primary"
							/>
						)}
					</span>
				</Button>
			</DialogTrigger>
			<DialogContent
				onOpenAutoFocus={(event) => {
					event.preventDefault();

					if (event.currentTarget instanceof HTMLElement) {
						event.currentTarget.focus({ preventScroll: true });
					}
				}}
				className="flex h-5/6 flex-col gap-4 overflow-hidden sm:max-w-4xl">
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

export function MessageHistory({
	messages,
	unreadRef,
	onUnread,
	onSend
}: {
	messages: readonly SessionMessage[];
	unreadRef: RefObject<Set<number>>;
	onUnread: (sequence: number) => Promise<Result<unknown, { reason: string }>>;
	onSend: (text: string) => Promise<Result<unknown, { reason: string }>>;
}) {
	const [draft, setDraft] = useState("");
	const [sending, setSending] = useState(false);
	const reduceMotion = useReducedMotion();

	const historyRef = useRef<HTMLDivElement>(null);
	const scrollToBottomRef = useRef(false);
	const [kept, setKept] = useState<number[]>([]);

	useMountEffect(() => {
		const history = historyRef.current;

		if (!history) return;

		const firstUnread = history.querySelector("[data-unread]");

		history.scrollTop = firstUnread
			? firstUnread.getBoundingClientRect().top -
				history.getBoundingClientRect().top +
				history.scrollTop
			: history.scrollHeight;
	});

	function handleMessageRef(sequence: number, shouldMarkRead: boolean, isLast: boolean) {
		return () => {
			if (isLast && scrollToBottomRef.current && historyRef.current) {
				historyRef.current.scrollTop = historyRef.current.scrollHeight;
				scrollToBottomRef.current = false;
			}

			if (!shouldMarkRead) return undefined;

			unreadRef.current.add(sequence);

			return () => {
				unreadRef.current.delete(sequence);
			};
		};
	}

	async function keepUnread(sequence: number) {
		setKept((current) => [...current, sequence]);

		const [error] = await tryCatch(onUnread(sequence));

		if (error) {
			setKept((current) => current.filter((item) => item !== sequence));
			toast.error("Unable to mark message as unread.");
		}
	}

	async function sendMessage() {
		const text = draft.trim();

		if (!text || sending) return;

		setSending(true);
		scrollToBottomRef.current = true;

		const [error] = await tryCatch(onSend(text));

		setSending(false);

		if (error !== null) {
			scrollToBottomRef.current = false;
			toast.error("Unable to send message. Please try again.");

			return;
		}

		setDraft("");
	}

	return (
		<>
			<div
				ref={historyRef}
				role="log"
				aria-label="Session messages"
				className="-mx-4 min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 sm:-mx-6 sm:px-6">
				{messages.length === 0 && (
					<p className="py-3 text-base text-muted-foreground">No messages yet.</p>
				)}
				{messages.map((message, index) => {
					const saved = kept.includes(message.sequence);
					const unread = message.isUnread || saved;
					const shouldMarkRead = message.isUnread && !saved;
					const isLast = index === messages.length - 1;

					return (
						<div
							key={message.sequence}
							ref={
								shouldMarkRead || isLast
									? handleMessageRef(message.sequence, shouldMarkRead, isLast)
									: undefined
							}
							data-unread={shouldMarkRead ? message.sequence : undefined}
							className="border-t py-4 wrap-anywhere">
							<div className="mb-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-base text-muted-foreground">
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
								<div className="ml-auto flex items-center gap-2">
									{unread && (
										<span className="rounded bg-primary px-1.5 py-0.5 text-xs font-bold text-primary-foreground">
											New
										</span>
									)}
									{!message.isOwn && !unread && (
										<Tooltip>
											<TooltipTrigger asChild>
												<Button
													type="button"
													variant="ghost"
													size="icon-xs"
													className="text-muted-foreground hover:text-foreground"
													aria-label="Mark as unread"
													onClick={() => void keepUnread(message.sequence)}>
													<MessageSquareDot
														aria-hidden
														className="size-3.5"
													/>
												</Button>
											</TooltipTrigger>
											<TooltipContent>Mark as unread</TooltipContent>
										</Tooltip>
									)}
									{message.sentAt !== undefined && (
										<time
											className="text-muted-foreground"
											dateTime={Temporal.Instant.fromEpochMilliseconds(message.sentAt).toString()}>
											{formatTimestampDateShort(message.sentAt)} ·{" "}
											{formatBookingTimestampTime(message.sentAt)}
										</time>
									)}
								</div>
							</div>
							<p className="text-base leading-relaxed font-normal whitespace-pre-wrap text-foreground">
								{sessionMessageText(message)}
							</p>
						</div>
					);
				})}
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
