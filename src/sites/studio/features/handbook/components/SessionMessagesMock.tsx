import { useRef, useState } from "react";
import { TableCell, TableRow } from "#/components/ui/table";
import { tupleOk } from "#/lib/result";
import { FixedDataTable } from "#studio/components/FixedDataTable";
import { adminSessionTableRowClassName } from "#studio/features/admin/lib/admin-table-styles";
import { HandbookPreviewPointer } from "#studio/features/handbook/components/HandbookPreviewPointer";
import {
	MessageHistory,
	SessionMessagesDialog
} from "#studio/features/sessions/components/SessionMessagesCell";
import type { SessionMessage } from "#studio/features/sessions/lib/session-messages";

export const messagesGuide = {
	id: "messages",
	label: "Messages",
	title: "Session messages",
	tryIt:
		"Open Messages, mark a message as unread, then close and reopen it. This preview sends no email.",
	renderGuide: () => (
		<div className="flex flex-col gap-3">
			<p>
				The Messages column shows the latest message and the total count. Click the count to read
				the conversation in order, including client notes and assignment briefs.
			</p>
			<p>
				A yellow dot means you have unread messages. The conversation opens at the first message
				marked <strong>New</strong>. Closing it marks unread messages as read for you.
			</p>
			<p>
				Click the <strong>Mark as unread</strong> icon next to the timestamp on a message you
				received and already read. It shows <strong>New</strong> right away and stays unread when
				you close the conversation.
			</p>
			<p>
				Only admins and the assigned editor can see the conversation. When you send a message, the
				studio emails the assigned editor for admin messages and the admin for editor replies.
			</p>
			<p>Sent messages stay in the conversation. Send a follow-up to correct a mistake.</p>
			<p>
				Use <strong>Notes to the client</strong> in the delivery dialog for instructions the client
				should see.
			</p>
		</div>
	)
};

function sampleMessages(viewer: "admin" | "editor"): SessionMessage[] {
	return [
		{
			sequence: 1,
			isOwn: false,
			isUnread: false,
			role: "client",
			sender: "Client notes",
			text: "Please keep the product close-ups.",
			sentAt: 1778540400000
		},
		{
			sequence: 2,
			isOwn: viewer === "admin",
			isUnread: viewer === "editor",
			role: "admin",
			sender: "Lee",
			text: "Please prioritise the vertical clips for Wednesday.",
			sentAt: 1778541300000
		},
		{
			sequence: 3,
			isOwn: viewer === "editor",
			isUnread: viewer === "admin",
			role: "editor",
			sender: "Sam",
			text: "Do you want captions on all three clips or just the first one?",
			sentAt: 1778544720000
		}
	];
}

export function SessionMessagesMock({ viewer }: { viewer: "admin" | "editor" }) {
	return (
		<section className="overflow-x-auto border-y">
			<FixedDataTable
				minWidthClassName="min-w-96"
				columns={[
					{ key: "customer", colClassName: "w-32", header: "Customer" },
					{ key: "messages", colClassName: "w-64", header: "Messages" }
				]}>
				<TableRow
					className={
						viewer === "admin"
							? `${adminSessionTableRowClassName} bg-background hover:bg-background`
							: "bg-background hover:bg-background"
					}>
					<TableCell className="py-4">Alex Rivera</TableCell>
					<TableCell className="relative py-4">
						<MockConversation
							name="Alex Rivera"
							date="2026-05-12"
							viewer={viewer}
							previewLines={viewer === "admin" ? 2 : 1}
							messages={sampleMessages(viewer)}
						/>
						<span className="pointer-events-none absolute right-4 bottom-6">
							<HandbookPreviewPointer />
						</span>
					</TableCell>
				</TableRow>
			</FixedDataTable>
		</section>
	);
}

export function MockConversation({
	name,
	date,
	viewer,
	previewLines = 1,
	messages,
	onReply
}: {
	name: string;
	date: string;
	viewer: "admin" | "editor";
	previewLines?: 1 | 2;
	messages: SessionMessage[];
	onReply?: (message: SessionMessage) => void;
}) {
	const [replies, setReplies] = useState<SessionMessage[]>([]);
	const unreadRef = useRef(new Set<number>());

	const [unread, setUnread] = useState(() =>
		messages.filter((message) => message.isUnread).map((message) => message.sequence)
	);

	const conversation = [...messages, ...replies].map((message) => ({
		...message,
		isUnread: unread.includes(message.sequence)
	}));

	function handleClose() {
		const sequences = [...unreadRef.current];

		unreadRef.current.clear();

		if (sequences.length > 0) {
			setUnread((current) => current.filter((sequence) => !sequences.includes(sequence)));
		}
	}

	return (
		<SessionMessagesDialog
			name={name}
			date={date}
			viewer={viewer}
			previewLines={previewLines}
			onClose={handleClose}
			conversation={{
				hasUnread: unread.length > 0,
				count: conversation.length,
				latest: conversation.at(-1) ?? null
			}}>
			<MessageHistory
				unreadRef={unreadRef}
				onUnread={(sequence) => {
					setUnread((current) => [...current, sequence]);

					return Promise.resolve(tupleOk(null));
				}}
				messages={conversation}
				onSend={(text) => {
					const message = {
						role: viewer,
						isOwn: true,
						isUnread: false,
						sender: viewer === "admin" ? "Lee" : "Sam",
						text,
						sentAt: Temporal.Now.instant().epochMilliseconds,
						sequence: conversation.length + 1
					};

					if (onReply) onReply(message);
					else setReplies((current) => [...current, message]);

					return Promise.resolve(tupleOk(null));
				}}
			/>
		</SessionMessagesDialog>
	);
}
