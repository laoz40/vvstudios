import { type PackageSize } from "#/domain/booking/price-constants";
import { env } from "#convex/env";
import { createElement, type ReactElement } from "react";
import { render } from "@react-email/render";
import { getOwnerFirstName } from "#studio/emails/email-styles";
import { BOOKING_INVOICE_BUSINESS } from "#studio/features/booking-invoice/lib/constants";
import { DeliverablesReviewReadyEmail } from "#studio/emails/DeliverablesReviewReadyEmail";
import { HostBookingDetailsEmail } from "#studio/emails/HostBookingDetailsEmail";
import { hostBookingQuotes } from "#studio/emails/host-booking-quotes";
import { PackageExpiryReminderEmail } from "#studio/emails/PackageExpiryReminderEmail";
import { ReminderEmail } from "#studio/emails/ReminderEmail";
import { RescheduledBookingEmail } from "#studio/emails/RescheduledBookingEmail";
import { ClientAssetsEmail } from "#studio/emails/ClientAssetsEmail";
import {
	formatStaffReviewEditDescription,
	type DeliverablesRevisionInfo
} from "#/domain/revisions/rules";
import { DeliverablesEmail } from "#studio/emails/DeliverablesEmail";
import { EditorAssignmentEmail } from "#studio/emails/EditorAssignmentEmail";
import { SessionNotesEmail } from "#studio/emails/SessionNotesEmail";
import type { DeliverablesEmailVariant } from "#studio/emails/deliverables-constants";
import { formatBookingTimeRange, formatTimestampDateLong } from "#/domain/time/studio-time";
import { formatEditorEditDueEmailLabel, getEditorEditDueAt } from "#/domain/booking/editor-due";
import { formatDriveSessionMediaFolderName } from "#/domain/drive/folder-names";
import type { BookingAddonQuantities } from "#/domain/booking/addon-quantities";
import { pickBookingAddonQuantities } from "#/domain/booking/addon-quantities";
import { type BookingAddon } from "#/domain/booking/catalog";
import {
	formatSessionDateLong,
	formatSessionDateShort,
	formatSessionDateWithoutYear,
	formatCalendarEventDate
} from "#/domain/time/studio-time";
import { formatAddonsLine } from "#convex/shared/lib/email/emailSend";
import { okAsync } from "neverthrow";
import { tryPromise } from "#convex/shared/lib/result";
import { logError, type LogContext } from "#convex/shared/lib/logger";
import type { Id } from "#convex/_generated/dataModel";

export function renderEmailHtml(element: ReactElement, logContext: LogContext) {
	return tryPromise({
		try: () => render(element),
		catch: (cause) => {
			const failure = { reason: "EMAIL_RENDER_FAILED" as const };

			logError({ ...logContext, ...failure }, cause);

			return failure;
		}
	});
}

export function renderSessionNotesEmailHtml(args: {
	kind: "admin" | "editor";
	clientName: string;
	sessionDate: string;
	notes: string;
	idempotencyKey: string;
}) {
	return renderEmailHtml(
		createElement(SessionNotesEmail, {
			kind: args.kind,
			clientName: args.clientName,
			sessionDateLabel: formatSessionDateLong(args.sessionDate),
			notes: args.notes
		}),
		{ operation: "email.renderSessionNotes", kind: args.kind, notificationKey: args.idempotencyKey }
	);
}

interface SendBookingReminderEmailBase extends BookingAddonQuantities {
	bookingId: Id<"bookings">;
	name: string;
	email: string;
	startDateTime: string;
	time: string;
	timeZone: string;
	rescheduleUrl?: string;
	isPackageSession?: boolean;
	service: string;
	duration: string;
	addons: BookingAddon[];
}

export interface SendBookingReminderEmailForBookingArgs extends SendBookingReminderEmailBase {
	date: string;
}

interface SessionHostRescheduleDetails {
	originalDate: string;
	originalTime: string;
}

