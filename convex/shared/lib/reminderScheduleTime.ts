import { getTimeZoneDayRange, STUDIO_TIME_ZONE } from "#/domain/time/studio-time";

export const REMINDER_BATCH_SIZE = 50;

export const REMINDER_TIME_ZONE = STUDIO_TIME_ZONE;

export const getTomorrowTimeZoneDayRange = (date: Date, timeZone: string) =>
	getTimeZoneDayRange(date.getTime(), timeZone, 1);
