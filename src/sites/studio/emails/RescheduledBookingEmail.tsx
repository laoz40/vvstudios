import {
	arrivalReminder,
	button,
	customerName,
	detailLine,
	detailLineLast,
	detailsCard,
	heading,
	newTimingLabel,
	originalTiming,
	paragraph,
	primaryDetail,
	secondaryDetail,
	section,
	sectionTitle
} from "#studio/emails/email-styles";
import { Button, Heading, Section, Text } from "@react-email/components";
import {
	StudioEmailLayout,
	EmailSignoff,
	StudioLocationSection
} from "#studio/emails/StudioEmailLayout";

export interface RescheduledBookingEmailProps {
	addonsLine: string;
	bookingDate: string;
	bookingTime: string;
	duration: string;
	name: string;
	originalBookingDate: string;
	originalBookingTime: string;
	rescheduleUrl?: string;
	service: string;
	signoffName: string;
}

export function RescheduledBookingEmail({
	addonsLine,
	bookingDate,
	bookingTime,
	duration,
	name,
	originalBookingDate,
	originalBookingTime,
	rescheduleUrl,
	service,
	signoffName
}: RescheduledBookingEmailProps) {
	return (
		<StudioEmailLayout
			preview={`Your studio booking has moved to ${bookingDate} at ${bookingTime}.`}>
			<Heading style={heading}>Hello {name},</Heading>
			<Text style={paragraph}>Your studio booking has been rescheduled.</Text>

			<Section style={section}>
				<Text style={sectionTitle}>Booking summary</Text>
				<Section style={summaryCard}>
					<Text style={customerName}>{name}</Text>
					<Text style={originalTiming}>
						Originally: <strong>{originalBookingDate}</strong>, {originalBookingTime}
					</Text>
					<Text style={newTimingLabel}>Changed to</Text>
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
						Recording space: <strong>{service}</strong>
					</Text>
					<Text style={detailLine}>
						Session duration: <strong>{duration}</strong>
					</Text>
					<Text style={detailLineLast}>
						Add-ons: <strong>{addonsLine}</strong>
					</Text>
				</Section>
			</Section>

			{rescheduleUrl ? (
				<Section style={section}>
					<Text style={sectionTitle}>Need to change your time again?</Text>
					<Text style={paragraph}>
						You can reschedule this booking using the private link below.
					</Text>
					<Button
						href={rescheduleUrl}
						style={button}>
						Reschedule booking
					</Button>
				</Section>
			) : null}

			<StudioLocationSection />
			<EmailSignoff
				closing="See you soon,"
				name={signoffName}
			/>
		</StudioEmailLayout>
	);
}

const summaryCard = {
	backgroundColor: "#383838",
	border: "1px solid #454545",
	borderRadius: "12px",
	padding: "16px"
};
