import {
	Body,
	Button,
	Container,
	Head,
	Heading,
	Html,
	Img,
	Preview,
	Section,
	Text
} from "@react-email/components";
import { studioSite } from "#/config/sites";
import { formatStaffReviewEditDescription } from "#/domain/revisions/rules";
import { BOOKING_INVOICE_BUSINESS } from "#studio/features/booking-invoice/lib/constants";
import { EmailFooter } from "#studio/components/email/EmailFooter";
import { hostBookingQuotes } from "#studio/features/host-booking-details-email/HostBookingDetailsEmail";

export type DeliverablesReviewReadyEmailProps = {
	quoteIndex: number;
	clientName: string;
	deliverablesFolderUrl?: string;
	editLabel?: string;
	editorName: string;
	editorNotes?: string;
	revisionRoundNumbers?: number[];
	sessionDateLabel: string;
};

export function DeliverablesReviewReadyEmail({
	quoteIndex,
	clientName,
	deliverablesFolderUrl,
	editLabel,
	editorName,
	editorNotes,
	revisionRoundNumbers,
	sessionDateLabel
}: DeliverablesReviewReadyEmailProps) {
	const selectedQuote = hostBookingQuotes[quoteIndex];
	const editDescription = formatStaffReviewEditDescription(editLabel, revisionRoundNumbers);
	const reviewLabel = editDescription ?? "Deliverables";

	if (selectedQuote === undefined) {
		throw new Error("Expected host booking quote");
	}

	return (
		<Html>
			<Head />
			<Preview>
				{editorName} marked {clientName}&apos;s {editDescription ?? `${sessionDateLabel} session`}{" "}
				ready for review.
			</Preview>
			<Body style={body}>
				<Container style={container}>
					<Img
						alt={`${BOOKING_INVOICE_BUSINESS.businessName} logo`}
						height="100"
						width="100"
						src={BOOKING_INVOICE_BUSINESS.logoUrl}
						style={logo}
					/>
					<Heading style={heading}>{reviewLabel} ready for review</Heading>
					<Text style={paragraph}>
						{editorName} marked <strong>{clientName}</strong>&apos;s{" "}
						{editDescription ? (
							<>
								<strong>{editDescription}</strong> from the <strong>{sessionDateLabel}</strong>{" "}
								session as ready to review.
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
								href={`${BOOKING_INVOICE_BUSINESS.websiteUrl}${studioSite.routes.dashboard}`}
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
					{editLabel === undefined ? (
						<Section style={quoteSection}>
							<Text style={quote}>“{selectedQuote.text}”</Text>
							<Text style={quoteAttribution}>{selectedQuote.attribution}</Text>
						</Section>
					) : null}
					<EmailFooter />
				</Container>
			</Body>
		</Html>
	);
}

const body = {
	fontFamily: '"Gabarito Variable", Helvetica, Arial, sans-serif',
	margin: "0",
	padding: "16px"
};

const container = {
	backgroundColor: "#2d2d2d",
	border: "1px solid #454545",
	borderRadius: "12px",
	margin: "0 auto",
	maxWidth: "560px",
	padding: "24px"
};

const logo = { display: "block", margin: "0 auto 16px" };

const heading = {
	color: "#fafafa",
	fontSize: "22px",
	fontWeight: "700",
	lineHeight: "28px",
	margin: "0 0 16px"
};

const paragraph = { color: "#fafafa", fontSize: "15px", lineHeight: "24px", margin: "0 0 12px" };

const editorNotesText = { ...paragraph, whiteSpace: "pre-line" as const };

const buttonWrapper = { margin: "24px 0", textAlign: "center" as const };

const dashboardButtonSection = { margin: "0 0 12px" };

const driveButtonSection = { margin: "0" };

const button = {
	backgroundColor: "#f5c400",
	borderRadius: "12px",
	color: "#1a1a1a",
	fontSize: "14px",
	fontWeight: "600",
	padding: "12px 18px",
	textDecoration: "none"
};

const quoteSection = { margin: "0 0 24px" };

const quote = {
	color: "#fafafa",
	fontSize: "15px",
	fontStyle: "italic" as const,
	lineHeight: "24px",
	margin: "0 0 8px"
};

const quoteAttribution = { color: "#d0d0d0", fontSize: "13px", lineHeight: "20px", margin: "0" };
