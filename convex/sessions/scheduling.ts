import { v } from "convex/values";
import { ok, safeTry } from "neverthrow";
import { tupleErr, tupleOk } from "#/lib/result";
import { internalMutation, internalQuery } from "#convex/_generated/server";
import {
	listActiveReservationBusyWindows,
	reserveSessionTime,
	unreserveSessionTime
} from "#convex/sessions/services/reservations";
import { bookingDetailsFieldsValidator } from "#convex/sessions/checkout";
import { bookingAddonsValidator } from "#convex/schema";
import {
	writeAdminSessionUpdateWithDriveSetup,
	patchClientSessionReschedule,
	resolveAdminSessionUpdate,
	schedulePackageAdjustmentAfterReschedule,
	validateClientSessionReschedule
} from "#convex/sessions/services/schedulingSave";

export const sessionReservationValidator = v.object({
	reservedAt: v.number(),
	sessionStartAt: v.number(),
	duration: v.string()
});

// Reserve a target before any Calendar write. The shared helper checks confirmed
// bookings and reservations from every session workflow in the same transaction.
export const reserveSessionReservation = internalMutation({
	args: {
		bookingId: v.id("bookings"),
		sessionStartAt: v.number(),
		duration: v.string(),
		eventBufferMinutes: v.number(),
		now: v.number()
	},
	handler: async (ctx, args) => (await reserveSessionTime(ctx, args)).match(tupleOk, tupleErr)
});

export const clearSessionReservation = internalMutation({
	args: { bookingId: v.id("bookings"), reservation: sessionReservationValidator },
	handler: async (ctx, args) =>
		(await unreserveSessionTime(ctx, args.bookingId, args.reservation)).match(tupleOk, tupleErr)
});

export const getActiveReservationBusyWindows = internalQuery({
	args: { now: v.number(), timeMin: v.string(), timeMax: v.string() },
	handler: (ctx, args) => listActiveReservationBusyWindows(ctx, args).match(tupleOk, tupleErr)
});

export const saveAdminSessionUpdate = internalMutation({
	args: {
		bookingId: v.id("bookings"),
		...bookingDetailsFieldsValidator,
		date: v.string(),
		time: v.string(),
		service: v.string(),
		googleCalendarId: v.optional(v.string()),
		googleEventId: v.optional(v.string()),
		confirmBooking: v.optional(v.boolean()),
		reservation: v.optional(sessionReservationValidator)
	},
	handler: (ctx, args) =>
		safeTry(async function* () {
			const resolved = yield* resolveAdminSessionUpdate(ctx, args);
			const session = yield* writeAdminSessionUpdateWithDriveSetup(ctx, args, resolved);

			return ok(session);
		}).match(tupleOk, tupleErr)
});

export const saveClientSessionReschedule = internalMutation({
	args: {
		bookingId: v.id("bookings"),
		date: v.string(),
		time: v.string(),
		service: v.optional(v.string()),
		addons: v.optional(bookingAddonsValidator),
		notes: v.optional(v.string()),
		sessionStartAt: v.number(),
		confirmBooking: v.optional(v.boolean()),
		googleCalendarId: v.optional(v.string()),
		googleEventId: v.optional(v.string()),
		packageId: v.optional(v.id("packages")),
		reservation: sessionReservationValidator
	},
	handler: (ctx, args) =>
		safeTry(async function* () {
			const validated = yield* validateClientSessionReschedule(ctx, args);
			yield* patchClientSessionReschedule(ctx, args, validated);
			const adjustment = yield* schedulePackageAdjustmentAfterReschedule(ctx, args);

			return ok(adjustment);
		}).match(tupleOk, tupleErr)
});
