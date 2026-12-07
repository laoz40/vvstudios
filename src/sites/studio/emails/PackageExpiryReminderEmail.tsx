import {
	detailsCard,
	heading,
	paragraph,
	section,
	sectionTitle
} from "#studio/emails/email-styles";
import { Heading, Section, Text } from "@react-email/components";
import { StudioEmailLayout, EmailSignoff } from "#studio/emails/StudioEmailLayout";

export interface PackageExpiryReminderEmailProps {
	expiresAtLabel: string;
	name: string;
	remainingSessions: number;
	signoffName: string;
}

export function PackageExpiryReminderEmail({
	expiresAtLabel,
	name,
	remainingSessions,
	signoffName
}: PackageExpiryReminderEmailProps) {
	const sessionLabel = remainingSessions === 1 ? "session" : "sessions";

	return (
		<StudioEmailLayout preview={"Schedule your remaining package sessions before expiry."}>
			<Heading style={heading}>Hello {name},</Heading>
			<Text style={paragraph}>
				Just a friendly reminder to schedule your {remainingSessions} remaining {sessionLabel}{" "}
				before your package expires.
			</Text>

			<Section style={section}>
				<Text style={sectionTitle}>Package expiry</Text>
				<Section style={detailsCard}>
					<Text style={remainingSessionsDetail}>
						<strong>Remaining sessions:</strong> {remainingSessions}
					</Text>
					<Text style={expiryDate}>
						<strong>Expiry date: {expiresAtLabel}</strong>
					</Text>
				</Section>
			</Section>

			<EmailSignoff
				closing="Enjoy your day,"
				name={signoffName}
			/>
		</StudioEmailLayout>
	);
}

const remainingSessionsDetail = {
	color: "#fafafa",
	fontSize: "22px",
	fontWeight: "700",
	lineHeight: "30px",
	margin: "0 0 8px",
	textAlign: "center" as const
};

const expiryDate = {
	color: "#ed434b",
	fontSize: "22px",
	lineHeight: "30px",
	margin: "0",
	textAlign: "center" as const
};
