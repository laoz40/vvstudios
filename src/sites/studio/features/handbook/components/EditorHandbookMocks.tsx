import { useState } from "react";
import {
	ArrowDown,
	ArrowDownUp,
	ArrowRight,
	ArrowUp,
	ChevronRight,
	LogOut,
	Undo2
} from "lucide-react";
import { toast } from "sonner";
import BrandGoogleDriveIcon from "#/components/ui/brand-google-drive-icon";
import { Button } from "#/components/ui/button";
import { TableCell, TableHead, TableRow } from "#/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "#/components/ui/tabs";
import { FixedDataTable } from "#studio/components/FixedDataTable";
import {
	EditorMockDeliveryDialog,
	EditorMockDriveDialog,
	SAMPLE_EDITOR_DUE_LATER_AT,
	SAMPLE_EDITOR_DUE_SOON_AT,
	SAMPLE_ROUND_1_DELIVERED_AT,
	SAMPLE_ROUND_2_DUE_AT
} from "#studio/features/handbook/components/EditorHandbookDialogs";
import {
	SubmittedRevisionsDialog,
	type SubmittedRevisionRound
} from "#studio/features/revisions/components/SubmittedRevisionsDialog";
import { EditStatusBadge } from "#studio/features/sessions/components/EditStatusBadge";
import {
	EditDueCell,
	EditRevisionDots
} from "#studio/features/sessions/components/SessionEditCells";
import {
	isEditsRowClick,
	SessionEditsInsetRow
} from "#studio/features/sessions/components/SessionEditsInsetRow";
import { SessionEditsTableLayout } from "#studio/features/sessions/components/SessionEditsTableLayout";
import { SessionServiceCell } from "#studio/features/sessions/components/SessionServiceCell";
import type { RevisionRoundDot } from "#studio/features/sessions/lib/edit-revisions";
import { editStatuses } from "#studio/features/sessions/lib/edit-status-display";

const dueSortIcons = { ascending: ArrowUp, descending: ArrowDown };

const OVERVIEW_SESSIONS = [
	{
		id: "s1",
		dueAt: SAMPLE_EDITOR_DUE_SOON_AT,
		name: "Alex Rivera",
		account: "Rivera Media",
		sessionDate: "12 May 2026",
		sessionTime: "10:00 am",
		duration: "2h",
		service: "Studio A",
		addons: ["complete_edit", "handcrafted_clips"] as const,
		completeEditQuantity: "1",
		handcraftedClipsQuantity: "3",
		adminNotes:
			"Client wants upbeat intro music, 16:9 YouTube master plus 3 vertical clips with captions in brand yellow.",
		editorNotes: "Mic 2 clipped briefly at 12:10, cleaned up",
		editsDue: 1,
		revisionsDue: 1
	},
	{
		id: "s2",
		dueAt: SAMPLE_EDITOR_DUE_LATER_AT,
		name: "Taylor Chen",
		account: "Studio Nine",
		sessionDate: "13 May 2026",
		sessionTime: "2:00 pm",
		duration: "1h",
		service: "Studio B",
		addons: ["complete_edit"] as const,
		completeEditQuantity: "1",
		handcraftedClipsQuantity: "0",
		adminNotes: "Standard clean cut and audio polish.",
		editorNotes: "",
		editsDue: 1,
		revisionsDue: 0
	}
] as const;

const SAMPLE_CLIPS_DOTS: RevisionRoundDot[] = [
	{ kind: "delivered", roundNumber: 1, deliveredAt: SAMPLE_ROUND_1_DELIVERED_AT },
	{ kind: "requested", roundNumber: 2, dueAt: SAMPLE_ROUND_2_DUE_AT, inAdminReview: false },
	{ kind: "not_requested", roundNumber: 3 }
];

const SAMPLE_CLIPS_ROUNDS: SubmittedRevisionRound[] = [
	{
		_id: "ov-round-1",
		roundNumber: 1,
		status: "delivered",
		dueAt: null,
		deliveredAt: SAMPLE_ROUND_1_DELIVERED_AT,
		feedbackRows: [{ clipNumber: "1", timestamp: "00:18", note: "Tighten opening hook by 2s." }]
	},
	{
		_id: "ov-round-2",
		roundNumber: 2,
		status: "requested",
		dueAt: SAMPLE_ROUND_2_DUE_AT,
		deliveredAt: null,
		studioReviewRequestedAt: null,
		feedbackRows: [
			{ clipNumber: "2", timestamp: "04:12", note: "Trim the pause before the guest intro." }
		]
	}
];

