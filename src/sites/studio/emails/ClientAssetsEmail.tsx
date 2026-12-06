import {
	button,
	buttonWrapper,
	heading,
	paragraph,
	sectionTitle
} from "#studio/emails/email-styles";
import { Button, Heading, Section, Text } from "@react-email/components";
import { BOOKING_INVOICE_BUSINESS } from "#studio/features/booking-invoice/lib/constants";
import { StudioEmailLayout, EmailSignoff } from "#studio/emails/StudioEmailLayout";

export type ClientAssetsEmailProps = { assetsUrl: string; name: string; signoffName: string };

export function ClientAssetsEmail({ assetsUrl, name, signoffName }: ClientAssetsEmailProps) {
	return (
		<StudioEmailLayout
			preview={`Have assets you'd like us to use in your video edit? Send them through here.`}>
			<Heading style={heading}>Thanks for recording with us, {name}!</Heading>
			<Text style={paragraph}>
				If you have a logo, brand guidelines, intro, music, or any other assets you&apos;d like
				included in your video, send them through as soon as you can.
			</Text>
			<Section style={buttonWrapper}>
				<Button
					href={assetsUrl}
					style={button}>
					Upload assets for your edit
				</Button>
			</Section>
			<Section style={sessionNotice}>
				<Text style={sectionTitle}>Uploading files for a particular session?</Text>
				<Text style={sessionNoticeText}>
					Include the session date in the file or folder name so our editors know where it belongs.
				</Text>
			</Section>
			<Section style={contactSection}>
				<Text style={sectionTitle}>Contact</Text>
				<Text style={contactParagraph}>
					If you have any questions or need revisions, you can always reach me at{" "}
					{BOOKING_INVOICE_BUSINESS.contactEmail} or {BOOKING_INVOICE_BUSINESS.contactPhone}.
				</Text>
			</Section>
			<EmailSignoff
				closing="Cheers,"
				name={signoffName}
				compact
			/>
		</StudioEmailLayout>
	);
}

const sessionNotice = { margin: "20px 0" };

const sessionNoticeText = { color: "#d4d4d4", fontSize: "14px", lineHeight: "22px", margin: "0" };

const contactSection = { margin: "0 0 20px" };

const contactParagraph = { ...paragraph, margin: "4px 0 12px" };
