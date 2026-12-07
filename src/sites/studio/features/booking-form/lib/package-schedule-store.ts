import { create } from "zustand";
import type { Id } from "#convex/_generated/dataModel";
import { isAddonAvailableForService, type BookingService } from "#/domain/booking/catalog";
import { recordingSpaceSchema } from "#studio/features/booking-form/lib/booking-form-model";
import type {
	PackageSession,
	PackageSessionDraft
} from "#studio/features/booking-form/lib/package-scheduling-types";

type PackageScheduleModal =
	| { kind: "none" }
	| { kind: "editor"; sessionKey: string; draft: PackageSessionDraft }
	| { kind: "unschedule"; bookingId: Id<"bookings">; date: string };

type PackageScheduleOperation =
	| { kind: "idle" }
	| { kind: "saving"; sessionKey: string }
	| { kind: "unscheduling"; bookingId: Id<"bookings"> };

interface PackageScheduleState {
	modal: PackageScheduleModal;
	operation: PackageScheduleOperation;
	highlightedBookingId: Id<"bookings"> | null;
}

const initialState: PackageScheduleState = {
	modal: { kind: "none" },
	operation: { kind: "idle" },
	highlightedBookingId: null
};

export const usePackageScheduleStore = create<PackageScheduleState>(() => initialState);

export function openPackageSessionEditor(
	sessionKey: string,
	booking: PackageSession | null,
	defaultSpace: BookingService | undefined
) {
	if (usePackageScheduleStore.getState().operation.kind !== "idle") {
		return;
	}

	const service = recordingSpaceSchema.safeParse(booking?.service ?? defaultSpace).data ?? "";
	usePackageScheduleStore.setState({
		modal: {
			kind: "editor",
			sessionKey,
			draft: {
				date: booking?.date ?? "",
				time: booking?.time ?? "",
				notes: booking?.notes ?? "",
				remotePodcast:
					isAddonAvailableForService(service, "Remote Podcast") &&
					(booking?.addons.includes("Remote Podcast") ?? false),
				service
			}
		},
		highlightedBookingId: null
	});
}

export function openPackageUnscheduleConfirmation(bookingId: Id<"bookings">, date: string) {
	if (usePackageScheduleStore.getState().operation.kind === "idle") {
		usePackageScheduleStore.setState({ modal: { kind: "unschedule", bookingId, date } });
	}
}

export function closePackageScheduleModal() {
	if (usePackageScheduleStore.getState().operation.kind === "idle") {
		usePackageScheduleStore.setState({ modal: initialState.modal });
	}
}

export function updatePackageSessionDraft(changes: Partial<PackageSessionDraft>) {
	usePackageScheduleStore.setState(({ modal, operation }) => {
		if (modal.kind !== "editor" || operation.kind !== "idle") {
			return {};
		}

		const draft = { ...modal.draft, ...changes };
		draft.remotePodcast =
			isAddonAvailableForService(draft.service, "Remote Podcast") && draft.remotePodcast;

		return { modal: { ...modal, draft } };
	});
}

export function startPackageScheduleOperation(
	operation: Exclude<PackageScheduleOperation, { kind: "idle" }>
) {
	if (usePackageScheduleStore.getState().operation.kind !== "idle") {
		return false;
	}

	usePackageScheduleStore.setState({ operation });

	return true;
}

export function finishPackageScheduleOperation(
	operation: Exclude<PackageScheduleOperation, { kind: "idle" }>,
	outcome: { kind: "failed" } | { kind: "succeeded"; highlightedBookingId: Id<"bookings"> | null }
) {
	if (usePackageScheduleStore.getState().operation !== operation) {
		return;
	}

	if (outcome.kind === "succeeded") {
		usePackageScheduleStore.setState({
			operation: initialState.operation,
			modal: initialState.modal,
			highlightedBookingId: outcome.highlightedBookingId
		});

		return;
	}

	usePackageScheduleStore.setState({ operation: initialState.operation });
}

export function clearPackageSessionHighlight() {
	usePackageScheduleStore.setState({ highlightedBookingId: null });
}

export function resetPackageSchedule() {
	usePackageScheduleStore.setState(initialState);
}
