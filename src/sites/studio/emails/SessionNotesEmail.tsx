import {
	buildStudioDashboardUrl,
	button,
	buttonWrapper,
	heading,
	paragraph
} from "#studio/emails/email-styles";
import { Button, Heading, Section, Text } from "@react-email/components";
import { StudioEmailLayout } from "#studio/emails/StudioEmailLayout";

export type SessionNotesEmailProps = {
	kind: "admin" | "editor";
	clientName: string;
	sessionDateLabel: string;
	notes: string;
};

export function SessionNotesEmail({
	kind,
	clientName,
	sessionDateLabel,
	notes
}: SessionNotesEmailProps) {
	const headingText = kind === "admin" ? "Admin notes updated" : "Editor notes updated";
	const dashboardLabel = kind === "admin" ? "Open editor dashboard" : "Open admin dashboard";
	const notesText = notes.length > 0 ? notes : "Notes were cleared.";

	return (
		<StudioEmailLayout preview={`${headingText} for ${clientName}'s ${sessionDateLabel} session.`}>
			<Heading style={heading}>{headingText}</Heading>
			<Text style={paragraph}>
				<strong>{clientName}</strong>
				<br />
				{sessionDateLabel}
			</Text>
			<Section style={notesSection}>
				<Text style={notesStyle}>{notesText}</Text>
			</Section>
			<Section style={buttonWrapper}>
				<Button
					href={buildStudioDashboardUrl()}
					style={button}>
					{dashboardLabel}
				</Button>
			</Section>
		</StudioEmailLayout>
	);
}

const notesSection = {
	backgroundColor: "#383838",
	border: "1px solid #454545",
	borderRadius: "12px",
	margin: "16px 0 0",
	padding: "16px"
};

const notesStyle = {
	color: "#fafafa",
	fontSize: "15px",
	lineHeight: "24px",
	margin: "0",
	overflowWrap: "break-word" as const,
	whiteSpace: "pre-wrap" as const
};
