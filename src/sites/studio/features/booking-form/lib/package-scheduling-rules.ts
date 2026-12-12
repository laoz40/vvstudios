import type {
	PackageData,
	PackageSession,
	PackageSessionDraft
} from "#studio/features/booking-form/lib/package-scheduling-types";

export function getPackageSchedulingProgressMessage(
	packageSize: number,
	scheduledSessionCount: number
) {
	const sessionsRemaining = packageSize - scheduledSessionCount;

	if (sessionsRemaining <= 0) {
		return "All sessions are scheduled. Your booking is complete.";
	}

	const sessionLabel = sessionsRemaining === 1 ? "session" : "sessions";

	return `Schedule ${sessionsRemaining} more ${sessionLabel} to complete your booking.`;
}

export type PackageScheduleRow =
	| { booking: PackageSession; key: string; status: "completed" | "upcoming" }
	| { booking: null; key: string; status: "dateRequired" };

export function getPackageScheduleRows(
	packageData: PackageData,
	currentTimestamp: number
): PackageScheduleRow[] {
	const dateRequiredSessions = Array.from(
		{ length: packageData.packageSize - packageData.sessions.length },
		(_, index) => ({ booking: null, key: `empty-${index}`, status: "dateRequired" as const })
	);

	const scheduledSessions = packageData.sessions
		.toSorted(
			(firstBooking, secondBooking) => firstBooking.sessionStartAt - secondBooking.sessionStartAt
		)
		.map((booking) => ({
			booking,
			key: booking._id,
			status:
				booking.sessionStartAt < currentTimestamp ? ("completed" as const) : ("upcoming" as const)
		}));

	return [...scheduledSessions, ...dateRequiredSessions];
}

export function isPackageSessionSaved(
	booking: PackageSession | undefined,
	draft: PackageSessionDraft
) {
	return (
		booking !== undefined &&
		booking.date === draft.date &&
		booking.time === draft.time &&
		booking.service === draft.service &&
		booking.notes === draft.notes &&
		booking.addons.includes("Remote Podcast") === draft.remotePodcast
	);
}
