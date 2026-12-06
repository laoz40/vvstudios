import { getCustomerAddonDisplayLabel } from "#/domain/booking/catalog";
import { REVISION_RULES_BY_ADDON } from "#/domain/revisions/rules";
import type { FeedbackSessionData } from "#studio/features/revisions/lib/revision-errors";

const freeRevisionTiers = new Map<number, string[]>();

for (const [addon, { freeRounds }] of Object.entries(REVISION_RULES_BY_ADDON)) {
	const label = getCustomerAddonDisplayLabel(addon);
	const tier = freeRevisionTiers.get(freeRounds);

	if (tier) {
		tier.push(label);
	} else {
		freeRevisionTiers.set(freeRounds, [label]);
	}
}

export function RevisionOverviewCard({ pricing }: { pricing: FeedbackSessionData["pricing"] }) {
	return (
		<section
			aria-labelledby="revision-rules-heading"
			className="space-y-2.5 sm:space-y-3">
			<h2
				id="revision-rules-heading"
				className="text-sm font-semibold text-primary">
				Rules
			</h2>
			<div className="overflow-hidden rounded-xl border border-border bg-surface-subtle">
				<div className="grid grid-cols-1 divide-y divide-border sm:grid-cols-2 sm:divide-x sm:divide-y-0">
					<div className="space-y-2.5 p-4 sm:p-5">
						<h3 className="text-sm font-medium text-foreground">Free revisions</h3>
						<dl className="space-y-2 text-sm">
							{Array.from(freeRevisionTiers, ([rounds, addons]) => (
								<div
									key={rounds}
									className="flex items-baseline justify-between gap-3">
									<dt className="text-muted-foreground">{addons.join(" & ")}</dt>
									<dd className="shrink-0 font-medium text-foreground">
										{rounds} {rounds === 1 ? "round" : "rounds"}
									</dd>
								</div>
							))}
						</dl>
					</div>
					<div className="space-y-2.5 p-4 sm:p-5">
						<h3 className="text-sm font-medium text-foreground">Extra revisions</h3>
						<div className="space-y-1 text-sm">
							<p className="font-medium text-foreground">
								${pricing.paidRoundPriceAud} AUD{" "}
								<span className="font-normal text-muted-foreground">per round (incl. GST)</span>
							</p>
							<p className="text-muted-foreground">
								Up to {pricing.maxPaidRounds} extra rounds per edit
							</p>
						</div>
					</div>
				</div>
			</div>
		</section>
	);
}
