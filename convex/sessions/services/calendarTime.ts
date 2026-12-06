import { ok, safeTry } from "neverthrow";
import {
	getUtcDateForZonedDateTime,
	parseDateValue,
	parseDurationMinutes,
	validateBookingDateRange,
	validateBookingDaySchedule,
	validateBookingLeadTime,
	type SessionAvailabilityArgs
} from "#convex/sessions/lib/calendarTime";

export function checkSessionMeetsAvailabilitySettings(args: SessionAvailabilityArgs) {
	return safeTry(function* () {
		const bookingDate = yield* parseDateValue(args.date);

		const daySchedule = yield* validateBookingDateRange(
			bookingDate,
			args.latestBookableDate,
			args.now,
			args.settings
		);

		const durationMinutes = yield* parseDurationMinutes(args.duration);
		yield* validateBookingDaySchedule(durationMinutes, args.time, daySchedule);

		const bookingStart = yield* getUtcDateForZonedDateTime(args.date, args.time, args.timeZone);

		return ok(
			yield* validateBookingLeadTime(bookingStart, args.now, args.settings.leadTimeMinutes)
		);
	});
}
