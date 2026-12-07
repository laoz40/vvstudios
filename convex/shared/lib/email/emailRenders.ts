import { type PackageSize } from "#/domain/booking/price-constants";
import { env } from "#convex/env";
import { createElement } from "react";
import { render } from "@react-email/render";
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
import { formatDriveSessionMediaFolderName } from "#/domain/drive/folder-names";
import { formatEditorEditDueEmailLabel, getEditorEditDueAt } from "#/domain/booking/editor-due";
import type { BookingAddonQuantitiesArgs } from "#convex/booking/lib/addonQuantities";
import { pickBookingAddonQuantities } from "#/domain/booking/addon-quantities";
import { type BookingAddon } from "#/domain/booking/catalog";
import { formatAddonsLine } from "#convex/shared/lib/email/emailSend";
import {
	formatBookingTimeRange,
	formatCalendarEventDate,
	formatSessionDateLong,
	formatSessionDateShort,
	formatSessionDateWithoutYear,
	formatTimestampDateLong
} from "#/domain/time/studio-time";
import { okAsync } from "neverthrow";
import { tryPromise } from "#convex/shared/lib/result";
import { logError } from "#convex/shared/lib/logger";
import type { Id } from "#convex/_generated/dataModel";

export function renderSessionNotesEmailHtml(args: {
	kind: "admin" | "editor";
	clientName: string;
	sessionDate: string;
	notes: string;
	idempotencyKey: string;
}) {
	return tryPromise({
		try: () =>
			render(
				createElement(SessionNotesEmail, {
					kind: args.kind,
					clientName: args.clientName,
					sessionDateLabel: formatSessionDateLong(args.sessionDate),
					notes: args.notes
				})
			),
		catch: (cause) => {
			const failure = { reason: "EMAIL_RENDER_FAILED" } as const;
			logError(
				{
					...failure,
					operation: "email.renderSessionNotes",
					kind: args.kind,
					notificationKey: args.idempotencyKey
				},
				cause
			);

			return failure;
		}
	});
}

type SendBookingReminderEmailForBookingArgs = {
	bookingId: Id<"bookings">;
	name: string;
	email: string;
	date: string;
	startDateTime: string;
	time: string;
	timeZone: string;
	rescheduleUrl?: string;
	isPackageSession?: boolean;
	service: string;
	duration: string;
	addons: BookingAddon[];
} & BookingAddonQuantitiesArgs;

interface SessionHostRescheduleDetails {
	originalDate: string;
	originalTime: string;
}

export type SendBookingRescheduledCustomerEmailArgs = {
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
} & BookingAddonQuantitiesArgs;

export type SendSessionHostDetailsEmailArgs = {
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
} & BookingAddonQuantitiesArgs;

export type SendPackageHostDetailsEmailArgs = {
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
} & BookingAddonQuantitiesArgs;

export type SendDeliverablesReviewReadyHostEmailArgs = {
	clientName: string;
	deliverablesFolderUrl?: string;
	editLabel?: string;
	editorName: string;
	editorNotes?: string;
	idempotencyKey?: string;
	revisionRoundNumbers?: number[];
	sessionDate: string;
};

export type SendPackageExpiryReminderEmailArgs = {
	packageId: Id<"packages">;
	email: string;
	expiresAt: number;
	name: string;
	remainingSessions: number;
};

export type SendClientAssetsEmailArgs = {
	bookingId: Id<"bookings">;
	assetsUrl: string;
	name: string;
};

export type SendEditorAssignmentEmailArgs = {
	bookingId: Id<"bookings">;
	editorName: string;
	sessionName: string;
	sessionStartAt: number;
	editorDueDate?: string;
};

export type SendSessionDeliverablesEmailArgs = {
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
};

function signoffName() {
	return BOOKING_INVOICE_BUSINESS.ownerName.split(" ")[0] ?? BOOKING_INVOICE_BUSINESS.ownerName;
}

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

	return tryPromise({
		try: () => render(emailElement),
		catch: (cause) => {
			const failure = { reason: "EMAIL_RENDER_FAILED" } as const;
			logError(
				{
					...failure,
					operation: "email.renderSessionHostDetails",
					bookingId: args.bookingId,
					invoiceNumber: args.invoiceNumber
				},
				cause
			);

			return failure;
		}
	});
}

export function renderPackageHostDetailsEmailHtml(args: SendPackageHostDetailsEmailArgs) {
	return tryPromise({
		try: () =>
			render(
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
					addonsLine: formatAddonsLine({
						addons: args.addons,
						...pickBookingAddonQuantities(args)
					}),
					notes: args.notes,
					packageSize: args.packageSize,
					invoiceDueAtLabel: formatTimestampDateLong(
						args.invoiceDueAt,
						env.GOOGLE_CALENDAR_TIMEZONE,
						"long"
					)
				})
			),
		catch: (cause) => {
			const failure = { reason: "EMAIL_RENDER_FAILED" } as const;
			logError(
				{
					...failure,
					operation: "email.renderPackageHostDetails",
					packageId: args.packageId,
					invoiceNumber: args.invoiceNumber
				},
				cause
			);

			return failure;
		}
	});
}

