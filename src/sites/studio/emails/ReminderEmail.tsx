import {
	arrivalReminder,
	button,
	detailLine,
	detailsCard,
	heading,
	paragraph,
	primaryDetail,
	secondaryDetail,
	section,
	sectionTitle
} from "#studio/emails/email-styles";
import { Button, Heading, Section, Text } from "@react-email/components";
import type { ReactNode } from "react";
import {
	StudioEmailLayout,
	EmailSignoff,
	StudioLocationSection
} from "#studio/emails/StudioEmailLayout";

export interface ReminderEmailProps {
	addonsLine: string;
	bookingDate: string;
	bookingTime: string;
	duration: string;
	name: string;
	isPackageSession?: boolean;
	rescheduleUrl?: string;
	service: string;
	signoffName: string;
}

export function ReminderEmail({
	addonsLine,
	bookingDate,
	bookingTime,
	duration,
	isPackageSession = false,
	name,
	rescheduleUrl,
	service,
	signoffName
}: ReminderEmailProps) {
	let rescheduleContent: ReactNode = null;

	if (rescheduleUrl) {
		rescheduleContent = (
			<>
				<Text style={paragraph}>You can reschedule this booking using the private link below.</Text>
				<Button
					href={rescheduleUrl}
					style={button}>
					Reschedule booking
				</Button>
			</>
		);
	} else if (isPackageSession) {
		rescheduleContent = (
			<Text style={paragraph}>
				To reschedule this package session, open your package session scheduling email and edit the
				session date and time there.
			</Text>
		);
	}

	return (
		<StudioEmailLayout preview={`Your studio session is scheduled for tomorrow at ${bookingTime}.`}>
			<Heading style={heading}>Hello {name},</Heading>
			<Text style={paragraph}>
				This is a reminder that your studio session is scheduled for tomorrow.
			</Text>

			<Section style={section}>
				<Text style={sectionTitle}>Session date</Text>
				<Section style={summaryCard}>
					<Text style={primaryDetail}>{bookingDate}</Text>
					<Text style={secondaryDetail}>{bookingTime}</Text>
				</Section>
				<Text style={arrivalReminder}>
					Please arrive <strong>15 minutes early</strong> to maximise your recording time.
				</Text>
			</Section>

			<Section style={section}>
				<Text style={sectionTitle}>Session details</Text>
				<Section style={detailsCard}>
					<Text style={detailLine}>
						<strong>Recording space:</strong> {service}
					</Text>
					<Text style={detailLine}>
						<strong>Session duration:</strong> {duration}
					</Text>
					<Text style={detailLine}>
						<strong>Add-ons:</strong> {addonsLine}
					</Text>
				</Section>
			</Section>

			<Section style={section}>
				<Text style={sectionTitle}>Payment reminder</Text>
				<Text style={paragraph}>
					Please be advised that if your session has not yet been paid for, payment is required
					before the conclusion of your appointment.
				</Text>
			</Section>

			<Section style={section}>
				<Text style={sectionTitle}>What to expect</Text>
				<Text style={detailLine}>
					<strong>Parking:</strong> Available in the driveway or directly across the road
				</Text>
				<Text style={detailLine}>
					<strong>Facilities:</strong> Bathroom is available on-site before we begin
				</Text>
				<Text style={detailLine}>
					<strong>Refreshments:</strong> Bottled refrigerated water is provided, along with
					complimentary sweets
				</Text>
			</Section>

			{rescheduleContent ? (
				<Section style={section}>
					<Text style={sectionTitle}>Need to change your time?</Text>
					{rescheduleContent}
				</Section>
			) : null}
			<StudioLocationSection />
			<EmailSignoff
				closing="Enjoy your day,"
				name={signoffName}
			/>
		</StudioEmailLayout>
	);
}

const summaryCard = {
	backgroundColor: "#383838",
	border: "1px solid #454545",
	borderRadius: "12px",
	margin: "0",
	padding: "16px"
};
