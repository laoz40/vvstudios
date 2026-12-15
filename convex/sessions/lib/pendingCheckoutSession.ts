import { err, ok, type Result, type ResultAsync } from "neverthrow";
import type { Doc, Id } from "#convex/_generated/dataModel";
import type { MutationCtx } from "#convex/_generated/server";
import type { BookingAddonQuantities } from "#/domain/booking/addon-quantities";
import type { BookingAddon } from "#/domain/booking/catalog";
import { normalizePhone } from "#/domain/booking/contact";
import { okOrThrow } from "#convex/shared/lib/result";
import { buildBookingSearchBlob } from "#convex/shared/lib/adminSearch/adminSearchBlob";
import type { SessionAvailabilityValidationError } from "#convex/sessions/lib/calendarTime";

export interface CreatePendingCheckoutSessionBase extends BookingAddonQuantities {
	name: string;
	phone: string;
	accountName: string;
	abn?: string;
	email: string;
	date: string;
	time: string;
	duration: string;
	service: string;
	addons: BookingAddon[];
}

export interface CreatePendingCheckoutSessionArgs extends CreatePendingCheckoutSessionBase {
	notes?: string;
}

export function findPendingPaymentBookingAtStartTime(
	ctx: MutationCtx,
	sessionStartAt: number
): ResultAsync<Doc<"bookings"> | null, never> {
	return okOrThrow(
		ctx.db
			.query("bookings")
			.withIndex("by_status_and_sessionStartAt", (query) =>
				query.eq("status", "pending_payment").eq("sessionStartAt", sessionStartAt)
			)
			.first()
	);
}

export interface PendingPaymentBookingInsertFields extends CreatePendingCheckoutSessionBase {
	phone: string;
	email: string;
	sessionStartAt: number;
	status: "pending_payment";
	pendingPaymentCreatedAt: number;
	archived: false;
	driveClientId: Id<"driveClients">;
	searchBlob: string;
}

export function buildPendingPaymentBookingFields(
	args: CreatePendingCheckoutSessionArgs,
	sessionStartAt: number,
	driveClientId: Id<"driveClients">
): PendingPaymentBookingInsertFields {
	const { notes, ...bookingArgs } = args;
	const email = args.email.trim().toLowerCase();
	const phone = normalizePhone(args.phone);

	return {
		...bookingArgs,
		phone,
		email,
		sessionStartAt,
		status: "pending_payment",
		pendingPaymentCreatedAt: Date.now(),
		archived: false,
		driveClientId,
		searchBlob: buildBookingSearchBlob({ ...bookingArgs, phone, email, notes })
	};
}

export function rejectPendingPaymentSlotConflict(
	pendingBooking: Doc<"bookings"> | null
): Result<null, SessionAvailabilityValidationError> {
	if (pendingBooking !== null) {
		return err({ reason: "BOOKING_TIME_UNAVAILABLE" as const });
	}

	return ok(null);
}
