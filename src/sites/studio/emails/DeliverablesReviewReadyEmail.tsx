import {
	buildStudioDashboardUrl,
	button,
	buttonWrapper,
	heading,
	paragraph,
	quote,
	quoteAttribution
} from "#studio/emails/email-styles";
import { Button, Heading, Section, Text } from "@react-email/components";
import { formatStaffReviewEditDescription } from "#/domain/revisions/rules";
import { StudioEmailLayout } from "#studio/emails/StudioEmailLayout";
import { hostBookingQuotes } from "#studio/emails/host-booking-quotes";

interface DeliverablesReviewReadyEmailBaseProps {
	clientName: string;
	deliverablesFolderUrl?: string;
	editorName: string;
	editorNotes?: string;
	sessionDateLabel: string;
}

interface SessionDeliverablesReviewReadyEmailProps extends DeliverablesReviewReadyEmailBaseProps {
	kind: "session";
	quoteIndex: number;
}

interface EditDeliverablesReviewReadyEmailProps extends DeliverablesReviewReadyEmailBaseProps {
	kind: "edit";
	editLabel: string;
	revisionRoundNumbers?: number[];
}

export type DeliverablesReviewReadyEmailProps =
	| SessionDeliverablesReviewReadyEmailProps
	| EditDeliverablesReviewReadyEmailProps;

export function DeliverablesReviewReadyEmail(props: DeliverablesReviewReadyEmailProps) {
	const { clientName, deliverablesFolderUrl, editorName, editorNotes, sessionDateLabel } = props;
	const selectedQuote = props.kind === "session" ? hostBookingQuotes[props.quoteIndex] : undefined;

	const editDescription =
		props.kind === "edit"
			? formatStaffReviewEditDescription(props.editLabel, props.revisionRoundNumbers)
			: undefined;

	const reviewLabel = editDescription ?? "Deliverables";

	if (props.kind === "session" && selectedQuote === undefined) {
		throw new Error("Expected host booking quote");
	}

	return (
		<StudioEmailLayout
			preview={`${editorName} marked ${clientName}'s ${editDescription ?? `${sessionDateLabel} session`} ready for review.`}>
			<Heading style={heading}>{reviewLabel} ready for review</Heading>
			<Text style={paragraph}>
				{editorName} marked <strong>{clientName}</strong>&apos;s{" "}
				{editDescription ? (
					<>
						<strong>{editDescription}</strong> from the <strong>{sessionDateLabel}</strong> session
						as ready to review.
					</>
				) : (
					<>
						<strong>{sessionDateLabel}</strong> session as ready to review.
					</>
				)}
			</Text>
			{editorNotes ? <Text style={editorNotesText}>{editorNotes}</Text> : null}
			<Section style={buttonWrapper}>
				<Section style={dashboardButtonSection}>
					<Button
						href={buildStudioDashboardUrl()}
						style={button}>
						Open admin dashboard
					</Button>
				</Section>
				{deliverablesFolderUrl ? (
					<Section style={driveButtonSection}>
						<Button
							href={deliverablesFolderUrl}
							style={button}>
							Open Drive deliverables
						</Button>
					</Section>
				) : null}
			</Section>
			{selectedQuote ? (
				<Section style={quoteSection}>
					<Text style={quote}>“{selectedQuote.text}”</Text>
					<Text style={quoteAttribution}>{selectedQuote.attribution}</Text>
				</Section>
			) : null}
		</StudioEmailLayout>
	);
}

const editorNotesText = { ...paragraph, whiteSpace: "pre-line" as const };

const dashboardButtonSection = { margin: "0 0 12px" };

const driveButtonSection = { margin: "0" };

const quoteSection = { margin: "0 0 24px" };