const OVERVIEW_EDIT_STEPS = ["not_started", "downloading", "editing", "uploading", "sent"] as const;

function OverviewEditControls({
	editStep,
	onStepChange,
	onDeliver
}: {
	editStep: number;
	onStepChange: (nextStep: number) => void;
	onDeliver: () => void;
}) {
	const editStatus = OVERVIEW_EDIT_STEPS[editStep] ?? "editing";
	const nextEditStatus = OVERVIEW_EDIT_STEPS[editStep + 1];

	const undoEditStatus =
		editStep > 0 && editStatus !== "sent" ? OVERVIEW_EDIT_STEPS[editStep - 1] : undefined;

	return (
		<div className="flex items-center gap-3">
			<EditStatusBadge status={editStatus} />
			{nextEditStatus !== undefined || undoEditStatus !== undefined ? (
				<div className="flex items-center gap-1">
					{nextEditStatus !== undefined ? (
						<Button
							type="button"
							variant="outline"
							size="xs"
							onClick={() => {
								if (nextEditStatus === "sent") {
									onDeliver();

									return;
								}

								onStepChange(editStep + 1);
							}}>
							{nextEditStatus === "sent" ? "Deliver" : "Next"}
							<ArrowRight aria-hidden />
						</Button>
					) : null}
					{undoEditStatus !== undefined ? (
						<Button
							type="button"
							variant="ghost"
							size="icon-xs"
							className="text-muted-foreground"
							aria-label={`Back to ${editStatuses[undoEditStatus].label} for Complete Edit 1`}
							title={`Back to ${editStatuses[undoEditStatus].label}`}
							onClick={() => onStepChange(editStep - 1)}>
							<Undo2 aria-hidden />
						</Button>
					) : null}
				</div>
			) : null}
		</div>
	);
}

function OverviewDeliverablesSummary({
	editsDue,
	revisionsDue
}: {
	editsDue: number;
	revisionsDue: number;
}) {
	if (editsDue === 0 && revisionsDue === 0) {
		return <span className="text-muted-foreground">Awaiting feedback</span>;
	}

	return (
		<span className="flex flex-col leading-snug tabular-nums">
			{editsDue > 0 ? (
				<span className="text-primary">
					{editsDue} {editsDue === 1 ? "Deliverable" : "Deliverables"} due
				</span>
			) : null}
			{revisionsDue > 0 ? (
				<span className={editStatuses.revision_requested.className}>
					{revisionsDue} Revision due
				</span>
			) : null}
		</span>
	);
}

const SAMPLE_CLIPS_DELIVERED_DOTS: RevisionRoundDot[] = [
	{ kind: "delivered", roundNumber: 1, deliveredAt: SAMPLE_ROUND_1_DELIVERED_AT },
	{ kind: "delivered", roundNumber: 2, deliveredAt: SAMPLE_ROUND_2_DUE_AT },
	{ kind: "not_requested", roundNumber: 3 }
];

const SAMPLE_CLIPS_DELIVERED_ROUNDS: SubmittedRevisionRound[] = [
	{
		_id: "ov-round-1",
		roundNumber: 1,
		status: "delivered",
		dueAt: null,
		deliveredAt: SAMPLE_ROUND_1_DELIVERED_AT,
		feedbackRows: [{ clipNumber: "1", timestamp: "00:18", note: "Tighten opening hook by 2s." }]
	},
	{
		_id: "ov-round-2",
		roundNumber: 2,
		status: "delivered",
		dueAt: SAMPLE_ROUND_2_DUE_AT,
		deliveredAt: SAMPLE_ROUND_2_DUE_AT,
		studioReviewRequestedAt: null,
		feedbackRows: [
			{ clipNumber: "2", timestamp: "04:12", note: "Trim the pause before the guest intro." }
		]
	}
];

