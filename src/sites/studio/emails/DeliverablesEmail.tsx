import type { ReactNode } from "react";
import {
	button,
	buttonWrapper as emailButtonWrapper,
	heading,
	mutedNote,
	paragraph,
	section as emailSection,
	sectionTitle
} from "#studio/emails/email-styles";
import { Button, Heading, Link, Section, Text } from "@react-email/components";
import type { DeliverablesRevisionInfo } from "#/domain/revisions/rules";
import { BOOKING_INVOICE_BUSINESS } from "#studio/features/booking-invoice/lib/constants";
import {
	DELIVERABLES_REVIEW_URL,
	type DeliverablesEmailVariant,
	getDeliverablesPreviewText
} from "#studio/emails/deliverables-constants";
import { DeliverablesRevisionSection } from "#studio/emails/DeliverablesRevisionSection";
import { StudioEmailLayout, EmailSignoff } from "#studio/emails/StudioEmailLayout";

export interface DeliverablesEmailProps {
	bookingDate: string;
	emailVariant: DeliverablesEmailVariant;
	driveLink: string;
	editLabel?: string;
	editorNotes?: string;
	isRevision?: boolean;
	name: string;
	revisionInfo?: DeliverablesRevisionInfo;
	signoffName: string;
}

export function DeliverablesEmail({
	bookingDate,
	emailVariant,
	driveLink,
	editLabel,
	editorNotes,
	isRevision,
	name,
	revisionInfo,
	signoffName
}: DeliverablesEmailProps) {
	const previewText = getDeliverablesPreviewText(editLabel, isRevision);

	let introduction: ReactNode;

	if (isRevision && editLabel) {
		introduction = (
			<Text style={paragraph}>
				Your revised {editLabel} from your {bookingDate} session is ready in your Google Drive
				folder.
			</Text>
		);
	} else if (emailVariant === "first-time") {
		introduction = (
			<>
				<Text style={paragraph}>
					Congrats on your first booking with us! It was great working with you on the{" "}
					{`${bookingDate}.`}{" "}
					{editLabel
						? `Your ${editLabel} is ready.`
						: "Your final deliverables files are polished and ready to go."}
				</Text>

				<Section style={section}>
					<Text style={sectionTitle}>{editLabel ?? "Your deliverables"}</Text>
					<Text style={paragraph}>
						Moving forward, all of your deliverables will be uploaded to your dedicated Google Drive
						folder below:
					</Text>
				</Section>
			</>
		);
	} else {
		introduction = (
			<Text style={paragraph}>
				Great working with you again on the {bookingDate}.{" "}
				{editLabel
					? `Your ${editLabel} is ready.`
					: "Your final deliverables are polished and ready to go:"}
			</Text>
		);
	}

	return (
		<StudioEmailLayout preview={previewText}>
			<Heading style={heading}>Hi {name},</Heading>
			{introduction}

			<Section style={buttonWrapper}>
				<Button
					href={driveLink}
					style={button}>
					Access Your Deliverables Here
				</Button>
			</Section>

			<Text style={mutedNote}>
				Please note: Files are typically stored and available for 7 days after delivery, after which
				they may be archived or removed as part of our storage cycle.
			</Text>
			<DeliverablesRevisionSection revisionInfo={revisionInfo} />
			{editorNotes ? (
				<Section style={section}>
					<Text style={sectionTitle}>Notes from VV Studios</Text>
					<Text style={editorNotesText}>{editorNotes}</Text>
				</Section>
			) : null}
			{emailVariant === "first-time" ? (
				<>
					<Section style={section}>
						<Text style={sectionTitle}>ENJOYED YOUR EXPERIENCE?</Text>
						<Text style={paragraph}>
							If you’re happy with how it all turned out, leaving a quick 5-star review{" "}
							<Link
								href={DELIVERABLES_REVIEW_URL}
								style={link}>
								here
							</Link>{" "}
							would help the studio a ton!
						</Text>
					</Section>
					<Section style={section}>
						<Text style={sectionTitle}>Contact</Text>
						<Text style={contactParagraph}>
							{editLabel
								? "If you have any questions, you can reach me at"
								: "If you have any questions or need revisions, you can always reach me at"}{" "}
							{BOOKING_INVOICE_BUSINESS.contactEmail} or {BOOKING_INVOICE_BUSINESS.contactPhone}.
						</Text>
					</Section>
				</>
			) : (
				<Text style={paragraph}>
					{editLabel
						? "Let me know if you have any questions about your files."
						: "Let me know if you need anything else, and feel free to leave any feedback once you've had a look."}
				</Text>
			)}
			<EmailSignoff
				closing="Cheers,"
				name={signoffName}
			/>
		</StudioEmailLayout>
	);
}

const section = { ...emailSection, margin: "0 0 20px" };

const contactParagraph = { ...paragraph, margin: "4px 0 12px" };

const editorNotesText = { ...paragraph, margin: "4px 0 12px", whiteSpace: "pre-line" as const };

const buttonWrapper = { ...emailButtonWrapper, margin: "28px 0" };

const link = { color: "#f5c400", fontWeight: "600" };
