import { err, ok } from "neverthrow";
import type { Doc, Id } from "#convex/_generated/dataModel";
import type { MutationCtx, QueryCtx } from "#convex/_generated/server";
import {
	DEFAULT_BOOKING_AVAILABILITY_SETTINGS,
	type BookingAvailabilitySettings
} from "#/domain/booking/availability";
import { parseScheduleTime, parseTimeToMinutes } from "#/domain/time/studio-time";
import { okOrThrow } from "#convex/shared/lib/result";

function getMainBookingSettingsRow(ctx: QueryCtx | MutationCtx) {
	return okOrThrow(
		ctx.db
			.query("bookingSettings")
			.withIndex("by_key", (query) => query.eq("key", "main"))
			.unique()
	);
}

export async function readBookingAvailabilitySettings(ctx: QueryCtx) {
	const result = await getMainBookingSettingsRow(ctx);

	return result.isOk() && result.value !== null
		? result.value
		: DEFAULT_BOOKING_AVAILABILITY_SETTINGS;
}

export function getBookingAvailabilitySettings(ctx: QueryCtx) {
	return getMainBookingSettingsRow(ctx).map(
		(settings) => settings ?? DEFAULT_BOOKING_AVAILABILITY_SETTINGS
	);
}

function isValidScheduleWindow(startTime: string, endTime: string) {
	if (!parseScheduleTime(startTime)) {
		return false;
	}

	if (!parseScheduleTime(endTime)) {
		return false;
	}

	// Treat 00:00 to 00:00 as a closed day instead of a zero-length opening.
	if (startTime === "00:00" && endTime === "00:00") {
		return true;
	}

	const startMinutes = parseTimeToMinutes(startTime);
	const endMinutes = parseTimeToMinutes(endTime);

	return startMinutes !== null && endMinutes !== null && startMinutes < endMinutes;
}

export function validateBookingSettings(settings: BookingAvailabilitySettings) {
	if (
		settings.weekSchedule.length !== 7 ||
		settings.leadTimeMinutes < 0 ||
		settings.eventBufferMinutes < 0 ||
		settings.maxDaysAhead < 1
	) {
		return err({ reason: "INVALID_BOOKING_SETTINGS" as const });
	}

	for (const schedule of Object.values(settings.weekSchedule)) {
		if (!isValidScheduleWindow(schedule.startTime, schedule.endTime)) {
			return err({ reason: "INVALID_BOOKING_SETTINGS" as const });
		}
	}

	return ok(settings);
}

export function lookupBookingAvailabilitySettingsRow(ctx: MutationCtx) {
	return getMainBookingSettingsRow(ctx);
}

interface BookingAvailabilitySettingsRowValue extends BookingAvailabilitySettings {
	key: "main";
	updatedAt: number;
	updatedBy: string;
}

export function patchBookingAvailabilitySettingsRow(
	ctx: MutationCtx,
	settingsRowId: Id<"bookingSettings">,
	value: BookingAvailabilitySettingsRowValue
) {
	return okOrThrow(ctx.db.patch("bookingSettings", settingsRowId, value).then(() => null));
}

export function insertBookingAvailabilitySettingsRow(
	ctx: MutationCtx,
	value: BookingAvailabilitySettingsRowValue
) {
	return okOrThrow(ctx.db.insert("bookingSettings", value).then(() => null));
}

export function buildBookingAvailabilitySettingsRowValue(
	settings: BookingAvailabilitySettings,
	updatedBy: string
): BookingAvailabilitySettingsRowValue {
	return { ...settings, key: "main" as const, updatedAt: Date.now(), updatedBy };
}

export function upsertBookingAvailabilitySettingsRow(
	ctx: MutationCtx,
	value: BookingAvailabilitySettingsRowValue,
	existing: Doc<"bookingSettings"> | null
) {
	return existing
		? patchBookingAvailabilitySettingsRow(ctx, existing._id, value)
		: insertBookingAvailabilitySettingsRow(ctx, value);
}
