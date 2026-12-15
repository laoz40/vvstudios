import { useRef, useState, type ReactNode, type RefObject } from "react";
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
import { useMountEffect } from "#/lib/use-mount-effect";
import {
	formatBookingDateMedium,
	formatBookingTimestampTime,
	formatShortMonthFullDate
} from "#studio/lib/bookingdatetime";
import {
	isCoverageComplete,
	messageRoleClassNames,
	messageRoleLabels,
	recordVisibleCoverage,
	sessionMessageText,
	type CoverageRange,
	type SessionMessage
} from "#studio/features/sessions/lib/session-messages";

type Viewer = "admin" | "editor";

type MessageSession = {
	_id: Id<"bookings">;
	name: string;
	date: string;
	conversation: { count: number; hasUnread: boolean; latest: SessionMessage | null };
};

export function SessionMessagesCell({
	session,
	viewer
}: {
	session: MessageSession;
	viewer: Viewer;
}) {
	const markRead = useMutation(api.sessions.messages.markRead);
	const viewedRef = useRef<number[]>([]);

	async function markMessagesRead(sequences: number[]) {
		const [error] = await tryCatch(markRead({ bookingId: session._id, sequences }));

		if (error) toast.error("Unable to mark messages as read.");
	}

	function handleClose() {
		const sequences = viewedRef.current;

		viewedRef.current = [];

		if (sequences.length > 0) void markMessagesRead(sequences);
	}

	return (
		<SessionMessagesDialog
			name={session.name}
			date={session.date}
			viewer={viewer}
			conversation={session.conversation}
			onClose={handleClose}>
			<SessionConversation
				viewedRef={viewedRef}
				bookingId={session._id}
			/>
		</SessionMessagesDialog>
	);
}

function SessionConversation({
	bookingId,
	viewedRef
}: {
	viewedRef: RefObject<number[]>;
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
			viewedRef={viewedRef}
			onUnread={(sequence) => markUnread({ bookingId, sequence })}
			onSend={(text) => send({ bookingId, text })}
		/>
	);
}

export function SessionMessagesDialog({
	name,
	date,
	viewer,
	conversation,
	onClose,
	children
}: Pick<MessageSession, "name" | "date" | "conversation"> & {
	viewer: Viewer;
	onClose: () => void;
	children: ReactNode;
}) {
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
					className="h-auto w-full px-1 py-1.5 text-left font-normal"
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
								<span className={hasUnread ? "block truncate text-foreground" : "block truncate"}>
									{sessionMessageText(latest)}
								</span>
							</>
						) : (
							"No messages"
						)}
					</span>
					<span className="relative inline-flex shrink-0 items-center gap-1.5 rounded-md border px-2 py-1 text-xs font-medium text-foreground">
						<MessageCircle aria-hidden />
						{count}
						{hasUnread && (
							<span
								aria-hidden
								className="absolute -top-0.75 -right-0.75 size-2.25 rounded-full border border-primary/50 bg-primary ring-2 ring-background"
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
	viewedRef,
	onUnread,
	onSend
}: {
	messages: readonly SessionMessage[];
	viewedRef: RefObject<number[]>;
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

		if (!history) return undefined;

		const coverage = new Map<number, CoverageRange[]>();
		const dialog = history.closest<HTMLElement>("[data-slot='dialog-content']");

		const first = history.querySelector("[data-unread]");

		history.scrollTop = first
			? first.getBoundingClientRect().top - history.getBoundingClientRect().top + history.scrollTop
			: history.scrollHeight;

		function track() {
			if (!history || document.hidden) return;

			const box = history.getBoundingClientRect();
			const dialogBox = dialog?.getBoundingClientRect();
			const viewportTop = Math.max(box.top, dialogBox?.top ?? 0, 0);

			const viewportBottom = Math.min(
				box.bottom,
				dialogBox?.bottom ?? window.innerHeight,
				window.innerHeight
			);

			const viewed: number[] = [];

			for (const row of history.querySelectorAll<HTMLElement>("[data-unread]")) {
				const sequence = Number(row.dataset.unread);
				const body = row.querySelector<HTMLElement>("[data-message-body]") ?? row;
				const bodyBox = body.getBoundingClientRect();

				const updated = recordVisibleCoverage(coverage.get(sequence) ?? [], {
					bodyTop: bodyBox.top,
					bodyBottom: bodyBox.bottom,
					viewportTop,
					viewportBottom
				});

				coverage.set(sequence, updated);

				if (isCoverageComplete(updated)) viewed.push(sequence);
			}

			viewedRef.current = viewed;
		}

		function handleMutation(records: MutationRecord[]) {
			if (!history) return;

			if (
				scrollToBottomRef.current &&
				records.some((record) => record.type === "childList" && record.addedNodes.length > 0)
			) {
				history.scrollTop = history.scrollHeight;
				scrollToBottomRef.current = false;
			}

			track();
		}

		track();

		const resizeObserver = new ResizeObserver(track);
		const mutationObserver = new MutationObserver(handleMutation);

		resizeObserver.observe(history);

		if (dialog) resizeObserver.observe(dialog);

		mutationObserver.observe(history, {
			childList: true,
			subtree: true,
			attributes: true,
			attributeFilter: ["data-unread"]
		});
		history.addEventListener("scroll", track);
		dialog?.addEventListener("scroll", track);
		window.addEventListener("resize", track);
		document.addEventListener("visibilitychange", track);

		return () => {
			resizeObserver.disconnect();
			mutationObserver.disconnect();
			history.removeEventListener("scroll", track);
			dialog?.removeEventListener("scroll", track);
			window.removeEventListener("resize", track);
			document.removeEventListener("visibilitychange", track);
		};
	});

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
				{messages.map((message) => {
					const saved = kept.includes(message.sequence);
					const unread = message.isUnread || saved;

					return (
						<div
							key={message.sequence}
							data-unread={message.isUnread && !saved ? message.sequence : undefined}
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
								{unread && (
									<span className="rounded bg-primary/20 px-1.5 py-0.5 text-xs font-semibold text-foreground">
										New
									</span>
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
							<p
								data-message-body
								className="text-base leading-relaxed font-normal whitespace-pre-wrap text-foreground">
								{sessionMessageText(message)}
							</p>
							{!message.isOwn && !unread && (
								<div className="mt-1.5 flex justify-end">
									<button
										type="button"
										className="rounded px-1 py-0.5 text-xs text-muted-foreground hover:text-foreground hover:underline"
										onClick={() => void keepUnread(message.sequence)}>
										Mark as unread
									</button>
								</div>
							)}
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
