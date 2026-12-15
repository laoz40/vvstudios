import { useState } from "react";
import { useQuery } from "convex/react";
import { api } from "#convex/_generated/api";
import { useMinuteClock } from "#/lib/use-minute-clock";
import { useMountEffect } from "#/lib/use-mount-effect";
import {
	DEFAULT_BOOKING_AVAILABILITY_SETTINGS,
	formatNoticeWindowLabel
} from "#/domain/booking/availability";
import { startOfToday } from "#/domain/time/studio-time";
import { startOfMonth } from "#studio/lib/bookingdatetime";
import { getAvailabilityPicker } from "#studio/features/booking-form/lib/availability-picker-machine";
import {
	getBookingTimeSelectionMessage,
	type BookingTimeSelectionMessage
} from "#studio/features/booking-form/lib/booking-form-model";
import {
	excludeBusyEvent,
	getBookableMonthKeys
} from "#studio/features/booking-form/lib/monthly-availability";
import {
	resetPackageSchedule,
	usePackageScheduleStore
} from "#studio/features/booking-form/lib/package-schedule-store";
import type {
	PackageData,
	PackageSession
} from "#studio/features/booking-form/lib/package-scheduling-types";
import type { AvailabilityPickerState } from "#studio/features/booking-form/hooks/useBookingCalendar";
import { usePackageCalendarBusyWindows } from "#studio/features/booking-form/hooks/usePackageCalendarBusyWindows";

export interface PackageSchedule {
	activeBooking: PackageSession | undefined;
	availability: AvailabilityPickerState;
	currentTimestamp: number;
	invalidateCalendarCache: () => void;
	leadTimeMinutes: number;
	noticeWindowLabel: string;
	timeSelectionMessage: BookingTimeSelectionMessage | null;
}

export function usePackageSchedule(packageData: PackageData, token: string): PackageSchedule {
	const settings = useQuery(api.booking.settings.get, {}) ?? DEFAULT_BOOKING_AVAILABILITY_SETTINGS;
	const modal = usePackageScheduleStore((state) => state.modal);
	const currentTimestamp = useMinuteClock();

	const [calendarMonth, setCalendarMonth] = useState(() =>
		startOfMonth(Temporal.Now.plainDateISO())
	);

	useMountEffect(() => resetPackageSchedule);

	const today = startOfToday(currentTimestamp);

	const lastBookableDate =
		packageData.expiresAt === undefined ? today : startOfToday(packageData.expiresAt);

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
