import { Badge } from "#/components/ui/badge";
import { Checkbox } from "#/components/ui/checkbox";
import { Label } from "#/components/ui/label";
import { formatRevisionShortDate } from "#/domain/revisions/rules";
import { formatNotesCount } from "#studio/features/revisions/lib/revision-errors";
import type { DeliverableRevisionRound } from "#studio/features/sessions/lib/edit-revisions";

export function RevisionRoundSelectionFieldset({
	deliverableRounds,
	selectedRoundIds,
	hasNoSelectedRounds,
	isSending,
	showAdminReviewBadge = false,
	onToggleRound
}: {
	deliverableRounds: ReadonlyArray<DeliverableRevisionRound>;
	selectedRoundIds: ReadonlyArray<DeliverableRevisionRound["_id"]>;
	hasNoSelectedRounds: boolean;
	isSending: boolean;
	showAdminReviewBadge?: boolean;
	onToggleRound: (roundId: DeliverableRevisionRound["_id"], checked: boolean) => void;
}) {
	return (
		<fieldset
			className="flex flex-col gap-2"
			disabled={isSending}>
			<legend className="mb-1 text-sm font-medium text-foreground">
				Open revisions to deliver
			</legend>
			{deliverableRounds.map((round) => {
				const checkboxId = `deliver-round-${round._id}`;

				return (
					<Label
						key={round._id}
						htmlFor={checkboxId}
						className="flex cursor-pointer items-center gap-3 rounded-lg border border-border bg-surface-subtle px-3 py-2.5 font-normal">
						<Checkbox
							id={checkboxId}
							checked={selectedRoundIds.includes(round._id)}
							onCheckedChange={(checked) => onToggleRound(round._id, checked === true)}
						/>
						<div className="flex flex-1 flex-col gap-0.5">
							<div className="flex flex-wrap items-center gap-2">
								<span className="text-sm font-medium text-foreground">
									Revision {round.roundNumber}
								</span>
								{showAdminReviewBadge && round.inAdminReview ? (
									<Badge className="bg-admin-review text-primary-foreground">Admin review</Badge>
								) : null}
							</div>
							<span className="text-xs text-muted-foreground">
								{formatNotesCount(round.feedbackCount)} · Due {formatRevisionShortDate(round.dueAt)}
							</span>
						</div>
					</Label>
				);
			})}
			{hasNoSelectedRounds ? (
				<p className="text-sm text-destructive">Select at least one revision to deliver.</p>
			) : null}
		</fieldset>
	);
}
