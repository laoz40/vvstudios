import {
	buildStudioDashboardUrl,
	button,
	buttonWrapper,
	heading,
	sectionTitle as emailSectionTitle
} from "#studio/emails/email-styles";
import { Button, Heading, Section, Text } from "@react-email/components";
import { withFeedbackRowKeys, type RevisionFeedbackRowInput } from "#/domain/revisions/rules";
import { StudioEmailLayout } from "#studio/emails/StudioEmailLayout";

export type RevisionRequestedEmailProps = {
	clientName: string;
	sessionDateLabel: string;
	sessionTimeLabel: string;
	editLabel: string;
	dueDateLabel: string;
	requiresClipNumber: boolean;
	feedbackRows: ReadonlyArray<RevisionFeedbackRowInput>;
	noActiveEditorAssigned: boolean;
};

export function RevisionRequestedEmail({
	clientName,
	sessionDateLabel,
	sessionTimeLabel,
	editLabel,
	dueDateLabel,
	requiresClipNumber,
	feedbackRows,
	noActiveEditorAssigned
}: RevisionRequestedEmailProps) {
	return (
		<StudioEmailLayout preview={`Revision requested for ${editLabel} (${clientName}).`}>
			<Heading style={heading}>Revision requested</Heading>
			{noActiveEditorAssigned ? (
				<Section style={warningCard}>
					<Text style={warningText}>
						No active editor is currently assigned to this session. Please assign an editor or
						handle this revision directly.
					</Text>
				</Section>
			) : null}
			<Section style={metaCard}>
				<Text style={metaRow}>
					<strong>Client:</strong> {clientName}
				</Text>
				<Text style={metaRow}>
					<strong>Session:</strong> {sessionDateLabel} · {sessionTimeLabel}
				</Text>
				<Text style={metaRow}>
					<strong>Edit:</strong> {editLabel}
				</Text>
				<Text style={metaRowLast}>
					<strong>Due by:</strong> {dueDateLabel}
				</Text>
			</Section>
			<Section style={buttonWrapper}>
				<Button
					href={buildStudioDashboardUrl()}
					style={button}>
					Open Editor Dashboard
				</Button>
			</Section>
			<Section style={notesCard}>
				<Text style={sectionTitle}>Requested changes ({feedbackRows.length})</Text>
				{withFeedbackRowKeys(feedbackRows).map(({ key, row }, index) => (
					<Section
						key={key}
						style={index === feedbackRows.length - 1 ? noteRowLast : noteRow}>
						<Text style={noteTimestamp}>
							{requiresClipNumber && row.clipNumber ? `Clip ${row.clipNumber} · ` : ""}
							{row.timestamp}
						</Text>
						<Text style={noteText}>{row.note}</Text>
					</Section>
				))}
			</Section>
		</StudioEmailLayout>
	);
}

const warningCard = {
	backgroundColor: "#3d2e1e",
	border: "1px solid #8a5a2b",
	borderRadius: "10px",
	margin: "0 0 16px",
	padding: "12px 14px"
};

const warningText = { color: "#ffd7a8", fontSize: "14px", lineHeight: "20px", margin: "0" };

const metaCard = {
	backgroundColor: "#383838",
	border: "1px solid #454545",
	borderRadius: "12px",
	margin: "0 0 20px",
	padding: "14px 16px"
};

const metaRow = { color: "#fafafa", fontSize: "14px", lineHeight: "22px", margin: "0 0 4px" };

const metaRowLast = { ...metaRow, margin: "0" };

const notesCard = {
	backgroundColor: "#383838",
	border: "1px solid #454545",
	borderRadius: "12px",
	margin: "0 0 24px",
	padding: "14px 16px"
};

const sectionTitle = { ...emailSectionTitle, margin: "0 0 12px", textTransform: "none" as const };

const noteRow = { borderBottom: "1px solid #454545", margin: "0 0 12px", padding: "0 0 12px" };

const noteRowLast = { margin: "0", padding: "0" };

const noteTimestamp = {
	color: "#f5c400",
	fontSize: "13px",
	fontWeight: "600",
	lineHeight: "20px",
	margin: "0 0 4px"
};

const noteText = {
	color: "#fafafa",
	fontSize: "14px",
	lineHeight: "22px",
	margin: "0",
	whiteSpace: "pre-line" as const
};
