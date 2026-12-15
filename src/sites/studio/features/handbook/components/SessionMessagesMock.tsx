import { useState } from "react";
import { TableCell, TableRow } from "#/components/ui/table";
import { tupleOk } from "#/lib/result";
import { FixedDataTable } from "#studio/components/FixedDataTable";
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
	tryIt: "Click the message count and send a practice reply. This preview sends no email.",
	renderGuide: () => (
		<div className="flex flex-col gap-3">
			<p>
				The Messages column shows the latest message and the total count. Click the count to read
				the conversation in order, including client notes and assignment briefs.
			</p>
			<p>
				Only admins and the assigned editor can see the conversation. When you click{" "}
				<strong>Send message</strong>, the studio emails the assigned editor for admin messages and
				the admin for editor replies.
			</p>
			<p>Sent messages stay in the conversation. Send a follow-up to correct a mistake.</p>
			<p>
				Use <strong>Notes to the client</strong> in the delivery dialog for instructions the client
				should see.
			</p>
		</div>
	)
};

const sampleMessages: SessionMessage[] = [
	{
		sequence: 1,
		role: "client",
		sender: "Alex Rivera",
		text: "Please keep the product close-ups.",
		sentAt: 1778540400000
	},
	{
		sequence: 2,
		role: "admin",
		sender: "Lee",
		text: "Please prioritise the vertical clips for Wednesday.",
		sentAt: 1778541300000
	},
	{
		sequence: 3,
		role: "editor",
		sender: "Sam",
		text: "Do you want captions on all three clips or just the first one?",
		sentAt: 1778544720000
	}
];

export function SessionMessagesMock({ viewer }: { viewer: "admin" | "editor" }) {
	return (
		<section className="overflow-x-auto border-y">
			<FixedDataTable
				minWidthClassName="min-w-96"
				columns={[
					{ key: "customer", colClassName: "w-32", header: "Customer" },
					{ key: "messages", colClassName: "w-64", header: "Messages" }
				]}>
				<TableRow className="bg-background hover:bg-background">
					<TableCell className="py-4">Alex Rivera</TableCell>
					<TableCell className="relative py-4">
						<MockConversation
							name="Alex Rivera"
							date="2026-05-12"
							viewer={viewer}
							messages={sampleMessages}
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
	messages,
	onReply
}: {
	name: string;
	date: string;
	viewer: "admin" | "editor";
	messages: SessionMessage[];
	onReply?: (message: SessionMessage) => void;
}) {
	const [replies, setReplies] = useState<SessionMessage[]>([]);
	const conversation = [...messages, ...replies];

	return (
		<SessionMessagesDialog
			name={name}
			date={date}
			conversation={{ count: conversation.length, latest: conversation.at(-1) ?? null }}>
			<MessageHistory
				messages={conversation}
				viewer={viewer}
				onSend={(text) => {
					const message = {
						role: viewer,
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