export function EditorOverviewMock() {
	const [tab, setTab] = useState<"edits" | "history">("edits");
	const [dueSort, setDueSort] = useState<"ascending" | "descending" | null>(null);
	const [expandedId, setExpandedId] = useState<string | null>(null);
	const [driveClientLabel, setDriveClientLabel] = useState<string | null>(null);
	const [revisionsOpen, setRevisionsOpen] = useState(false);

	const [editStepBySession, setEditStepBySession] = useState<Record<string, number>>({
		s1: 2,
		s2: 2
	});

	const [clipsDelivered, setClipsDelivered] = useState(false);

	const [deliverTarget, setDeliverTarget] = useState<{
		sessionId: string;
		sessionName: string;
		editLabel: string;
		isRevision: boolean;
	} | null>(null);

	const sortedSessions =
		dueSort === null
			? [...OVERVIEW_SESSIONS]
			: OVERVIEW_SESSIONS.toSorted((a, b) =>
					dueSort === "ascending" ? a.dueAt - b.dueAt : b.dueAt - a.dueAt
				);

	const DueSortIcon = dueSort === null ? ArrowDownUp : dueSortIcons[dueSort];

	return (
		<div className="flex flex-col gap-5">
			<header className="flex items-start justify-between gap-4">
				<Tabs
					value={tab}
					onValueChange={(value) => {
						if (value === "edits" || value === "history") {
							setTab(value);
							setExpandedId(null);
						}
					}}>
					<TabsList variant="line">
						<TabsTrigger value="edits">Edits</TabsTrigger>
						<TabsTrigger value="history">History</TabsTrigger>
					</TabsList>
				</Tabs>

				<div className="flex items-center gap-2">
					<Button
						type="button"
						variant="ghost"
						size="sm"
						disabled>
						<LogOut aria-hidden />
						Sign out
					</Button>
				</div>
			</header>

			<section className="overflow-x-auto border-y">
				<FixedDataTable
					minWidthClassName="min-w-0"
					columns={[
						{ key: "deliverables", colClassName: "w-44", header: "Deliverables" },
						{
							key: "due",
							colClassName: "w-40",
							header: (
								<Button
									type="button"
									variant="ghost"
									size="sm"
									className="-ml-2"
									onClick={() => setDueSort(dueSort === "ascending" ? "descending" : "ascending")}>
									Next Edit Due
									<DueSortIcon aria-hidden />
								</Button>
							)
						},
						{ key: "customer", colClassName: "w-44", header: "Customer" },
						{ key: "session", colClassName: "w-28", header: "Session" },
						{ key: "service", colClassName: "w-48", header: "Service" },
						{ key: "drive", colClassName: "w-12", header: "Drive", headerClassName: "text-right" }
					]}>
					{tab === "edits" ? (
						sortedSessions.map((session) => {
							const isExpanded = expandedId === session.id;
							const rowId = `handbook-edits-${session.id}`;
							const editStep = editStepBySession[session.id] ?? 2;
							const editStatus = OVERVIEW_EDIT_STEPS[editStep] ?? "editing";

							const remainingEditsDue = Math.max(
								0,
								session.editsDue - (editStatus === "sent" ? 1 : 0)
							);

							const remainingRevisionsDue = clipsDelivered ? 0 : session.revisionsDue;
							const sessionDueAt = remainingEditsDue > 0 || remainingRevisionsDue > 0 ? session.dueAt : null;
							const clipsDots = clipsDelivered ? SAMPLE_CLIPS_DELIVERED_DOTS : SAMPLE_CLIPS_DOTS;
							const clipsRounds = clipsDelivered
								? SAMPLE_CLIPS_DELIVERED_ROUNDS
								: SAMPLE_CLIPS_ROUNDS;

							return (
								<>
									<TableRow
										key={session.id}
										data-expanded={isExpanded}
										className="cursor-pointer bg-background hover:bg-background has-[+tr:last-child[data-session-edits]]:border-b-0 data-[expanded=true]:border-b-0 data-[expanded=true]:bg-muted/15 data-[expanded=true]:hover:bg-muted/15"
										onClick={(event) => {
											if (isEditsRowClick(event)) {
												setExpandedId(isExpanded ? null : session.id);
											}
										}}>
										<TableCell className="text-left">
											<button
												type="button"
												aria-expanded={isExpanded}
												aria-controls={rowId}
												onClick={() => setExpandedId(isExpanded ? null : session.id)}
												className="-ml-2 inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-md px-2 py-1 text-left font-medium focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
												<ChevronRight
													data-expanded={isExpanded}
													className="size-4 shrink-0 transition-transform duration-200 ease-in data-[expanded=true]:rotate-90"
													aria-hidden
												/>
												<OverviewDeliverablesSummary
													editsDue={remainingEditsDue}
													revisionsDue={remainingRevisionsDue}
												/>
											</button>
										</TableCell>
										<TableCell>
											<EditDueCell
												dueAt={sessionDueAt}
												view="edits"
											/>
										</TableCell>
										<TableCell>
											<div className="flex flex-col gap-1 whitespace-normal">
												<p className="font-medium">{session.name}</p>
												<p className="text-sm text-muted-foreground">{session.account}</p>
											</div>
										</TableCell>
										<TableCell>
											<div className="flex flex-col gap-1 whitespace-normal">
												<p className="font-medium">{session.sessionDate}</p>
												<p className="text-sm text-muted-foreground">{session.sessionTime}</p>
											</div>
										</TableCell>
										<TableCell>
											<SessionServiceCell
												duration={session.duration}
												session={session}
											/>
										</TableCell>
										<TableCell className="text-right">
											<Button
												type="button"
												variant="ghost"
												size="icon-sm"
												aria-label={`Google Drive folders for ${session.name}`}
												onClick={() => setDriveClientLabel(`${session.name} · ${session.account}`)}>
												<BrandGoogleDriveIcon
													size={16}
													aria-hidden
												/>
											</Button>
										</TableCell>
									</TableRow>
									<SessionEditsInsetRow
										key={`${session.id}-inset`}
										id={rowId}
										colSpan={6}
										isExpanded={isExpanded}>
										<SessionEditsTableLayout
											sessionName={session.name}
											afterDue={
												<>
													<TableHead className="w-44">Client revisions</TableHead>
													<TableHead>Revision requests</TableHead>
												</>
											}>
											<TableRow>
												<TableCell className="font-medium whitespace-normal">
													Complete Edit 1
												</TableCell>
												<TableCell>
													<OverviewEditControls
														editStep={editStep}
														onStepChange={(nextStep) =>
															setEditStepBySession((current) => ({
																...current,
																[session.id]: nextStep
															}))
														}
														onDeliver={() =>
															setDeliverTarget({
																sessionId: session.id,
																sessionName: session.name,
																editLabel: "Complete Edit 1",
																isRevision: false
															})
														}
													/>
												</TableCell>
												<TableCell>
													<EditDueCell
														dueAt={editStatus === "sent" ? null : session.dueAt}
														view="edits"
													/>
												</TableCell>
												<TableCell className="text-muted-foreground">-</TableCell>
												<TableCell className="text-muted-foreground">-</TableCell>
											</TableRow>
											{session.revisionsDue > 0 ? (
												<TableRow>
													<TableCell className="font-medium whitespace-normal">
														Handcrafted Clips
													</TableCell>
													<TableCell>
														<div className="flex items-center gap-3">
															<EditStatusBadge
																status={clipsDelivered ? "sent" : "revision_requested"}
															/>
															{!clipsDelivered ? (
																<Button
																	type="button"
																	variant="outline"
																	size="xs"
																	onClick={() =>
																		setDeliverTarget({
																			sessionId: session.id,
																			sessionName: session.name,
																			editLabel: "Handcrafted Clips",
																			isRevision: true
																		})
																	}>
																	Deliver
																	<ArrowRight aria-hidden />
																</Button>
															) : null}
														</div>
													</TableCell>
													<TableCell>
														<EditDueCell
															dueAt={clipsDelivered ? null : SAMPLE_ROUND_2_DUE_AT}
															view="edits"
														/>
													</TableCell>
													<TableCell>
														<EditRevisionDots
															dots={clipsDots}
															editLabel="Handcrafted Clips"
														/>
													</TableCell>
													<TableCell>
														<SubmittedRevisionsDialog
															open={revisionsOpen}
															title="Handcrafted Clips"
															rounds={clipsRounds}
															requiresClipNumber={true}
															defaultExpandedRoundIds={["ov-round-2"]}
															roundStatusVariant="editor"
															trigger={
																<Button
																	type="button"
																	variant="outline"
																	size="xs">
																	View revision requests
																</Button>
															}
															onOpenChange={setRevisionsOpen}
														/>
													</TableCell>
												</TableRow>
											) : null}
										</SessionEditsTableLayout>
									</SessionEditsInsetRow>
								</>
							);
						})
					) : (
						<>
							<TableRow
								data-expanded={expandedId === "history-1"}
								className="cursor-pointer bg-background hover:bg-background has-[+tr:last-child[data-session-edits]]:border-b-0 data-[expanded=true]:border-b-0 data-[expanded=true]:bg-muted/15 data-[expanded=true]:hover:bg-muted/15"
								onClick={(event) => {
									if (isEditsRowClick(event)) {
										setExpandedId(expandedId === "history-1" ? null : "history-1");
									}
								}}>
								<TableCell className="text-left">
									<button
										type="button"
										aria-expanded={expandedId === "history-1"}
										aria-controls="handbook-edits-history-1"
										onClick={() => setExpandedId(expandedId === "history-1" ? null : "history-1")}
										className="-ml-2 inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-md px-2 py-1 text-left font-medium focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
										<ChevronRight
											data-expanded={expandedId === "history-1"}
											className="size-4 shrink-0 transition-transform duration-200 ease-in data-[expanded=true]:rotate-90"
											aria-hidden
										/>
										<span className="text-muted-foreground">All sent</span>
									</button>
								</TableCell>
								<TableCell className="text-muted-foreground">-</TableCell>
								<TableCell>
									<div className="flex flex-col gap-1 whitespace-normal">
										<p className="font-medium">Jordan Lee</p>
										<p className="text-sm text-muted-foreground">Northside Podcast</p>
									</div>
								</TableCell>
								<TableCell>
									<div className="flex flex-col gap-1 whitespace-normal">
										<p className="font-medium">4 May 2026</p>
										<p className="text-sm text-muted-foreground">11:00 am</p>
									</div>
								</TableCell>
								<TableCell>
									<SessionServiceCell
										duration="1h"
										session={{
											service: "Studio A",
											addons: ["complete_edit"],
											completeEditQuantity: "1"
										}}
									/>
								</TableCell>
								<TableCell className="text-right">
									<Button
										type="button"
										variant="ghost"
										size="icon-sm"
										aria-label="Google Drive folders for Jordan Lee"
										onClick={() => setDriveClientLabel("Jordan Lee · Northside Podcast")}>
										<BrandGoogleDriveIcon
											size={16}
											aria-hidden
										/>
									</Button>
								</TableCell>
							</TableRow>
							<SessionEditsInsetRow
								id="handbook-edits-history-1"
								colSpan={6}
								isExpanded={expandedId === "history-1"}>
								<SessionEditsTableLayout
									sessionName="Jordan Lee"
									afterDue={
										<>
											<TableHead className="w-44">Client revisions</TableHead>
											<TableHead>Revision requests</TableHead>
										</>
									}>
									<TableRow>
										<TableCell className="font-medium whitespace-normal">Complete Edit 1</TableCell>
										<TableCell>
											<EditStatusBadge status="sent" />
										</TableCell>
										<TableCell className="text-muted-foreground">-</TableCell>
										<TableCell className="text-muted-foreground">-</TableCell>
										<TableCell className="text-muted-foreground">-</TableCell>
									</TableRow>
								</SessionEditsTableLayout>
							</SessionEditsInsetRow>
						</>
					)}
				</FixedDataTable>
			</section>

			<EditorMockDriveDialog
				clientLabel={driveClientLabel ?? "Alex Rivera · Rivera Media"}
				open={driveClientLabel !== null}
				onOpenChange={(open) => {
					if (!open) setDriveClientLabel(null);
				}}
			/>

			{deliverTarget ? (
				<EditorMockDeliveryDialog
					sessionName={deliverTarget.sessionName}
					editLabel={deliverTarget.editLabel}
					isRevisionDelivery={deliverTarget.isRevision}
					deliverableRounds={
						deliverTarget.isRevision
							? [
									{
										_id: "ov-round-2",
										roundNumber: 2,
										dueAt: SAMPLE_ROUND_2_DUE_AT,
										feedbackCount: 1
									}
								]
							: undefined
					}
					open={true}
					onOpenChange={(open) => {
						if (!open) setDeliverTarget(null);
					}}
					onSend={() => {
						if (deliverTarget.isRevision) {
							setClipsDelivered(true);
						} else {
							setEditStepBySession((current) => ({
								...current,
								[deliverTarget.sessionId]: OVERVIEW_EDIT_STEPS.length - 1
							}));
						}

						toast.success(`${deliverTarget.editLabel} sent.`);
					}}
				/>
			) : null}
		</div>
	);
}
