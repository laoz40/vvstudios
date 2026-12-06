import { ok, ResultAsync, safeTry } from "neverthrow";
import type { Doc, Id } from "#convex/_generated/dataModel";
import {
	availableFolderNumberAtIndex,
	clientRequestForSessionFolderPlan,
	chooseSessionFolderNumber,
	formatSessionFolderDisplayName,
	loadDriveClientIfRequested,
	loadPackageBookingsIfRequested,
	loadSessionRowsForScheduledBookings,
	loadStandaloneBookingsIfClientExists,
	packageIdForSessionFolderPlan,
	resolveBookingDriveClientIdIfRequested,
	savedClientNumbers,
	savedPackageNumbers,
	scheduledSessionIndex,
	sessionFolderNumberPlan,
	sortScheduledSessions,
	type DriveFolderNumberCtx,
	type SessionFolderNumberPlan
} from "#convex/drive/lib/sessionFolderNumbers";

function computePackageFolderNumber(ctx: DriveFolderNumberCtx, plan: SessionFolderNumberPlan) {
	return safeTry(async function* () {
		const bookings = yield* loadPackageBookingsIfRequested(
			ctx,
			packageIdForSessionFolderPlan(plan)
		);

		return ok(yield* computeAvailablePackageNumber(ctx, plan, bookings));
	});
}

function loadClientStandaloneBookings(
	ctx: DriveFolderNumberCtx,
	driveClientId: Id<"driveClients"> | undefined
) {
	return safeTry(async function* () {
		const client = yield* loadDriveClientIfRequested(ctx, driveClientId);
		const bookings = yield* loadStandaloneBookingsIfClientExists(ctx, driveClientId, client);

		return ok(bookings);
	});
}

function computeAvailablePackageNumber(
	ctx: DriveFolderNumberCtx,
	plan: SessionFolderNumberPlan,
	allPackageBookings: Doc<"bookings">[]
) {
	const index = scheduledSessionIndex(sortScheduledSessions(allPackageBookings), plan.booking);

	return safeTry(async function* () {
		const rows = yield* loadSessionRowsForScheduledBookings(ctx, allPackageBookings, index);

		return ok(availableFolderNumberAtIndex(index, savedPackageNumbers(rows)));
	});
}

function computeAvailableClientNumber(
	ctx: DriveFolderNumberCtx,
	plan: SessionFolderNumberPlan,
	allStandaloneBookings: Doc<"bookings">[]
) {
	const index = scheduledSessionIndex(sortScheduledSessions(allStandaloneBookings), plan.booking);

	return safeTry(async function* () {
		const rows = yield* loadSessionRowsForScheduledBookings(ctx, allStandaloneBookings, index);

		return ok(availableFolderNumberAtIndex(index, savedClientNumbers(rows)));
	});
}

function computeClientFolderNumber(ctx: DriveFolderNumberCtx, plan: SessionFolderNumberPlan) {
	return safeTry(async function* () {
		const driveClientId = yield* resolvePlannedClientDriveId(ctx, plan);
		const number = yield* computeClientNumberForDriveClient(ctx, plan, driveClientId);

		return ok(number);
	});
}

function resolvePlannedClientDriveId(ctx: DriveFolderNumberCtx, plan: SessionFolderNumberPlan) {
	const request = clientRequestForSessionFolderPlan(plan);

	return resolveBookingDriveClientIdIfRequested(ctx, request.booking, request.driveClientId);
}

function computeClientNumberForDriveClient(
	ctx: DriveFolderNumberCtx,
	plan: SessionFolderNumberPlan,
	driveClientId: Id<"driveClients"> | undefined
) {
	return safeTry(async function* () {
		const bookings = yield* loadClientStandaloneBookings(ctx, driveClientId);

		return ok(yield* computeAvailableClientNumber(ctx, plan, bookings));
	});
}

function chooseSessionFolderNumberWithClient(
	ctx: DriveFolderNumberCtx,
	plan: SessionFolderNumberPlan,
	packageNumber: number | undefined
) {
	return safeTry(async function* () {
		const clientNumber = yield* computeClientFolderNumber(ctx, plan);

		return ok(chooseSessionFolderNumber(plan, packageNumber, clientNumber));
	});
}

export function computeSessionFolderNumber(
	ctx: DriveFolderNumberCtx,
	plan: SessionFolderNumberPlan
): ResultAsync<number | undefined, never> {
	return safeTry(async function* () {
		const packageNumber = yield* computePackageFolderNumber(ctx, plan);
		const number = yield* chooseSessionFolderNumberWithClient(ctx, plan, packageNumber);

		return ok(number);
	});
}

export function resolveSessionFolderDisplayName(
	ctx: DriveFolderNumberCtx,
	booking: Doc<"bookings">,
	session: Doc<"driveSessions"> | null
): ResultAsync<string, never> {
	const plan = sessionFolderNumberPlan(booking, session);

	return safeTry(async function* () {
		const number = yield* computeSessionFolderNumber(ctx, plan);

		return ok(formatSessionFolderDisplayName(booking, number));
	});
}
