"use node";

import { ok, safeTry, type Result } from "neverthrow";

import type { QuantityTrackedAddon } from "#/domain/booking/addon-quantities";
import type { Doc, Id } from "#convex/_generated/dataModel";
import type { ActionCtx } from "#convex/_generated/server";
import { sendSessionDeliverablesEmail as sendDeliverablesEmail } from "#convex/email/services/templateEmails";
import { queryDriveSetup } from "#convex/drive/lib/driveSetupLoad";
import { loadDriveClient } from "#convex/drive/lib/googleDrive";
import { listDriveFolderChildren } from "#convex/drive/services/googleDriveOperations";
import { grantAnyoneReaderPermission } from "#convex/drive/services/googleDrivePermissions";
import { buildDeliverablesRevisionInfo } from "#convex/revisions/lib/feedbackLinks";

import {
	buildDeliverablesIdempotencyKey,
	parseSavedDeliverablesFolderFromSetup,
	queryDeliverablesCustomerType,
	requireNonEmptyDeliverablesFolder,
	requestDeliverablesEmailLock,
	submitDeliverablesEmailResult,
	type DeliverablesEmailLock,
	type SendDeliverablesError as LibSendDeliverablesError
} from "#convex/editor/lib/deliverablesEmailSteps";
import { buildDeliverablesEmailOutcome } from "#convex/editor/lib/editDelivery";

export type SendDeliverablesError = LibSendDeliverablesError;

function loadDeliverablesFolderAndDrive(ctx: ActionCtx, bookingId: Id<"bookings">) {
	return safeTry(async function* () {
		const setup = yield* queryDriveSetup(ctx, bookingId);
		const folder = yield* parseSavedDeliverablesFolderFromSetup(setup);
		const drive = yield* loadDriveClient();
		const children = yield* listDriveFolderChildren(drive, folder.id);
		const verifiedFolder = yield* requireNonEmptyDeliverablesFolder(folder, children);

		return ok({ drive, folder: verifiedFolder });
	});
}

export function loadDeliverablesFolderWithFiles(ctx: ActionCtx, bookingId: Id<"bookings">) {
	return loadDeliverablesFolderAndDrive(ctx, bookingId).map(({ folder }) => folder);
}

export function sendClientDeliverablesEmail(
	ctx: ActionCtx,
	session: Doc<"bookings">,
	editorNotes: string | undefined,
	edit?: {
		addOn: QuantityTrackedAddon;
		feedbackToken?: string;
		label: string;
		idempotencyKey: string;
		isRevision?: boolean;
	}
) {
	return safeTry(async function* () {
		const { drive, folder } = yield* loadDeliverablesFolderAndDrive(ctx, session._id);
		yield* grantAnyoneReaderPermission(drive, folder.id);

		const emailVariant = yield* queryDeliverablesCustomerType(ctx, session);

		yield* sendDeliverablesEmail({
			bookingId: session._id,
			date: session.date,
			driveLink: folder.url,
			editLabel: edit?.label,
			editorNotes,
			email: session.email,
			emailVariant,
			idempotencyKey: edit?.idempotencyKey,
			isRevision: edit?.isRevision,
			name: session.name,
			revisionInfo: buildDeliverablesRevisionInfo(edit)
		});

		return ok(null);
	});
}

export function lockEditForEmail(
	ctx: ActionCtx,
	edit: Pick<DeliverablesEmailLock, "bookingId" | "editId" | "revisionRoundIds">,
	recipient: DeliverablesEmailLock["recipient"]
) {
	const lock: DeliverablesEmailLock = { ...edit, recipient, lockId: crypto.randomUUID() };

	return requestDeliverablesEmailLock(ctx, lock).map((delivery) => ({
		...delivery,
		lock,
		// A retry uses the same key until the next successful delivery is recorded.
		idempotencyKey: buildDeliverablesIdempotencyKey(
			edit,
			recipient,
			delivery.selectedRoundNumbers,
			delivery.previousDeliveryAt
		)
	}));
}

export function recordDeliverablesEmailResult(
	ctx: ActionCtx,
	lock: DeliverablesEmailLock,
	sendResult: Result<null, SendDeliverablesError>,
	feedbackToken?: string
) {
	return submitDeliverablesEmailResult(
		ctx,
		lock,
		buildDeliverablesEmailOutcome(sendResult, feedbackToken)
	);
}
