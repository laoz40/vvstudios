import { useState } from "react";
import { useAction, useMutation } from "convex/react";
import { LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "#/components/ui/button";
import { api } from "#convex/_generated/api";
import { isAddonAvailableForService } from "#/domain/booking/catalog";
import { tryCatch } from "#/lib/result";
import { Modal } from "#studio/components/Modal";
import { BookingDateTimePicker } from "#studio/features/booking-form/components/BookingDateTimePicker";
import { isPackageSessionSaved } from "#studio/features/booking-form/lib/package-scheduling-rules";
import { BookingNotesField } from "#studio/features/booking-form/components/BookingNotesField";
import { PackageSessionRemotePodcastField } from "#studio/features/booking-form/components/PackageSessionRemotePodcastField";
import { RecordingSpaceField } from "#studio/features/booking-form/components/RecordingSpaceField";
import type { usePackageSchedule } from "#studio/features/booking-form/hooks/usePackageSchedule";
import type {
	PackageData,
	PackageSession
} from "#studio/features/booking-form/lib/package-scheduling-types";
import {
	closePackageScheduleModal,
	finishPackageScheduleOperation,
	startPackageScheduleOperation,
	updatePackageSessionDraft,
	usePackageScheduleStore
} from "#studio/features/booking-form/lib/package-schedule-store";
import {
	getSaveDefaultSpaceToastMessage,
	getSavePackageBookingToastMessage
} from "#studio/features/booking-form/lib/package-scheduling-errors";

interface PackageSessionEditorScheduling {
	availability: ReturnType<typeof usePackageSchedule>["availability"];
	timeSelectionMessage: ReturnType<typeof usePackageSchedule>["timeSelectionMessage"];
	invalidateCalendarCache: ReturnType<typeof usePackageSchedule>["invalidateCalendarCache"];
	noticeWindowLabel: ReturnType<typeof usePackageSchedule>["noticeWindowLabel"];
}

export function PackageSessionEditorDialog({
	booking,
	packageData,
	scheduling,
	sessionNumber,
	token
}: {
	booking?: PackageSession;
	packageData: PackageData;
	scheduling: PackageSessionEditorScheduling;
	sessionNumber: number;
	token: string;
}) {
	const modal = usePackageScheduleStore((state) => state.modal);
	const isSaving = usePackageScheduleStore((state) => state.operation.kind === "saving");
	const createPackageSession = useAction(api.packages.scheduling.createPackageSession);
	const reschedulePackageSession = useAction(api.packages.scheduling.reschedulePackageSession);
	const setDefaultSpace = useMutation(api.packages.scheduling.setDefaultSpace);
	const [isSavingDefaultSpace, setIsSavingDefaultSpace] = useState(false);

	if (modal.kind !== "editor") {
		return null;
	}

	const { draft, sessionKey } = modal;

	const isSaved = isPackageSessionSaved(booking, draft);
	const saveLabel = isSaved ? "SAVED" : "SAVE SESSION";

	async function handleMakeDefaultSpace() {
		if (!draft.service || isSavingDefaultSpace) {
			return;
		}

		setIsSavingDefaultSpace(true);
		const [error] = await tryCatch(setDefaultSpace({ service: draft.service, token }));
		setIsSavingDefaultSpace(false);

		if (error !== null) {
			toast.error(getSaveDefaultSpaceToastMessage(error));

			return;
		}

		toast.success("Default recording space saved.");
	}

	async function handleSaveSession() {
		const { date, notes, remotePodcast, service, time } = draft;

		if (!date || !service || !time || isSaved) {
			return;
		}

		const operation = { kind: "saving", sessionKey } as const;

		if (!startPackageScheduleOperation(operation)) {
			return;
		}

		const input = { date, notes, remotePodcast, service, time, token };

		const [error, result] = booking
			? await tryCatch(reschedulePackageSession({ ...input, bookingId: booking._id }))
			: await tryCatch(createPackageSession(input));

		if (error !== null) {
			finishPackageScheduleOperation(operation, { kind: "failed" });
			toast.error(getSavePackageBookingToastMessage(error, scheduling.noticeWindowLabel));

			return;
		}

		finishPackageScheduleOperation(operation, {
			kind: "succeeded",
			highlightedBookingId: result.bookingId
		});
		scheduling.invalidateCalendarCache();
		toast.success(
			booking
				? "Session rescheduled. Check your email for the updated invitation."
				: "Calendar event created. Check your email for the invitation."
		);
	}

	return (
		<Modal
			open
			onOpenChange={(open) => {
				if (!open) closePackageScheduleModal();
			}}
			preventClose={isSaving}
			size="4xl"
			initialFocus="content"
			title={`Schedule session ${sessionNumber}`}
			closeLabel="Close session scheduling"
			bodyClassName="flex flex-col gap-8">
			<div className="flex flex-col gap-6">
				<BookingDateTimePicker
					availability={scheduling.availability}
					disabled={isSaving}
					duration={packageData.duration}
					onDateChange={(date) => updatePackageSessionDraft({ date, time: "" })}
					onTimeChange={(time) => updatePackageSessionDraft({ time })}
					selectedTime={draft.time}
					timeSelectionMessage={scheduling.timeSelectionMessage}
				/>
			</div>
			<div className="flex flex-col gap-4">
				<RecordingSpaceField
					disabled={isSaving}
					idPrefix="package-session-service"
					label="Recording Space *"
					value={draft.service}
					onChange={(service) => updatePackageSessionDraft({ service })}
					headerAction={
						<Button
							type="button"
							variant="outline"
							size="xs"
							className="bg-surface-subtle text-xs! hover:darker-bg-surface-subtle"
							disabled={
								isSaving ||
								!draft.service ||
								draft.service === packageData.defaultSpace ||
								isSavingDefaultSpace
							}
							onClick={() => void handleMakeDefaultSpace()}>
							{isSavingDefaultSpace ? (
								<LoaderCircle
									data-icon="inline-start"
									className="animate-spin"
								/>
							) : null}
							{isSavingDefaultSpace ? "Saving" : "Set default space"}
						</Button>
					}
				/>
				{isAddonAvailableForService(draft.service, "Remote Podcast") ? (
					<PackageSessionRemotePodcastField
						id={`package-session-${sessionKey}-remote-podcast`}
						checked={draft.remotePodcast}
						disabled={isSaving}
						onCheckedChange={(remotePodcast) => updatePackageSessionDraft({ remotePodcast })}
					/>
				) : null}
			</div>
			<BookingNotesField
				disabled={isSaving}
				value={draft.notes}
				onChange={(notes) => updatePackageSessionDraft({ notes })}
			/>
			<div className="mt-6">
				<Button
					type="button"
					className="h-12 w-full rounded-lg text-base! font-bold! tracking-wider shadow-lg shadow-primary/45"
					disabled={isSaving || isSaved || !draft.date || !draft.service || !draft.time}
					onClick={() => void handleSaveSession()}>
					{isSaving ? <LoaderCircle className="size-4 animate-spin" /> : null}
					{isSaving ? "SAVING" : saveLabel}
				</Button>
			</div>
		</Modal>
	);
}
