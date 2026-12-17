import { ok, safeTry } from "neverthrow";
import { isTimeSlotAvailable } from "#convex/sessions/lib/calendarTime";
import { checkSessionMeetsAvailabilitySettings } from "#convex/sessions/services/calendarTime";
import {
	didSessionTimingChange,
	sessionTimingAvailabilityResult,
	type ValidateSessionTimingEditArgs,
	type SessionSchedulingAvailabilityArgs
} from "#convex/sessions/lib/adminEdit";
import { getBusyWindows } from "#convex/googleCalendar/lib/googleCalendarAvailability";
import { tryGoogleCalendarAvailability } from "#convex/googleCalendar/lib/googleCalendarErrors";

function loadBusyWindowsForSessionTimingEdit(args: ValidateSessionTimingEditArgs) {
	return tryGoogleCalendarAvailability(() =>
		getBusyWindows({
			calendar: args.calendar,
			calendarIds: args.calendarIds,
			date: args.next.date,
			ignoredEvent: {
				calendarId: args.existing.googleCalendarId,
				eventId: args.existing.googleEventId
			},
			timeZone: args.timeZone
		}).then((busyWindows) =>
			isTimeSlotAvailable({
				busyWindows,
				date: args.next.date,
				duration: args.next.duration,
				eventBufferMinutes: args.settings.eventBufferMinutes,
				time: args.next.time,
				timeZone: args.timeZone
			})
		)
	);
}

function loadAvailableBusyWindowsForSessionTimingEdit(args: ValidateSessionTimingEditArgs) {
	return safeTry(async function* () {
		const availability = yield* loadBusyWindowsForSessionTimingEdit(args);

		return ok(yield* sessionTimingAvailabilityResult(availability));
	});
}

function validateChangedSessionTiming(args: ValidateSessionTimingEditArgs) {
	return safeTry(async function* () {
		if (!args.bypassAvailabilitySettings) {
			yield* checkSessionMeetsAvailabilitySettings({
				date: args.next.date,
				duration: args.next.duration,
				settings: args.settings,
				time: args.next.time,
				timeZone: args.timeZone
			});
		}

		return ok(yield* loadAvailableBusyWindowsForSessionTimingEdit(args));
	});
}

export function validateSessionTimingEdit(args: ValidateSessionTimingEditArgs) {
	return safeTry(async function* () {
		const timingChanged = didSessionTimingChange(args.existing, args.next);

		if (!timingChanged) return ok(null);

		return ok(yield* validateChangedSessionTiming(args));
	});
}

export function verifySessionCanBeScheduled(args: SessionSchedulingAvailabilityArgs) {
	const { session, settings, timeZone } = args;

	return safeTry(async function* () {
		const meetsSettings = yield* checkSessionMeetsAvailabilitySettings({
			date: session.date,
			duration: session.duration,
			settings,
			time: session.time,
			timeZone
		})
			.map(() => true)
			.orElse(() => ok(false));

		if (!meetsSettings) return ok(false);

		const busyWindows = yield* tryGoogleCalendarAvailability(() =>
			getBusyWindows({
				calendar: args.calendar,
				calendarIds: args.calendarIds,
				date: session.date,
				timeZone
			})
		);

		return ok(
			isTimeSlotAvailable({
				busyWindows,
				date: session.date,
				duration: session.duration,
				eventBufferMinutes: settings.eventBufferMinutes,
				time: session.time,
				timeZone
			})
		);
	});
}
