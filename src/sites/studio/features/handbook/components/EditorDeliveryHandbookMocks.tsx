import { useState } from "react";
import { ArrowRight, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "#/components/ui/button";
import { TableCell, TableHead, TableRow } from "#/components/ui/table";
import {
	EditorMockDeliveryDialog,
	SAMPLE_ROUND_1_DELIVERED_AT,
	SAMPLE_ROUND_2_DUE_AT,
	SAMPLE_ROUND_3_DUE_AT,
	type MockDeliverableRevisionRound
} from "#studio/features/handbook/components/EditorHandbookDialogs";
import { HandbookPreviewTarget } from "#studio/features/handbook/components/HandbookPreviewPointer";
import {
	SubmittedRevisionsDialog,
	type SubmittedRevisionRound
} from "#studio/features/sessions/components/SubmittedRevisionsDialog";
import { EditStatusBadge } from "#studio/features/sessions/components/EditStatusBadge";
import {
	EditDueCell,
	EditRevisionDots
} from "#studio/features/sessions/components/SessionEditCells";
import { SessionEditsTableLayout } from "#studio/features/sessions/components/SessionEditsTableLayout";
import type { RevisionRoundDot } from "#studio/features/sessions/lib/edit-revisions";

const DEMO_DELIVERABLE_ROUNDS: MockDeliverableRevisionRound[] = [
	{
		_id: "handbook-rev-2",
		roundNumber: 2,
		dueAt: SAMPLE_ROUND_2_DUE_AT,
		feedbackCount: 2,
		inAdminReview: false
	},
	{
		_id: "handbook-rev-3",
		roundNumber: 3,
		dueAt: SAMPLE_ROUND_3_DUE_AT,
		feedbackCount: 1,
		inAdminReview: false
	}
];

export function EditorRevisionsMock() {
	const [requestsOpen, setRequestsOpen] = useState(false);
	const [deliverOpen, setDeliverOpen] = useState(false);
	const [deliveredRoundNumbers, setDeliveredRoundNumbers] = useState<number[]>([1]);

	const openDeliverableRounds = DEMO_DELIVERABLE_ROUNDS.filter(
		(round) => !deliveredRoundNumbers.includes(round.roundNumber)
	);

	const allDelivered = openDeliverableRounds.length === 0;

	const dots: RevisionRoundDot[] = [
		{ kind: "delivered", roundNumber: 1, deliveredAt: SAMPLE_ROUND_1_DELIVERED_AT },
		deliveredRoundNumbers.includes(2)
			? { kind: "delivered", roundNumber: 2, deliveredAt: SAMPLE_ROUND_2_DUE_AT }
			: { kind: "requested", roundNumber: 2, dueAt: SAMPLE_ROUND_2_DUE_AT, inAdminReview: false },
		deliveredRoundNumbers.includes(3)
			? { kind: "delivered", roundNumber: 3, deliveredAt: SAMPLE_ROUND_3_DUE_AT }
			: { kind: "requested", roundNumber: 3, dueAt: SAMPLE_ROUND_3_DUE_AT, inAdminReview: false }
	];

	const rounds: SubmittedRevisionRound[] = [
		{
			_id: "round-1",
			roundNumber: 1,
			status: "delivered",
			dueAt: null,
			deliveredAt: SAMPLE_ROUND_1_DELIVERED_AT,
			feedbackRows: [{ clipNumber: "1", timestamp: "00:18", note: "Tighten opening hook by 2s." }]
		},
		{
			_id: "round-2",
			roundNumber: 2,
			status: deliveredRoundNumbers.includes(2) ? "delivered" : "requested",
			dueAt: SAMPLE_ROUND_2_DUE_AT,
			deliveredAt: deliveredRoundNumbers.includes(2) ? SAMPLE_ROUND_2_DUE_AT : null,
			studioReviewRequestedAt: null,
			feedbackRows: [
				{ clipNumber: "2", timestamp: "04:12", note: "Trim the pause before the guest intro." },
				{ clipNumber: "2", timestamp: "18:45", note: 'Swap lower-third title to "Co-Founder".' }
			]
		},
		{
			_id: "round-3",
			roundNumber: 3,
			status: deliveredRoundNumbers.includes(3) ? "delivered" : "requested",
			dueAt: SAMPLE_ROUND_3_DUE_AT,
			deliveredAt: deliveredRoundNumbers.includes(3) ? SAMPLE_ROUND_3_DUE_AT : null,
			studioReviewRequestedAt: null,
			feedbackRows: [{ clipNumber: "3", timestamp: "00:42", note: "Boost music bed slightly." }]
		}
	];

	return (
		<div className="flex flex-col gap-3">
			<div className="overflow-x-auto">
				<SessionEditsTableLayout
					sessionName="Alex Rivera"
					afterDue={
						<>
							<TableHead className="w-44">Client revisions</TableHead>
							<TableHead>Revision requests</TableHead>
						</>
					}>
					<TableRow>
						<TableCell className="font-medium whitespace-normal">Handcrafted Clips</TableCell>
						<TableCell>
							<div className="flex items-center gap-3">
								<EditStatusBadge status={allDelivered ? "sent" : "revision_requested"} />
								{!allDelivered && (
									<HandbookPreviewTarget>
										<Button
											type="button"
											variant="outline"
											size="xs"
											onClick={() => setDeliverOpen(true)}>
											Deliver
											<ArrowRight aria-hidden />
										</Button>
									</HandbookPreviewTarget>
								)}
							</div>
						</TableCell>
						<TableCell>
							<EditDueCell
								dueAt={openDeliverableRounds[0]?.dueAt ?? null}
								view="edits"
							/>
						</TableCell>
						<TableCell>
							<HandbookPreviewTarget>
								<EditRevisionDots
									dots={dots}
									editLabel="Handcrafted Clips"
								/>
							</HandbookPreviewTarget>
						</TableCell>
						<TableCell>
							<HandbookPreviewTarget>
								<SubmittedRevisionsDialog
									open={requestsOpen}
									title="Handcrafted Clips"
									rounds={rounds}
									requiresClipNumber={true}
									defaultExpandedRoundIds={["round-2", "round-3"]}
									roundStatusVariant="editor"
									trigger={
										<Button
											type="button"
											variant="outline"
											size="xs">
											View revision requests
										</Button>
									}
									onOpenChange={setRequestsOpen}
								/>
							</HandbookPreviewTarget>
						</TableCell>
					</TableRow>
				</SessionEditsTableLayout>
			</div>

			{deliveredRoundNumbers.length > 1 && (
				<div className="flex justify-end">
					<Button
						type="button"
						variant="outline"
						size="xs"
						onClick={() => setDeliveredRoundNumbers([1])}>
						<RotateCcw aria-hidden />
						Reset preview
					</Button>
				</div>
			)}

			<EditorMockDeliveryDialog
				key={openDeliverableRounds.map((round) => round.roundNumber).join(",")}
				editLabel="Handcrafted Clips"
				isRevisionDelivery={true}
				deliverableRounds={openDeliverableRounds}
				canSendToClient={true}
				open={deliverOpen}
				onOpenChange={setDeliverOpen}
				onSend={(_notes, selectedRoundIds) => {
					const newlyDelivered = openDeliverableRounds.flatMap((round) =>
						selectedRoundIds.includes(round._id) ? [round.roundNumber] : []
					);

					setDeliveredRoundNumbers((current) => [...current, ...newlyDelivered]);
					toast.success("Revision sent.");
				}}
			/>
		</div>
	);
}
