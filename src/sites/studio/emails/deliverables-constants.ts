export const DELIVERABLES_REVIEW_URL = "https://g.page/r/Ca9SFO8pip8dEBM/review";

export type DeliverablesEmailVariant = "first-time" | "recurring";

export function getDeliverablesPreviewText(
	editLabel: string | undefined,
	isRevision: boolean | undefined
) {
	if (editLabel === undefined) return "Your final deliverables are ready.";

	return isRevision ? `Your revised ${editLabel} is ready.` : `Your ${editLabel} is ready.`;
}