export interface SendBookingRescheduledCustomerEmailArgs extends BookingAddonQuantities {
	bookingId: Id<"bookings">;
	addons: BookingAddon[];
	date: string;
	duration: string;
	email: string;
	name: string;
	originalDate: string;
	originalTime: string;
	rescheduleUrl?: string;
	service: string;
	time: string;
}

export interface SendSessionHostDetailsEmailArgs extends BookingAddonQuantities {
	bookingId: Id<"bookings">;
	invoiceNumber: string;
	name: string;
	email: string;
	phone: string;
	accountName: string;
	abn?: string;
	date: string;
	time: string;
	service: string;
	duration: string;
	addons: BookingAddon[];
	notes?: string;
	reschedule?: SessionHostRescheduleDetails;
}

export interface SendPackageHostDetailsEmailArgs extends BookingAddonQuantities {
	packageId: Id<"packages">;
	invoiceNumber: string;
	name: string;
	email: string;
	phone: string;
	accountName: string;
	abn?: string;
	duration: string;
	addons: BookingAddon[];
	notes?: string;
	packageSize: PackageSize;
	invoiceDueAt: number;
}

export interface SendDeliverablesReviewReadyHostEmailArgs {
	clientName: string;
	deliverablesFolderUrl?: string;
	editLabel?: string;
	editorName: string;
	editorNotes?: string;
	idempotencyKey?: string;
	revisionRoundNumbers?: number[];
	sessionDate: string;
}

export interface SendPackageExpiryReminderEmailArgs {
	packageId: Id<"packages">;
	email: string;
	expiresAt: number;
	name: string;
	remainingSessions: number;
}

export interface SendClientAssetsEmailArgs {
	bookingId: Id<"bookings">;
	assetsUrl: string;
	name: string;
}

export interface SendEditorAssignmentEmailArgs {
	bookingId: Id<"bookings">;
	editorName: string;
	sessionName: string;
	sessionStartAt: number;
	editorDueDate?: string;
}

export interface SendSessionDeliverablesEmailArgs {
	bookingId: Id<"bookings">;
	date: string;
	driveLink: string;
	editLabel?: string;
	editorNotes?: string;
	emailVariant: DeliverablesEmailVariant;
	idempotencyKey?: string;
	isRevision?: boolean;
	name: string;
	revisionInfo?: DeliverablesRevisionInfo;
}

const ownerFirstName = getOwnerFirstName(BOOKING_INVOICE_BUSINESS.ownerName);

export function renderSessionHostDetailsEmailHtml(args: SendSessionHostDetailsEmailArgs) {
	const addonsLine = formatAddonsLine({ addons: args.addons, ...pickBookingAddonQuantities(args) });

	const bookingDetails = {
		quoteIndex: Math.floor(Math.random() * hostBookingQuotes.length),
		invoiceNumber: args.invoiceNumber,
		name: args.name,
		email: args.email,
		phone: args.phone,
		accountName: args.accountName,
		abn: args.abn,
		date: formatSessionDateLong(args.date),
		time: formatBookingTimeRange(args.time, args.duration),
		service: args.service,
		duration: args.duration,
		addonsLine,
		notes: args.notes
	};

	const emailElement = args.reschedule
		? createElement(HostBookingDetailsEmail, {
				...bookingDetails,
				kind: "rescheduled",
				originalDate: formatSessionDateLong(args.reschedule.originalDate),
				originalTime: formatBookingTimeRange(args.reschedule.originalTime, args.duration)
			})
		: createElement(HostBookingDetailsEmail, bookingDetails);

	return renderEmailHtml(emailElement, {
		operation: "email.renderSessionHostDetails",
		bookingId: args.bookingId,
		invoiceNumber: args.invoiceNumber
	});
}