export function renderDeliverablesReviewReadyHostEmailHtml(
	args: SendDeliverablesReviewReadyHostEmailArgs,
	recipients: string[]
) {
	if (recipients.length === 0) {
		return okAsync(null);
	}

	const sessionDateLabel = formatSessionDateLong(args.sessionDate);

	return tryPromise({
		try: () =>
			render(
				createElement(
					DeliverablesReviewReadyEmail,
					args.editLabel !== undefined
						? {
								kind: "edit",
								clientName: args.clientName,
								deliverablesFolderUrl: args.deliverablesFolderUrl,
								editLabel: args.editLabel,
								editorName: args.editorName,
								editorNotes: args.editorNotes?.trim() || undefined,
								revisionRoundNumbers: args.revisionRoundNumbers,
								sessionDateLabel
							}
						: {
								kind: "session",
								quoteIndex: Math.floor(Math.random() * hostBookingQuotes.length),
								clientName: args.clientName,
								deliverablesFolderUrl: args.deliverablesFolderUrl,
								editorName: args.editorName,
								editorNotes: args.editorNotes?.trim() || undefined,
								sessionDateLabel
							}
				)
			).then((html) => ({ html, recipients })),
		catch: (cause) => {
			const failure = { reason: "EMAIL_RENDER_FAILED" } as const;
			logError(
				{
					...failure,
					operation: "email.renderDeliverablesReviewReady",
					notificationKey: args.idempotencyKey,
					clientName: args.clientName
				},
				cause
			);

			return failure;
		}
	});
}

export function renderBookingRescheduledCustomerEmailHtml(
	args: SendBookingRescheduledCustomerEmailArgs
) {
	const addonsLine = formatAddonsLine({ addons: args.addons, ...pickBookingAddonQuantities(args) });

	return tryPromise({
		try: () =>
			render(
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
					signoffName: signoffName()
				})
			),
		catch: (cause) => {
			const failure = { reason: "EMAIL_RENDER_FAILED" } as const;
			logError(
				{
					...failure,
					operation: "email.renderBookingRescheduledCustomer",
					bookingId: args.bookingId
				},
				cause
			);

			return failure;
		}
	});
}

export function renderPackageExpiryReminderEmailHtml(args: SendPackageExpiryReminderEmailArgs) {
	return tryPromise({
		try: () =>
			render(
				createElement(PackageExpiryReminderEmail, {
					expiresAtLabel: formatTimestampDateLong(
						args.expiresAt,
						env.GOOGLE_CALENDAR_TIMEZONE,
						"long"
					),
					name: args.name,
					remainingSessions: args.remainingSessions,
					signoffName: signoffName()
				})
			),
		catch: (cause) => {
			const failure = { reason: "EMAIL_RENDER_FAILED" } as const;
			logError(
				{ ...failure, operation: "email.renderPackageExpiryReminder", packageId: args.packageId },
				cause
			);

			return failure;
		}
	});
}

export function renderSessionReminderEmailHtml(args: SendBookingReminderEmailForBookingArgs) {
	const {
		name,
		date: _date,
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

	return tryPromise({
		try: () =>
			render(
				createElement(ReminderEmail, {
					addonsLine,
					bookingDate,
					bookingTime,
					duration,
					name,
					service,
					rescheduleUrl,
					isPackageSession,
					signoffName: signoffName()
				})
			),
		catch: (cause) => {
			const failure = { reason: "EMAIL_RENDER_FAILED" } as const;
			logError(
				{ ...failure, operation: "email.renderSessionReminder", bookingId: args.bookingId },
				cause
			);

			return failure;
		}
	});
}

export function renderClientAssetsEmailHtml(args: SendClientAssetsEmailArgs) {
	return tryPromise({
		try: () =>
			render(
				createElement(ClientAssetsEmail, {
					assetsUrl: args.assetsUrl,
					name: args.name,
					signoffName: signoffName()
				})
			),
		catch: (cause) => {
			const failure = { reason: "EMAIL_RENDER_FAILED" } as const;
			logError(
				{ ...failure, operation: "email.renderClientAssets", bookingId: args.bookingId },
				cause
			);

			return failure;
		}
	});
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

	return tryPromise({
		try: () =>
			render(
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
					signoffName: signoffName()
				})
			),
		catch: (cause) => {
			const failure = { reason: "EMAIL_RENDER_FAILED" } as const;
			logError(
				{ ...failure, operation: "email.renderEditorAssignment", bookingId: args.bookingId },
				cause
			);

			return failure;
		}
	});
}

export function renderSessionDeliverablesEmailHtml(args: SendSessionDeliverablesEmailArgs) {
	return tryPromise({
		try: () =>
			render(
				createElement(DeliverablesEmail, {
					bookingDate: formatSessionDateWithoutYear(args.date),
					driveLink: args.driveLink,
					editLabel: args.editLabel,
					editorNotes: args.editorNotes?.trim() || undefined,
					emailVariant: args.emailVariant,
					isRevision: args.isRevision,
					name: args.name,
					revisionInfo: args.revisionInfo,
					signoffName: signoffName()
				})
			),
		catch: (cause) => {
			const failure = { reason: "EMAIL_RENDER_FAILED" } as const;
			logError(
				{ ...failure, operation: "email.renderSessionDeliverables", bookingId: args.bookingId },
				cause
			);

			return failure;
		}
	});
}

export function sessionHostDetailsEmailSubject(args: SendSessionHostDetailsEmailArgs) {
	const subjectPrefix = args.reschedule ? "Studio Booking Rescheduled" : "New Studio Booking";

	return `${subjectPrefix} - ${args.name} - ${formatSessionDateShort(args.date)}`;
}

export function packageHostDetailsEmailSubject(args: SendPackageHostDetailsEmailArgs) {
	return `New Package Booking Request - ${args.name} - ${args.packageSize} Pack`;
}

export function deliverablesReviewReadyHostEmailSubject(
	args: SendDeliverablesReviewReadyHostEmailArgs & { sessionDate: string }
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
