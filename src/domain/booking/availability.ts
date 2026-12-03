export interface BusyPeriod {
	calendarId?: string;
	end: string;
	endAt: number;
	eventId?: string;
	start: string;
	startAt: number;
}

export interface BusyDayWindow {
	busyPeriods: BusyPeriod[];
	date: string;
	label: string;
	timeZone: string;
}

export function overlapsBufferedBusyPeriod({
	startAt,
	endAt,
	busyPeriod,
	bufferMs
}: {
	startAt: number;
	endAt: number;
	busyPeriod: Pick<BusyPeriod, "startAt" | "endAt">;
	bufferMs: number;
}) {
	return startAt < busyPeriod.endAt + bufferMs && endAt > busyPeriod.startAt - bufferMs;
}