export function renderPackageHostDetailsEmailHtml(args: SendPackageHostDetailsEmailArgs) {
	return renderEmailHtml(
		createElement(HostBookingDetailsEmail, {
			quoteIndex: Math.floor(Math.random() * hostBookingQuotes.length),
			kind: "package",
			invoiceNumber: args.invoiceNumber,
			name: args.name,
			email: args.email,
			phone: args.phone,
			accountName: args.accountName,
			abn: args.abn,
			duration: args.duration,
			addonsLine: formatAddonsLine({ addons: args.addons, ...pickBookingAddonQuantities(args) }),
			notes: args.notes,
			packageSize: args.packageSize,
			invoiceDueAtLabel: formatTimestampDateLong(
				args.invoiceDueAt,
				env.GOOGLE_CALENDAR_TIMEZONE,
				"long"
			)
		}),
		{
			operation: "email.renderPackageHostDetails",
			packageId: args.packageId,
			invoiceNumber: args.invoiceNumber
		}
	);
}

export function renderDeliverablesReviewReadyHostEmailHtml(
	args: SendDeliverablesReviewReadyHostEmailArgs,
	recipients: string[]
) {
	if (recipients.length === 0) {
		return okAsync(null);
	}

	const sessionDateLabel = formatSessionDateLong(args.sessionDate);

	return renderEmailHtml(
		createElement(DeliverablesReviewReadyEmail, {
			...(args.editLabel === undefined
				? ({
						kind: "session",
						quoteIndex: Math.floor(Math.random() * hostBookingQuotes.length)
					} as const)
				: ({
						kind: "edit",
						editLabel: args.editLabel,
						revisionRoundNumbers: args.revisionRoundNumbers
					} as const)),
			clientName: args.clientName,
			deliverablesFolderUrl: args.deliverablesFolderUrl,
			editorName: args.editorName,
			editorNotes: args.editorNotes?.trim() || undefined,
			sessionDateLabel
		}),
		{
			operation: "email.renderDeliverablesReviewReady",
			notificationKey: args.idempotencyKey,
			clientName: args.clientName
		}
	).map((html) => ({ html, recipients }));
}

export function renderBookingRescheduledCustomerEmailHtml(
	args: SendBookingRescheduledCustomerEmailArgs
) {
	const addonsLine = formatAddonsLine({ addons: args.addons, ...pickBookingAddonQuantities(args) });

	return renderEmailHtml(
		createElement(RescheduledBookingEmail, {
			addonsLine,
			bookingDate: formatSessionDateLong(args.date),
			bookingTime: formatBookingTimeRange(args.time, args.duration),
			duration: args.duration,
			name: args.name,
			originalBookingDate: formatSessionDateLong(args.originalDate),
			originalBookingTime: formatBookingTimeRange(args.originalTime, args.duration),
			rescheduleUrl: args.rescheduleUrl,
			service: args.service,
			signoffName: ownerFirstName
		}),
		{ operation: "email.renderBookingRescheduledCustomer", bookingId: args.bookingId }
	);
}

export function renderPackageExpiryReminderEmailHtml(args: SendPackageExpiryReminderEmailArgs) {
	return renderEmailHtml(
		createElement(PackageExpiryReminderEmail, {
			expiresAtLabel: formatTimestampDateLong(args.expiresAt, env.GOOGLE_CALENDAR_TIMEZONE, "long"),
			name: args.name,
			remainingSessions: args.remainingSessions,
			signoffName: ownerFirstName
		}),
		{ operation: "email.renderPackageExpiryReminder", packageId: args.packageId }
	);
}

export function renderSessionReminderEmailHtml(args: SendBookingReminderEmailBase) {
	const {
		name,
		startDateTime,
		time,
		timeZone,
		service,
		duration,
		addons,
		isPackageSession,
		rescheduleUrl,
		...addonQuantities
	} = args;

	const addonsLine = formatAddonsLine({ addons, ...pickBookingAddonQuantities(addonQuantities) });
	const bookingDate = formatCalendarEventDate(startDateTime, timeZone);
	const bookingTime = formatBookingTimeRange(time, duration);

	return renderEmailHtml(
		createElement(ReminderEmail, {
			addonsLine,
			bookingDate,
			bookingTime,
			duration,
			name,
			service,
			rescheduleUrl,
			isPackageSession,
			signoffName: ownerFirstName
		}),
		{ operation: "email.renderSessionReminder", bookingId: args.bookingId }
	);
}

