import {
	customerName,
	detailLine,
	detailLineLast,
	detailsCard,
	heading,
	newTimingLabel,
	originalTiming,
	primaryDetail,
	secondaryDetail,
	section,
	sectionTitle
} from "#studio/emails/email-styles";
import { type PackageSize } from "#/domain/booking/price-constants";
import { Heading, Section, Text } from "@react-email/components";
import { StudioEmailLayout } from "#studio/emails/StudioEmailLayout";

import { hostBookingQuotes } from "#studio/emails/host-booking-quotes";

interface HostBookingBaseDetailsEmailProps {
	quoteIndex: number;
	invoiceNumber: string;
	name: string;
	email: string;
	phone: string;
	accountName: string;
	abn?: string;
	service?: string;
	duration: string;
	addonsLine: string;
	notes?: string;
}

interface HostSingleBookingTiming {
	kind?: "single";
	date: string;
	time: string;
}

interface HostRescheduledBookingTiming {
	kind: "rescheduled";
	date: string;
	time: string;
	originalDate: string;
	originalTime: string;
}

interface HostPackageBookingTiming {
	kind: "package";
	packageSize: PackageSize;
	invoiceDueAtLabel: string;
}

type HostBookingTiming =
	| HostSingleBookingTiming
	| HostRescheduledBookingTiming
	| HostPackageBookingTiming;

interface HostSingleBookingDetailsEmailProps
	extends HostBookingBaseDetailsEmailProps, HostSingleBookingTiming {}

interface HostRescheduledBookingDetailsEmailProps
	extends HostBookingBaseDetailsEmailProps, HostRescheduledBookingTiming {}

interface HostPackageBookingDetailsEmailProps
	extends HostBookingBaseDetailsEmailProps, HostPackageBookingTiming {}

type HostBookingDetailsEmailProps =
	| HostSingleBookingDetailsEmailProps
	| HostRescheduledBookingDetailsEmailProps
	| HostPackageBookingDetailsEmailProps;

function getHostBookingEmailCopy(name: string, bookingDetails: HostBookingTiming) {
	if (bookingDetails.kind === "package") {
		return {
			headingText: "New package booking request",
			previewText: `New package booking request from ${name}.`,
			primarySummaryDetail: `${bookingDetails.packageSize} Pack package request`,
			secondarySummaryDetail: `Due ${bookingDetails.invoiceDueAtLabel}`,
			isPackageRequest: true
		};
	}

	if (bookingDetails.kind === "rescheduled") {
		return {
			headingText: "Studio booking rescheduled",
			previewText: `${name} rescheduled from ${bookingDetails.originalDate} to ${bookingDetails.date}.`,
			primarySummaryDetail: bookingDetails.date,
			secondarySummaryDetail: bookingDetails.time,
			isPackageRequest: false
		};
	}

	return {
		headingText: "New studio booking confirmed",
		previewText: `New studio booking confirmed for ${name}.`,
		primarySummaryDetail: bookingDetails.date,
		secondarySummaryDetail: bookingDetails.time,
		isPackageRequest: false
	};
}

export function HostBookingDetailsEmail({
	quoteIndex,
	invoiceNumber,
	name,
	email,
	phone,
	accountName,
	abn,
	service,
	duration,
	addonsLine,
	notes,
	...bookingDetails
}: HostBookingDetailsEmailProps) {
	const selectedQuote = hostBookingQuotes[quoteIndex];

	if (selectedQuote === undefined) {
		throw new Error("Expected booking quote");
	}

	const emailCopy = getHostBookingEmailCopy(name, bookingDetails);

	return (
		<StudioEmailLayout
			preview={emailCopy.previewText}
			beforeLogo={<Text style={invoiceNumberText}>Invoice #{invoiceNumber}</Text>}>
			<Heading style={heading}>{emailCopy.headingText}</Heading>

			<Section style={section}>
				<Text style={sectionTitle}>Booking summary</Text>
				<Section style={summaryCard}>
					<Text style={customerName}>{name}</Text>
					{bookingDetails.kind === "rescheduled" ? (
						<Text style={originalTiming}>
							Originally: <strong>{bookingDetails.originalDate}</strong>,{" "}
							{bookingDetails.originalTime}
						</Text>
					) : null}
					{bookingDetails.kind === "rescheduled" ? (
						<Text style={newTimingLabel}>Changed to</Text>
					) : null}
					<Text style={emailCopy.isPackageRequest ? secondaryDetail : primaryDetail}>
						{emailCopy.primarySummaryDetail}
					</Text>
					<Text style={emailCopy.isPackageRequest ? primaryDetail : secondaryDetail}>
						{emailCopy.secondarySummaryDetail}
					</Text>
				</Section>
			</Section>

			<Section style={section}>
				<Text style={sectionTitle}>Session details</Text>
				<Section style={detailsCard}>
					{bookingDetails.kind !== "package" ? (
						<Text style={detailLine}>
							Recording space: <strong>{service}</strong>
						</Text>
					) : null}
					<Text style={detailLine}>
						Session duration: <strong>{duration}</strong>
					</Text>
					<Text style={detailLineLast}>
						Add-ons: <strong>{addonsLine}</strong>
					</Text>
				</Section>
			</Section>

			<Section style={section}>
				<Text style={sectionTitle}>Contact details</Text>
				<Section style={detailsCard}>
					<Text style={detailLine}>
						Email: <strong>{email}</strong>
					</Text>
					<Text style={detailLine}>
						Phone: <strong>{phone}</strong>
					</Text>
					<Text style={detailLine}>
						Account name: <strong>{accountName}</strong>
					</Text>
					<Text style={detailLineLast}>
						ABN: <strong>{abn?.trim() ? abn : "Not provided"}</strong>
					</Text>
				</Section>
			</Section>

			<Section style={section}>
				<Text style={sectionTitle}>Notes</Text>
				<Section style={detailsCard}>
					<Text style={detailLineLast}>{notes?.trim() ? notes : "None"}</Text>
				</Section>
			</Section>

			<Section style={sectionLast}>
				<Text style={quote}>“{selectedQuote.text}”</Text>
				<Text style={quoteAttribution}>{selectedQuote.attribution}</Text>
			</Section>
		</StudioEmailLayout>
	);
}

const invoiceNumberText = {
	color: "#d0d0d0",
	fontSize: "12px",
	margin: "0 0 16px",
	textAlign: "right" as const
};

const sectionLast = { margin: "0" };

const summaryCard = {
	backgroundColor: "#383838",
	border: "1px solid #454545",
	borderRadius: "12px",
	padding: "16px"
};

const quote = {
	color: "#fafafa",
	fontSize: "15px",
	fontStyle: "italic",
	lineHeight: "22px",
	margin: "0 0 4px"
};

const quoteAttribution = {
	color: "#f5c400",
	fontSize: "13px",
	fontWeight: "600",
	lineHeight: "20px",
	margin: "0"
};
