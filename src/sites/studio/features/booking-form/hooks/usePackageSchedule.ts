import { useState } from "react";
import { useQuery } from "convex/react";
import { api } from "#convex/_generated/api";
import { useMinuteClock } from "#/lib/use-minute-clock";
import { useMountEffect } from "#/lib/use-mount-effect";
import {
	DEFAULT_BOOKING_AVAILABILITY_SETTINGS,
	formatNoticeWindowLabel
} from "#/domain/booking/availability";
import { formatDateValue, parseDateValue, startOfToday } from "#/domain/time/studio-time";
import { startOfMonth } from "#studio/lib/bookingdatetime";
import { getAvailabilityPicker } from "#studio/features/booking-form/lib/availability-picker-machine";
import { getBookingTimeSelectionMessage } from "#studio/features/booking-form/lib/booking-form-model";
import {
	excludeBusyEvent,
	getBookableMonthKeys
} from "#studio/features/booking-form/lib/monthly-availability";
import {
	resetPackageSchedule,
	usePackageScheduleStore
} from "#studio/features/booking-form/lib/package-schedule-store";
import type { PackageData } from "#studio/features/booking-form/lib/package-scheduling-types";
import { usePackageCalendarBusyWindows } from "#studio/features/booking-form/hooks/usePackageCalendarBusyWindows";

export function usePackageSchedule(packageData: PackageData, token: string) {
	const settings = useQuery(api.booking.settings.get, {}) ?? DEFAULT_BOOKING_AVAILABILITY_SETTINGS;
	const modal = usePackageScheduleStore((state) => state.modal);
	const currentTimestamp = useMinuteClock();
	const [calendarMonth, setCalendarMonth] = useState(() => startOfMonth(new Date()));

	useMountEffect(() => resetPackageSchedule);

	const today = startOfToday(new Date(currentTimestamp));

	const lastBookableDate =
		packageData.expiresAt === undefined
			? today
			: (parseDateValue(formatDateValue(new Date(packageData.expiresAt))) ?? today);

	const bookableMonthKeys = getBookableMonthKeys(today, lastBookableDate);
	const calendar = usePackageCalendarBusyWindows({ bookableMonthKeys, token });
	const draft = modal.kind === "editor" ? modal.draft : null;

	const activeBooking =
		modal.kind === "editor"
			? packageData.sessions.find((booking) => booking._id === modal.sessionKey)
			: undefined;

	const windows = excludeBusyEvent(calendar.busyWindowsByMonth, activeBooking?.googleEventId);

	const picker = getAvailabilityPicker({
		availability: { kind: "ready", windows },
		calendar: {
			month: calendarMonth,
			dateRange: { currentTimestamp, lastBookableDate, settings, today }
		},
		selection: { date: draft?.date ?? "", time: draft?.time ?? "", duration: packageData.duration }
	});

	return {
		activeBooking,
		currentTimestamp,
		leadTimeMinutes: settings.leadTimeMinutes,
		noticeWindowLabel: formatNoticeWindowLabel(settings.leadTimeMinutes),
		invalidateCalendarCache: calendar.invalidateCalendarCache,
		availability: {
			...picker,
			calendarMonth,
			setCalendarMonth,
			availabilityError: calendar.calendarLoadError,
			isLoadingMonthAvailability: calendar.isLoadingCalendar,
			isSelectedDateInPast: false
		},
		timeSelectionMessage: getBookingTimeSelectionMessage({
			hasDate: Boolean(draft?.date),
			hasDuration: true,
			isViewingSelectedMonth: picker.isViewingSelectedMonth
		})
	};
}
