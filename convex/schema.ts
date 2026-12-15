import { BOOKING_STATUSES } from "#/domain/booking/status";
import { PACKAGE_SIZES } from "#/domain/booking/price-constants";
import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import { drivePermissionValidator } from "#convex/shared/lib/driveValidators";
import { ADDON_OPTIONS, SERVICES } from "#/domain/booking/catalog";
import { QUANTITY_TRACKED_ADDONS } from "#/domain/booking/addon-quantities";
import { EDIT_IN_PROGRESS_STATUSES } from "#/domain/booking/edit-status";

const bookingAddonValidator = v.union(...ADDON_OPTIONS.map((addon) => v.literal(addon)));

export const bookingAddonsValidator = v.array(bookingAddonValidator);

const editInProgressStatusLiterals = EDIT_IN_PROGRESS_STATUSES.map((status) => v.literal(status));

export const editWorkStatusValidator = v.union(
	v.literal("not_started"),
	...editInProgressStatusLiterals
);

export const sessionEditStatusValidator = v.union(
	v.literal("to_edit"),
	...editInProgressStatusLiterals,
	v.literal("review"),
	v.literal("completed")
);

const bookingInvoiceLineItemsValidator = v.array(
	v.object({ amount: v.number(), description: v.string(), quantity: v.number(), rate: v.number() })
);

const driveFolderValidator = v.object({ id: v.string(), url: v.string() });

const clientDrivePermissionsStatusValidator = v.union(
	v.literal("ready"),
	v.literal("failed"),
	v.literal("skipped")
);

const assetsEmailStatusValidator = v.union(v.literal("sent"), v.literal("failed"));

const editorDrivePermissionsStatusValidator = v.union(
	v.literal("ready"),
	v.literal("failed"),
	v.literal("revoked")
);

const assignmentEmailStatusValidator = v.union(v.literal("sent"), v.literal("failed"));

const packageReminderTypeValidator = v.union(v.literal("payment"), v.literal("expiry"));

const packageReminderStateValidator = v.union(
	v.object({
		type: packageReminderTypeValidator,
		status: v.literal("claimed"),
		claimedAt: v.number()
	}),
	v.object({ type: packageReminderTypeValidator, status: v.literal("sent"), sentAt: v.number() }),
	v.object({
		type: packageReminderTypeValidator,
		status: v.literal("failed"),
		failureCode: v.string()
	})
);

const stripeInvoiceLineItemsValidator = v.array(
	v.object({ description: v.string(), amount: v.number() })
);

const revisionFeedbackRowValidator = v.object({
	timestamp: v.string(),
	note: v.string(),
	clipNumber: v.optional(v.string())
});

