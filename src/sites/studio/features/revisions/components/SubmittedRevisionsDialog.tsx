import type { ReactNode } from "react";
import {
	Accordion,
	AccordionContent,
	AccordionItem,
	AccordionTrigger
} from "#/components/ui/accordion";
import { Button } from "#/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
	DialogTrigger
} from "#/components/ui/dialog";
import {
	formatRevisionShortDate,
	withFeedbackRowKeys,
	type RevisionFeedbackRowInput
} from "#/domain/revisions/rules";
import { exhaustiveCheck } from "#/lib/result";
import { cn } from "#/lib/utils";
import {
	formatNotesCount,
	formatSubmittedRoundStatus
} from "#studio/features/revisions/lib/revision-errors";
import { editStatuses } from "#studio/features/sessions/lib/edit-status-display";
import { formatShortMonthFullDate } from "#studio/lib/bookingdatetime";

export type SubmittedRevisionRound = {
	_id: string;
	roundNumber: number;
	status: "requested" | "delivered";
	feedbackRows: ReadonlyArray<RevisionFeedbackRowInput>;
	dueAt: number | null;
	deliveredAt: number | null;
	studioReviewRequestedAt?: number | null;
};

type RoundStatusVariant = "client" | "editor" | "admin";

function formatDeliveredRoundStatus(deliveredAt: number | null) {
	return {
		copy:
			deliveredAt !== null ? `Delivered · ${formatShortMonthFullDate(deliveredAt)}` : "Delivered",
		textClassName: editStatuses.sent.className,
		dotClassName: editStatuses.sent.segmentClassName
	};
}

function getRoundStatusDisplay(round: SubmittedRevisionRound, variant: RoundStatusVariant) {
	if (variant === "client") {
		const isDelivered = round.status === "delivered";

		return {
			copy: formatSubmittedRoundStatus(round),
			textClassName: isDelivered ? "text-green" : "text-primary",
			dotClassName: isDelivered ? "bg-green" : "bg-primary"
		};
	}

	switch (round.status) {
		case "requested":
			if (round.studioReviewRequestedAt !== undefined && round.studioReviewRequestedAt !== null) {
				if (variant === "editor") {
					return formatDeliveredRoundStatus(round.studioReviewRequestedAt);
				}

				return {
					copy: "Admin review",
					textClassName: editStatuses.review.className,
					dotClassName: editStatuses.review.segmentClassName
				};
			}

			return {
				copy:
					round.dueAt !== null
						? `Requested · Due ${formatRevisionShortDate(round.dueAt)}`
						: "Requested",
				textClassName: editStatuses.revision_requested.className,
				dotClassName: editStatuses.revision_requested.segmentClassName
			};
		case "delivered":
			return formatDeliveredRoundStatus(round.deliveredAt);
		default:
			return exhaustiveCheck(round.status);
	}
}

export function SubmittedRevisionsDialog({
	open,
	title,
	rounds,
	requiresClipNumber,
	defaultExpandedRoundIds,
	roundStatusVariant = "client",
	trigger,
	onOpenChange
}: {
	open: boolean;
	title: string;
	rounds: ReadonlyArray<SubmittedRevisionRound>;
	requiresClipNumber: boolean;
	defaultExpandedRoundIds?: string[];
	roundStatusVariant?: RoundStatusVariant;
	trigger?: ReactNode;
	onOpenChange: (open: boolean) => void;
}) {
	const roundsLabel =
		rounds.length === 1 ? "1 revision requested" : `${rounds.length} revisions requested`;

	return (
		<Dialog
			open={open}
			onOpenChange={onOpenChange}>
			{trigger !== undefined ? <DialogTrigger asChild>{trigger}</DialogTrigger> : null}
			<DialogContent className="flex flex-col sm:max-w-2xl">
				<DialogHeader>
					<DialogTitle>Revision requests for {title}</DialogTitle>
					<DialogDescription>{roundsLabel}</DialogDescription>
				</DialogHeader>

				<Accordion
					type="multiple"
					defaultValue={defaultExpandedRoundIds}
					className="min-h-0 flex-1 space-y-3 overflow-y-auto px-1 py-0.5">
					{rounds.map((round) => {
						const statusDisplay = getRoundStatusDisplay(round, roundStatusVariant);

						return (
							<AccordionItem
								key={round._id}
								value={round._id}
								className="rounded-lg border border-border bg-surface-subtle px-4 last:border-b">
								<AccordionTrigger className="items-center py-3 text-sm font-normal hover:text-foreground md:py-3">
									<div className="flex flex-col gap-1 text-sm sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-3 sm:gap-y-1">
										<span className="font-medium text-foreground">
											Revision {round.roundNumber}{" "}
											<span className="font-normal text-muted-foreground">
												· {formatNotesCount(round.feedbackRows.length)}
											</span>
										</span>
										<span
											className={cn(
												"inline-flex items-center gap-1.5",
												statusDisplay.textClassName
											)}>
											<span
												className={cn("size-1.5 shrink-0 rounded-full", statusDisplay.dotClassName)}
												aria-hidden="true"
											/>
											<span>{statusDisplay.copy}</span>
										</span>
									</div>
								</AccordionTrigger>

								<AccordionContent className="max-w-none pb-3 text-sm leading-normal md:pb-3 md:text-sm">
									<ul className="space-y-2 border-t border-border pt-3 text-sm">
										{withFeedbackRowKeys(round.feedbackRows, round._id).map(({ key, row }) => (
											<li
												key={key}
												className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:gap-3">
												<span className="shrink-0 font-mono text-xs text-primary">
													{requiresClipNumber && row.clipNumber ? `Clip ${row.clipNumber} · ` : ""}
													{row.timestamp}
												</span>
												<span className="whitespace-pre-line text-foreground">{row.note}</span>
											</li>
										))}
									</ul>
								</AccordionContent>
							</AccordionItem>
						);
					})}
				</Accordion>

				<DialogFooter>
					<Button
						type="button"
						variant="outline"
						size="sm"
						onClick={() => onOpenChange(false)}>
						Close
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
