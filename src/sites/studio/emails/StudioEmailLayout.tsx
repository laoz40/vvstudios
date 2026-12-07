import {
	Body,
	Button,
	Container,
	Head,
	Html,
	Img,
	Preview,
	Section,
	Text
} from "@react-email/components";
import type { ReactNode } from "react";
import { BOOKING_INVOICE_BUSINESS } from "#studio/features/booking-invoice/lib/constants";
import { EmailFooter } from "#studio/emails/EmailFooter";
import {
	body,
	container,
	logo,
	paragraph,
	secondaryButton,
	section,
	sectionTitle,
	signoff,
	signature
} from "#studio/emails/email-styles";

export function StudioEmailLayout({
	beforeLogo,
	preview,
	children
}: {
	beforeLogo?: ReactNode;
	preview: string;
	children: ReactNode;
}) {
	return (
		<Html>
			<Head>
				<meta
					content="address=no"
					name="format-detection"
				/>
			</Head>
			<Preview>{preview}</Preview>
			<Body style={body}>
				<Container style={container}>
					{beforeLogo}
					<Img
						alt={`${BOOKING_INVOICE_BUSINESS.businessName} logo`}
						height="100"
						width="100"
						src={BOOKING_INVOICE_BUSINESS.logoUrl}
						style={logo}
					/>
					{children}
					<EmailFooter />
				</Container>
			</Body>
		</Html>
	);
}

export function EmailSignoff({
	closing,
	name,
	compact = false
}: {
	closing: string;
	name: string;
	compact?: boolean;
}) {
	return (
		<>
			<Text style={compact ? { ...signoff, margin: "0 0 4px" } : signoff}>{closing}</Text>
			<Text style={signature}>{name}</Text>
			<Text style={signature}>{BOOKING_INVOICE_BUSINESS.businessName}</Text>
		</>
	);
}

export function StudioLocationSection() {
	return (
		<Section style={section}>
			<Text style={sectionTitle}>Studio location</Text>
			<Text style={paragraph}>{BOOKING_INVOICE_BUSINESS.locationAddress}</Text>
			<Button
				href={BOOKING_INVOICE_BUSINESS.locationUrl}
				style={secondaryButton}>
				View directions
			</Button>
		</Section>
	);
}