export default defineSchema({
	edits: defineTable({
		bookingId: v.id("bookings"),
		addOn: v.union(...QUANTITY_TRACKED_ADDONS.map((addOn) => v.literal(addOn))),
		// One-based position within the session's purchased quantity for this add-on.
		addOnItemNumber: v.number(),
		label: v.string(),
		status: v.union(
			editWorkStatusValidator,
			v.literal("review"),
			v.literal("revision_requested"),
			v.literal("sent")
		),
		deliveredAt: v.optional(v.number()),
		revisionWindowEndsAt: v.optional(v.number()),
		pendingEmail: v.optional(v.object({ id: v.string(), expiresAt: v.number() }))
	}).index("by_bookingId", ["bookingId"]),

	sessionFeedbackLinks: defineTable({
		bookingId: v.id("bookings"),
		token: v.string(),
		createdAt: v.number()
	})
		.index("by_bookingId", ["bookingId"])
		.index("by_token", ["token"]),

	revisionRounds: defineTable({
		bookingId: v.id("bookings"),
		editId: v.id("edits"),
		roundNumber: v.number(),
		billingKind: v.union(v.literal("free"), v.literal("paid")),
		status: v.union(v.literal("awaiting_payment"), v.literal("requested"), v.literal("delivered")),
		feedbackRows: v.array(revisionFeedbackRowValidator),
		requestedAt: v.number(),
		dueAt: v.optional(v.number()),
		deliveredAt: v.optional(v.number()),
		studioReviewRequestedAt: v.optional(v.number()),
		stripeCheckoutSessionId: v.optional(v.string()),
		notificationEmailStatus: v.optional(v.union(v.literal("sent"), v.literal("failed")))
	})
		.index("by_editId", ["editId"])
		.index("by_bookingId", ["bookingId"])
		.index("by_stripeCheckoutSessionId", ["stripeCheckoutSessionId"]),

	editorProfiles: defineTable({
		tokenIdentifier: v.string(),
		displayName: v.string(),
		email: v.string(),
		isActive: v.boolean(),
		canSendDeliverables: v.optional(v.boolean()),
		lastAssignedAt: v.union(v.number(), v.null()),
		totalEdits: v.number(),
		notes: v.optional(v.string())
	})
		.index("by_tokenIdentifier", ["tokenIdentifier"])
		.index("by_isActive", ["isActive"]),

	driveClients: defineTable({
		normalizedEmail: v.string(),
		displayName: v.string(),
		// Folder data is absent until the client's Google folder is created by Drive setup.
		folderId: v.optional(v.string()),
		folderUrl: v.optional(v.string()),
		assetsFolder: v.optional(driveFolderValidator),
		clientFolderPermission: v.optional(drivePermissionValidator),
		assetsClientPermission: v.optional(drivePermissionValidator),
		createdAt: v.number()
	}).index("by_normalizedEmail", ["normalizedEmail"]),

	driveClientEditorPermissions: defineTable({
		driveClientId: v.id("driveClients"),
		editorTokenIdentifier: v.string(),
		assetsPermission: drivePermissionValidator,
		createdAt: v.number(),
		updatedAt: v.number()
	})
		.index("by_driveClientId_and_editorTokenIdentifier", ["driveClientId", "editorTokenIdentifier"])
		.index("by_editorTokenIdentifier", ["editorTokenIdentifier"]),

	driveSessions: defineTable({
		bookingId: v.id("bookings"),
		driveClientId: v.id("driveClients"),
		packageSessionNumber: v.optional(v.number()),
		clientSessionNumber: v.optional(v.number()),
		packageFolder: v.optional(driveFolderValidator),
		sessionFolder: v.optional(driveFolderValidator),
		rawMediaFolder: v.optional(driveFolderValidator),
		deliverablesFolder: v.optional(driveFolderValidator),
		clientDrivePermissionsStatus: v.optional(clientDrivePermissionsStatusValidator),
		assetsEmailStatus: v.optional(assetsEmailStatusValidator),
		assetsEmailFolderId: v.optional(v.string()),
		assetsEmailClaimedAt: v.optional(v.number()),
		editorDrivePermissionsStatus: v.optional(editorDrivePermissionsStatusValidator),
		editorDrivePermissionsTokenIdentifier: v.optional(v.string()),
		editorSessionPermission: v.optional(drivePermissionValidator),
		editorDeliverablesPermission: v.optional(drivePermissionValidator),
		assignmentEmailStatus: v.optional(assignmentEmailStatusValidator),
		assignmentEmailTokenIdentifier: v.optional(v.string()),
		assignmentEmailClaimedAt: v.optional(v.number()),
		failedRemovalEditorTokenIdentifier: v.optional(v.string()),
		createdAt: v.number(),
		updatedAt: v.number()
	})
		.index("by_bookingId", ["bookingId"])
		.index("by_driveClientId", ["driveClientId"])
		.index("by_editorDrivePermissionsTokenIdentifier", ["editorDrivePermissionsTokenIdentifier"])
		.index("by_failedRemovalEditorTokenIdentifier", ["failedRemovalEditorTokenIdentifier"]),

	bookingSettings: defineTable({
		key: v.string(),
		leadTimeMinutes: v.number(),
		eventBufferMinutes: v.number(),
		maxDaysAhead: v.number(),
		weekSchedule: v.array(v.object({ startTime: v.string(), endTime: v.string() })),
		updatedAt: v.number(),
		updatedBy: v.optional(v.string())
	}).index("by_key", ["key"]),

	packageAdjustments: defineTable(
		v.union(
			v.object({
				outcome: v.literal("no_charge"),
				packageId: v.id("packages"),
				trigger: v.union(v.literal("all_sessions_completed"), v.literal("package_expired")),
				remotePodcastBookingIds: v.array(v.id("bookings")),
				quantity: v.literal(0),
				rate: v.number(),
				totalAmount: v.literal(0),
				createdAt: v.number()
			}),
			v.object({
				outcome: v.literal("invoice_required"),
				packageId: v.id("packages"),
				trigger: v.union(v.literal("all_sessions_completed"), v.literal("package_expired")),
				remotePodcastBookingIds: v.array(v.id("bookings")),
				quantity: v.number(),
				rate: v.number(),
				totalAmount: v.number(),
				invoiceNumber: v.string(),
				createdAt: v.number(),
				invoiceDueAt: v.number(),
				invoiceEmailStatus: v.union(v.literal("pending"), v.literal("sent"), v.literal("failed")),
				invoiceEmailClaimedAt: v.optional(v.number()),
				stripeInvoiceId: v.optional(v.string()),
				paymentStatus: v.union(v.literal("unpaid"), v.literal("paid")),
				paidAt: v.optional(v.number())
			})
		)
	)
		.index("by_packageId", ["packageId"])
		.index("by_stripeInvoiceId", ["stripeInvoiceId"]),

	stripeInvoices: defineTable({
		stripeInvoiceId: v.string(),
		kind: v.union(v.literal("booking"), v.literal("package"), v.literal("package_adjustment")),
		bookingId: v.optional(v.id("bookings")),
		packageId: v.optional(v.id("packages")),
		packageAdjustmentId: v.optional(v.id("packageAdjustments")),
		lineItems: stripeInvoiceLineItemsValidator,
		totalAmount: v.number(),
		paymentStatus: v.union(v.literal("unpaid"), v.literal("paid")),
		paidAt: v.optional(v.number()),
		createdAt: v.number(),
		requestId: v.optional(v.string()),
		createdBy: v.optional(v.string())
	})
		.index("by_stripeInvoiceId", ["stripeInvoiceId"])
		.index("by_bookingId", ["bookingId"])
		.index("by_packageId", ["packageId"])
		.index("by_packageAdjustmentId", ["packageAdjustmentId"])
		.index("by_requestId", ["requestId"]),

	customInvoices: defineTable({
		bookingId: v.id("bookings"),
		invoiceNumber: v.string(),
		dueDate: v.optional(v.string()),
		service: v.optional(v.string()),
		duration: v.optional(v.string()),
		addons: bookingAddonsValidator,
		essentialEditQuantity: v.optional(v.string()),
		completeEditQuantity: v.optional(v.string()),
		clipsPackageQuantity: v.optional(v.string()),
		handcraftedClipsQuantity: v.optional(v.string()),
		includeDepositLineItem: v.boolean(),
		customTotalDueAmount: v.optional(v.number()),
		createdAt: v.number(),
		createdBy: v.optional(v.string())
	}).index("by_bookingId", ["bookingId"]),

	bookingRescheduleLinks: defineTable({
		bookingId: v.id("bookings"),
		tokenHash: v.string(),
		status: v.union(v.literal("active"), v.literal("used"), v.literal("expired")),
		expiresAt: v.number(),
		usedAt: v.optional(v.number()),
		createdAt: v.number()
	})
		.index("by_tokenHash", ["tokenHash"])
		.index("by_bookingId_and_status", ["bookingId", "status"]),

	sessionMessageReads: defineTable({
		bookingId: v.id("bookings"),
		tokenIdentifier: v.string(),
		sequence: v.number(),
		isRead: v.boolean()
	}).index("by_bookingId_tokenIdentifier_sequence", ["bookingId", "tokenIdentifier", "sequence"]),
	sessionMessages: defineTable({
		bookingId: v.id("bookings"),
		sequence: v.number(),
		role: v.union(v.literal("client"), v.literal("admin"), v.literal("editor")),
		text: v.string(),
		author: v.union(
			v.object({ kind: v.literal("legacy") }),
			v.object({ kind: v.literal("client"), sentAt: v.number() }),
			v.object({
				kind: v.literal("staff"),
				tokenIdentifier: v.string(),
				name: v.string(),
				sentAt: v.number()
			})
		)
	})
		.index("by_bookingId_sequence", ["bookingId", "sequence"])
		.index("by_bookingId_role_sequence", ["bookingId", "role", "sequence"]),
	bookings: defineTable({
		// Customer/contact fields
		name: v.string(),
		phone: v.string(),
		accountName: v.string(),
		abn: v.optional(v.string()),
		email: v.string(),
		instagramHandle: v.optional(v.string()),

		// Scheduled session
		date: v.string(),
		time: v.string(),
		sessionStartAt: v.number(),

		// Session booking details
		duration: v.string(),
		service: v.string(),
		addons: bookingAddonsValidator,
		essentialEditQuantity: v.optional(v.string()),
		completeEditQuantity: v.optional(v.string()),
		clipsPackageQuantity: v.optional(v.string()),
		handcraftedClipsQuantity: v.optional(v.string()),
		notes: v.optional(v.string()),

		// Booking/payment lifecycle
		status: v.union(...BOOKING_STATUSES.map((status) => v.literal(status))),
		pendingPaymentCreatedAt: v.number(),
		paymentCompletedAt: v.optional(v.number()),
		receiptNumber: v.optional(v.string()),
		searchBlob: v.string(),
		bookingConfirmedAt: v.optional(v.number()),
		bookingFailureCode: v.optional(v.string()),

		archived: v.boolean(),
		bookingConfirmationClaimedAt: v.optional(v.number()),
		bookingConfirmationEventId: v.optional(v.string()),
		reservationCreatedAt: v.optional(v.number()),
		reservationSessionStartAt: v.optional(v.number()),
		reservationDuration: v.optional(v.string()),

		// Reminder email state
		reminderEmailClaimedAt: v.optional(v.number()),
		reminderEmailSentAt: v.optional(v.number()),
		reminderEmailFailureCode: v.optional(v.string()),

		// Editor assignment and internal editing instructions
		assignedEditorTokenIdentifier: v.optional(v.string()),
		// Editors update one status for the session or a separate status for each edit.
		editStatusScope: v.optional(v.union(v.literal("session"), v.literal("edit"))),
		editDeliveryMode: v.optional(v.literal("studio_review_only")),
		editorDueDate: v.optional(v.string()),
		assignedEditorDisplayName: v.optional(v.string()),
		adminNotes: v.optional(v.string()),
		editorNotes: v.optional(v.string()),
		deliverablesClientNotes: v.optional(v.string()),
		deliverablesDriveLink: v.optional(v.string()),

		// Drive client record created/reused at booking creation; its folder is created by setup later.
		driveClientId: v.optional(v.id("driveClients")),

		// Remaining balance/admin edit state
		paidRemainingBalance: v.optional(v.boolean()),
		remainingBalanceAmount: v.optional(v.number()),
		editStatus: v.optional(sessionEditStatusValidator),

		// Stripe data
		stripeSessionId: v.optional(v.string()),
		originalPaidAmount: v.optional(v.number()),
		stripePaymentIntentId: v.optional(v.string()),
		stripeCustomerId: v.optional(v.string()),

		// Google Calendar data
		googleEventId: v.optional(v.string()),
		googleCalendarId: v.optional(v.string()),

		// Package link, when this booking is one scheduled package session
		packageId: v.optional(v.id("packages")),

		// Admin-visible Drive setup failure state. A manual retry clears it after setup succeeds.
		driveSetupFailedAt: v.optional(v.number()),
		driveSetupFailureCode: v.optional(v.string())
	})
		.index("by_email", ["email"])
		.index("by_pendingPaymentCreatedAt", ["pendingPaymentCreatedAt"])
		.index("by_sessionStartAt", ["sessionStartAt"])
		.index("by_archived_and_sessionStartAt", ["archived", "sessionStartAt"])
		.index("by_archived_and_pendingPaymentCreatedAt", ["archived", "pendingPaymentCreatedAt"])
		.index("by_stripeSessionId", ["stripeSessionId"])
		.index("by_status_and_sessionStartAt", ["status", "sessionStartAt"])
		.index("by_status_and_reminderEmailSentAt_and_sessionStartAt", [
			"status",
			"reminderEmailSentAt",
			"sessionStartAt"
		])
		.index("by_status_and_pendingPaymentCreatedAt", ["status", "pendingPaymentCreatedAt"])
		.index("by_reservationCreatedAt", ["reservationCreatedAt"])
		.index("by_assignedEditorTokenIdentifier_and_driveClientId", [
			"assignedEditorTokenIdentifier",
			"driveClientId"
		])
		.index("by_driveClientId", ["driveClientId"])
		.index("by_packageId_and_status_and_sessionStartAt", ["packageId", "status", "sessionStartAt"])
		.index("by_receiptNumber", ["receiptNumber"])
		.index("by_phone", ["phone"])
		.index("by_abn", ["abn"])
		.searchIndex("search_admin_blob", { searchField: "searchBlob", filterFields: ["archived"] })
		.searchIndex("search_admin_name", { searchField: "name", filterFields: ["archived"] })
		.searchIndex("search_admin_account", { searchField: "accountName", filterFields: ["archived"] })
		.searchIndex("search_admin_ig", { searchField: "instagramHandle", filterFields: ["archived"] })
		.searchIndex("search_admin_editor", {
			searchField: "assignedEditorDisplayName",
			filterFields: ["archived"]
		}),

	packages: defineTable({
		// Customer/contact fields
		name: v.string(),
		phone: v.string(),
		accountName: v.string(),
		abn: v.optional(v.string()),
		email: v.string(),
		instagramHandle: v.optional(v.string()),

		// Package booking details
		duration: v.string(),
		addons: bookingAddonsValidator,
		essentialEditQuantity: v.optional(v.string()),
		completeEditQuantity: v.optional(v.string()),
		clipsPackageQuantity: v.optional(v.string()),
		handcraftedClipsQuantity: v.optional(v.string()),
		notes: v.optional(v.string()),
		packageSize: v.union(...PACKAGE_SIZES.map((size) => v.literal(size))),
		defaultSpace: v.optional(v.union(...SERVICES.map((service) => v.literal(service)))),

		// Package invoice amount snapshot
		singleSessionAmount: v.number(),
		packageSubtotalAmount: v.number(),
		discountPercent: v.number(),
		discountAmount: v.number(),
		totalDueAmount: v.number(),
		invoiceLineItems: v.optional(bookingInvoiceLineItemsValidator),

		// Package/payment lifecycle
		status: v.union(
			v.literal("pending_payment"),
			v.literal("paid"),
			v.literal("schedule_email_failed"),
			v.literal("abandoned"),
			v.literal("expired")
		),
		createdAt: v.number(),
		paidAt: v.optional(v.number()),
		expiresAt: v.optional(v.number()),
		archived: v.boolean(),

		// Receipt metadata (receipt number + email delivery status)
		receiptNumber: v.optional(v.string()),
		searchBlob: v.string(),
		receiptEmailStatus: v.optional(
			v.union(v.literal("pending"), v.literal("sent"), v.literal("failed"))
		),
		receiptEmailSentAt: v.optional(v.number()),
		receiptEmailFailureCode: v.optional(v.string()),
		lastReceiptEmailAttemptAt: v.optional(v.number()),

		// Reminder state for the package's current payment or expiry lifecycle stage
		packageReminderState: v.optional(packageReminderStateValidator),

		// Scheduling link
		scheduleTokenHash: v.optional(v.string()),
		scheduleLinkStatus: v.optional(
			v.union(v.literal("active"), v.literal("expired"), v.literal("disabled"))
		),

		packageCheckoutClaimedAt: v.optional(v.number()),

		// Stripe data
		stripeSessionId: v.optional(v.string()),
		originalPaidAmount: v.optional(v.number()),
		stripePaymentIntentId: v.optional(v.string()),
		stripeCustomerId: v.optional(v.string())
	})
		.index("by_status_and_expiresAt", ["status", "expiresAt"])
		.index("by_archived_and_createdAt", ["archived", "createdAt"])
		.index("by_createdAt", ["createdAt"])
		.index("by_scheduleTokenHash", ["scheduleTokenHash"])
		.index("by_stripeSessionId", ["stripeSessionId"])
		.index("by_receiptNumber", ["receiptNumber"])
		.index("by_email", ["email"])
		.index("by_phone", ["phone"])
		.index("by_abn", ["abn"])
		.searchIndex("search_admin_blob", { searchField: "searchBlob", filterFields: ["archived"] })
		.searchIndex("search_admin_name", { searchField: "name", filterFields: ["archived"] })
		.searchIndex("search_admin_account", { searchField: "accountName", filterFields: ["archived"] })
		.searchIndex("search_admin_ig", { searchField: "instagramHandle", filterFields: ["archived"] })
});
