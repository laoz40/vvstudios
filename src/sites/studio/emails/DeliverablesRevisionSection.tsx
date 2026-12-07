import {
	button,
	buttonWrapper as emailButtonWrapper,
	paragraph,
	section as emailSection,
	sectionTitle
} from "#studio/emails/email-styles";
import { Button, Section, Text } from "@react-email/components";
import {
	PAID_REVISION_PRICE_AUD,
	REVISION_WINDOW_BUSINESS_DAYS,
	type DeliverablesRevisionInfo
} from "#/domain/revisions/rules";

export function DeliverablesRevisionSection({
	revisionInfo
}: {
	revisionInfo?: DeliverablesRevisionInfo;
}) {
	if (revisionInfo === undefined) {
		return null;
	}

	const freeRevisionLabel =
		revisionInfo.freeRounds === 1 ? "1 free revision" : `${revisionInfo.freeRounds} free revisions`;

	return (
		<Section style={section}>
			<Text style={sectionTitle}>Revisions</Text>
			<Text style={paragraph}>
				Need changes? Request a revision within {REVISION_WINDOW_BUSINESS_DAYS} business days.
			</Text>
			<Section style={buttonWrapper}>
				<Button
					href={revisionInfo.feedbackUrl}
					style={button}>
					Request Revisions
				</Button>
			</Section>
			<Text style={detailText}>
				Includes {freeRevisionLabel}
				{revisionInfo.scopeSummary ? ` (${revisionInfo.scopeSummary.toLowerCase()})` : ""}. Extra
				revisions are ${PAID_REVISION_PRICE_AUD} AUD each.
			</Text>
		</Section>
	);
}

const section = { ...emailSection, margin: "0 0 20px" };

const detailText = { color: "#d0d0d0", fontSize: "13px", lineHeight: "20px", margin: "0" };

const buttonWrapper = { ...emailButtonWrapper, margin: "20px 0" };