export function renderClientAssetsEmailHtml(args: SendClientAssetsEmailArgs) {
	return renderEmailHtml(
		createElement(ClientAssetsEmail, {
			assetsUrl: args.assetsUrl,
			name: args.name,
			signoffName: ownerFirstName
		}),
		{ operation: "email.renderClientAssets", bookingId: args.bookingId }
	);
}

export function renderEditorAssignmentEmailHtml(args: SendEditorAssignmentEmailArgs) {
	const sessionDate = formatTimestampDateLong(
		args.sessionStartAt,
		env.GOOGLE_CALENDAR_TIMEZONE,
		"long"
	);

	const dueDateLabel = formatEditorEditDueEmailLabel(
		getEditorEditDueAt(args.sessionStartAt, args.editorDueDate)
	);

	return renderEmailHtml(
		createElement(EditorAssignmentEmail, {
			clientName: args.sessionName,
			deliverablesFolderName: formatDriveSessionMediaFolderName(
				"Deliverables",
				args.sessionStartAt
			),
			dueDateLabel,
			editorName: args.editorName,
			rawMediaFolderName: formatDriveSessionMediaFolderName("Raw Media", args.sessionStartAt),
			sessionDateLabel: sessionDate,
			signoffName: ownerFirstName
		}),
		{ operation: "email.renderEditorAssignment", bookingId: args.bookingId }
	);
}

export function renderSessionDeliverablesEmailHtml(args: SendSessionDeliverablesEmailArgs) {
	return renderEmailHtml(
		createElement(DeliverablesEmail, {
			bookingDate: formatSessionDateWithoutYear(args.date),
			driveLink: args.driveLink,
			editLabel: args.editLabel,
			editorNotes: args.editorNotes?.trim() || undefined,
			emailVariant: args.emailVariant,
			isRevision: args.isRevision,
			name: args.name,
			revisionInfo: args.revisionInfo,
			signoffName: ownerFirstName
		}),
		{ operation: "email.renderSessionDeliverables", bookingId: args.bookingId }
	);
}

export function sessionHostDetailsEmailSubject(args: SendSessionHostDetailsEmailArgs) {
	const subjectPrefix = args.reschedule ? "Studio Booking Rescheduled" : "New Studio Booking";

	return `${subjectPrefix} - ${args.name} - ${formatSessionDateShort(args.date)}`;
}

export function packageHostDetailsEmailSubject(args: SendPackageHostDetailsEmailArgs) {
	return `New Package Booking Request - ${args.name} - ${args.packageSize} Pack`;
}

export function deliverablesReviewReadyHostEmailSubject(
	args: SendDeliverablesReviewReadyHostEmailArgs
) {
	const editDescription =
		formatStaffReviewEditDescription(args.editLabel, args.revisionRoundNumbers) ?? "Deliverables";

	return `${editDescription} ready for review - ${args.clientName} - ${formatSessionDateShort(args.sessionDate)}`;
}

export function bookingRescheduledCustomerEmailSubject(args: { date: string }) {
	return `Your Studio Booking Has Been Rescheduled - ${formatSessionDateShort(args.date)}`;
}

export function packageExpiryReminderEmailSubject(args: { expiresAt: number }) {
	return `Reminder: Schedule Your Remaining Package Sessions. Expires ${formatTimestampDateLong(args.expiresAt, env.GOOGLE_CALENDAR_TIMEZONE)}`;
}

export function sessionReminderEmailSubject(args: { date: string }) {
	return `Reminder: Your Studio Session Tomorrow - ${formatSessionDateShort(args.date)}`;
}
