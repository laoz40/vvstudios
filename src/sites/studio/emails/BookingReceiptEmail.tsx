import {
	button,
	getOwnerFirstName,
	heading,
	paragraph,
	section,
	sectionTitle
} from "#studio/emails/email-styles";
import { Button, Heading, Section, Text } from "@react-email/components";
import { exhaustiveCheck } from "#/lib/result";
import type { BookingReceiptData } from "#studio/features/booking-invoice/lib/types";
import {
	StudioEmailLayout,
	EmailSignoff,
	StudioLocationSection
} from "#studio/emails/StudioEmailLayout";
import { formatNoticeWindowLabel } from "#/domain/booking/availability";
import { formatBookingTimeRange } from "#/domain/time/studio-time";

export interface BookingReceiptEmailProps {
	data: BookingReceiptData;
}

function getReceiptPreviewText(data: BookingReceiptData) {
	switch (data.kind) {
		case "package":
			return `${data.package.size}-session package confirmed. Your receipt is attached.`;
		case "booking":
			return `Studio booking confirmed for ${data.booking.bookingDateLabel}. Your receipt is attached.`;
		default:
			return exhaustiveCheck(data);
	}
}

function getReceiptHeading(data: BookingReceiptData) {
	switch (data.kind) {
		case "package":
			return `Thank you for booking, ${data.customer.name}`;
		case "booking":
			return `Thanks for booking, ${data.customer.name}`;
		default:
			return exhaustiveCheck(data);
	}
}

function getReceiptIntro(data: BookingReceiptData) {
	switch (data.kind) {
		case "package":
			return "Your package payment is confirmed. Your receipt is attached.";
		case "booking":
			return "Your studio session is confirmed. Your receipt is attached to this email.";
		default:
			return exhaustiveCheck(data);
	}
}

function getReceiptSummaryTitle(data: BookingReceiptData) {
	switch (data.kind) {
		case "package":
			return "Package summary";
		case "booking":
			return "Booking summary";
		default:
			return exhaustiveCheck(data);
	}
}

function ReceiptSummary({ data }: { data: BookingReceiptData }) {
	switch (data.kind) {
		case "package":
			return (
				<>
					<Text style={summaryLine}>
						<strong>Package:</strong> {data.package.size} sessions
					</Text>
					<Text style={summaryLine}>
						<strong>Duration:</strong> {data.booking.duration}
					</Text>
					<Text style={summaryLine}>
						<strong>Add-ons per session:</strong> {data.booking.addonsSummary}
					</Text>
				</>
			);
		case "booking": {
			const sessionTimeRange = formatBookingTimeRange(data.booking.time, data.booking.duration);

			return (
				<>
					<Text style={summaryLine}>
						<strong>Date:</strong> {data.booking.bookingDateLabel}
					</Text>
					<Text style={summaryLine}>
						<strong>Time:</strong> {sessionTimeRange}
					</Text>
					{data.booking.service ? (
						<Text style={summaryLine}>
							<strong>Service:</strong> {data.booking.service}
						</Text>
					) : null}
					<Text style={summaryLine}>
						<strong>Add-ons:</strong> {data.booking.addonsSummary}
					</Text>
				</>
			);
		}

		default:
			return exhaustiveCheck(data);
	}
}

export function BookingReceiptEmail({ data }: BookingReceiptEmailProps) {
	const signoffName = getOwnerFirstName(data.branding.ownerName);
	const previewText = getReceiptPreviewText(data);

	return (
		<StudioEmailLayout
			preview={previewText}
			beforeLogo={<Text style={receiptNumber}>Receipt #{data.receipt.number}</Text>}>
			<Heading style={heading}>{getReceiptHeading(data)}</Heading>
			<Text style={paragraph}>{getReceiptIntro(data)}</Text>
			{data.kind === "package" && data.scheduleUrl ? (
				<Section style={section}>
					<Text style={sectionTitle}>Schedule your sessions</Text>
					<Text style={paragraph}>
						Use your private link below to choose session dates and times. You can book sessions one
						at a time and return later using this link.
					</Text>
					<Section style={scheduleCtaSection}>
						<Button
							href={data.scheduleUrl}
							style={button}>
							Schedule Your Sessions Here
						</Button>
						{data.scheduleExpiresAtLabel ? (
							<Text style={scheduleExpiry}>Available until {data.scheduleExpiresAtLabel}</Text>
						) : null}
					</Section>
					<Text style={scheduleNote}>
						Sessions can be rescheduled or cleared up to{" "}
						{formatNoticeWindowLabel(data.leadTimeMinutes)} before the session start.
					</Text>
				</Section>
			) : null}
			<Section style={section}>
				<Text style={sectionTitle}>{getReceiptSummaryTitle(data)}</Text>
				<Section style={summaryCard}>
					<ReceiptSummary data={data} />
				</Section>
			</Section>
			{data.kind === "booking" && data.rescheduleUrl ? (
				<Section style={section}>
					<Text style={sectionTitle}>Need to change your time?</Text>
					<Text style={paragraph}>
						You can reschedule this booking using the private link below.
					</Text>
					<Button
						href={data.rescheduleUrl}
						style={button}>
						Reschedule booking
					</Button>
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

const receiptNumber = {
	color: "#d0d0d0",
	fontSize: "12px",
	margin: "0 0 16px",
	textAlign: "right" as const
};

const summaryCard = {
	backgroundColor: "#383838",
	border: "1px solid #454545",
	borderRadius: "12px",
	margin: "0",
	padding: "24px"
};

const summaryLine = { color: "#fafafa", fontSize: "14px", lineHeight: "22px", margin: "0 0 8px" };

const scheduleCtaSection = { margin: "16px 0", textAlign: "center" as const };

const scheduleExpiry = {
	color: "#b8b8b8",
	fontSize: "12px",
	lineHeight: "18px",
	margin: "8px 0 0"
};

const scheduleNote = {
	color: "#d0d0d0",
	fontSize: "14px",
	fontStyle: "italic",
	lineHeight: "20px",
	margin: "12px 0 0"
};
