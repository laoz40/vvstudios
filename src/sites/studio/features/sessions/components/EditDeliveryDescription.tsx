import { Badge } from "#/components/ui/badge";

interface DeliveryRoundSummary {
	roundNumber: number;
	inAdminReview: boolean;
}

export function EditDeliveryDescription({
	label,
	rounds,
	sessionName,
	showAdminReview
}: {
	label: string;
	rounds?: ReadonlyArray<DeliveryRoundSummary>;
	sessionName?: string;
	showAdminReview: boolean;
}) {
	const folder = <>Deliverables folder{sessionName !== undefined && <> for {sessionName}</>}</>;

	if (rounds === undefined) {
		return (
			<>
				Check that the finished files for <strong>{label}</strong> are in the {folder}.
			</>
		);
	}

	if (rounds.length === 1 && rounds[0]) {
		const round = rounds[0];

		return (
			<>
				Check that the revised files for <strong>{label}</strong> (
				<strong>Revision {round.roundNumber}</strong>) are in the {folder}.
				{showAdminReview && round.inAdminReview ? (
					<Badge className="ml-1.5 bg-admin-review align-middle text-primary-foreground">
						Admin review
					</Badge>
				) : null}
			</>
		);
	}

	if (rounds.length > 1) {
		return (
			<>
				Check that the revised files for <strong>{label}</strong> are in the {folder}, then select
				the revisions included in this delivery.
			</>
		);
	}

	return (
		<>
			No open revisions remain to deliver for <strong>{label}</strong>.
		</>
	);
}
