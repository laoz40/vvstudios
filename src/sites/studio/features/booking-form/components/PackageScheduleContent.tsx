import { useReducer, useState } from "react";
import { useAction, useMutation } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { toast } from "sonner";
import { api } from "#convex/_generated/api";
import type { Id } from "#convex/_generated/dataModel";
import { tryCatch } from "#/lib/result";
import { BookingStatusLayout } from "#studio/features/booking-complete/components/BookingStatusLayout";
import { BookingModalHost } from "#studio/features/booking-form/components/BookingModalHost";
import { PackageSessionDetailsModal } from "#studio/features/booking-form/components/PackageSessionDetailsModal";
import { PackageSessionsList } from "#studio/features/booking-form/components/PackageSessionsList";
import { usePackageSchedule } from "#studio/features/booking-form/hooks/usePackageSchedule";
import { sectionHeadingClassName } from "#studio/features/booking-form/lib/booking-form-styles";
import {
	closeBookingModal,
	openPackageUnscheduleConfirmationModal,
	useBookingModalStore
} from "#studio/features/booking-form/lib/booking-modal-store";
import { recordingSpaceSchema } from "#studio/features/booking-form/lib/booking-form-model";
import {
	getSaveDefaultSpaceToastMessage,
	getSavePackageBookingToastMessage,
	getUnschedulePackageBookingToastMessage
} from "#studio/features/booking-form/lib/package-scheduling-errors";
import {
	initialPackageSessionOperationState,
	reducePackageSessionOperation
} from "#studio/features/booking-form/lib/package-session-operation-machine";
import { getPackageSchedulingProgressMessage } from "#studio/features/booking-form/lib/package-scheduling-rules";
import {
	performPackageSessionSave,
	performPackageSessionUnschedule
} from "#studio/features/booking-form/lib/package-scheduling-session";
import { formatBookingDateSummary, formatBookingTimestampTime } from "#studio/lib/bookingdatetime";
import { formatTimestampDateLong } from "#/domain/time/studio-time";

type PackageData = NonNullable<
	FunctionReturnType<typeof api.packages.scheduling.getPackageByToken>[1]
>;

function handlePackageUnscheduleRequest(bookingId: Id<"bookings">, date: string) {
	openPackageUnscheduleConfirmationModal({
		bookingId,
		dateSummary: formatBookingDateSummary(date),
		modal: "packageUnscheduleConfirmation",
		type: "unschedule"
	});
}

export function PackageScheduleContent({
	packageData,
	token
}: {
	packageData: PackageData;
	token: string;
}) {
	const createPackageSession = useAction(api.packages.scheduling.createPackageSession);

	const setDefaultSpace = useMutation(api.packages.scheduling.setDefaultSpace);

	const reschedulePackageSession = useAction(api.packages.scheduling.reschedulePackageSession);

	const unschedulePackageSession = useAction(api.packages.scheduling.unschedulePackageSession);

	const scheduling = usePackageSchedule({ packageData, token });

	const [operation, dispatch] = useReducer(
		reducePackageSessionOperation,
		initialPackageSessionOperationState
	);

	const { savingSessionKey, unschedulingBookingId } = operation;

	const [isSavingDefaultSpace, setIsSavingDefaultSpace] = useState(false);

	const schedulingProgressMessage = getPackageSchedulingProgressMessage(
		packageData.packageSize,
		packageData.sessions.length
	);

	async function handleMakeDefaultSpace() {
		const service = recordingSpaceSchema.safeParse(scheduling.selectedService).data;

		if (!service) {
			return;
		}

		setIsSavingDefaultSpace(true);
		const [saveError] = await tryCatch(setDefaultSpace({ service, token }));
		setIsSavingDefaultSpace(false);

		if (saveError !== null) {
			toast.error(getSaveDefaultSpaceToastMessage(saveError));

			return;
		}

		toast.success("Default recording space saved.");
	}

	function handleRequestSaveSession() {
		if (scheduling.activeSessionKey === null) {
			toast.error("Choose a session first.");

			return;
		}

		if (!scheduling.selectedDateValue || !scheduling.selectedTime || !scheduling.selectedService) {
			toast.error("Please choose a date, time, and recording space first.");

			return;
		}

		void handleSaveSession();
	}

	async function handleConfirmUnschedule() {
		const confirmation = useBookingModalStore.getState();

		if (confirmation.modal !== "packageUnscheduleConfirmation") {
			return;
		}

		await handleUnschedule(confirmation.bookingId);
	}

	async function handleSaveSession() {
		if (scheduling.activeSessionKey === null) {
			return;
		}

		const service = recordingSpaceSchema.safeParse(scheduling.selectedService).data;

		if (!service) {
			return;
		}

		dispatch({ type: "saveStarted", sessionKey: scheduling.activeSessionKey });

		const sessionInput = {
			date: scheduling.selectedDateValue,
			time: scheduling.selectedTime,
			service,
			notes: scheduling.selectedNotes,
			remotePodcast: scheduling.selectedRemotePodcast,
			token
		};

		try {
			const saveOutcome = await performPackageSessionSave(
				scheduling.activeBooking,
				sessionInput,
				createPackageSession,
				reschedulePackageSession
			);

			if (saveOutcome.status === "error") {
				toast.error(
					getSavePackageBookingToastMessage(saveOutcome.error, scheduling.noticeWindowLabel)
				);

				return;
			}

			closeBookingModal();
			scheduling.handleCloseSession();
			scheduling.setHighlightedBookingId(saveOutcome.bookingId);
			toast.success(
				saveOutcome.wasReschedule
					? "Session rescheduled. Check your email for the updated invitation."
					: "Calendar event created. Check your email for the invitation."
			);
			scheduling.invalidateCalendarCache();
		} finally {
			dispatch({ type: "saveFinished" });
		}
	}

	async function handleUnschedule(bookingId: Id<"bookings">) {
		dispatch({ type: "unscheduleStarted", bookingId });

		try {
			const unscheduleOutcome = await performPackageSessionUnschedule(
				bookingId,
				token,
				unschedulePackageSession
			);

			if (unscheduleOutcome.status === "error") {
				toast.error(
					getUnschedulePackageBookingToastMessage(
						unscheduleOutcome.error,
						scheduling.noticeWindowLabel
					)
				);

				return;
			}

			closeBookingModal();
			const wasEditingBooking = scheduling.activeSessionKey === bookingId;
			scheduling.handleCloseSession();
			scheduling.setHighlightedBookingId(null);
			scheduling.invalidateCalendarCache();

			if (wasEditingBooking) {
				scheduling.clearSessionSelection();
			}

			toast.success("Session unscheduled.");
		} finally {
			dispatch({ type: "unscheduleFinished" });
		}
	}

	return (
		<BookingStatusLayout
			showActions={false}
			className="max-w-4xl justify-start pt-16 sm:pt-20">
			<div>
				<h1 className="font-brand text-left text-5xl leading-none uppercase md:text-center md:text-6xl">
					Schedule your package sessions
				</h1>

				<div className="mt-8 text-left sm:text-center">
					<p className="text-xl font-semibold">{schedulingProgressMessage}</p>
					<p className="mt-2 text-muted-foreground">
						Scheduling expires{" "}
						{formatBookingTimestampTime(packageData.expiresAt ?? scheduling.currentTimestamp)},{" "}
						{formatTimestampDateLong(packageData.expiresAt ?? scheduling.currentTimestamp)}.
					</p>
				</div>

				<div className="mt-8 flex items-center justify-start gap-4">
					<h2 className={sectionHeadingClassName}>Your Sessions</h2>
					<PackageSessionDetailsModal packageData={packageData} />
				</div>

				<PackageSessionsList
					activeSessionKey={scheduling.activeSessionKey}
					activeBooking={scheduling.activeBooking}
					availability={scheduling.availability}
					highlightedBookingId={scheduling.highlightedBookingId}
					isDefaultSpace={scheduling.selectedService === packageData.defaultSpace}
					packageData={packageData}
					savingSessionKey={savingSessionKey}
					isSavingDefaultSpace={isSavingDefaultSpace}
					selectedDateValue={scheduling.selectedDateValue}
					selectedNotes={scheduling.selectedNotes}
					selectedRemotePodcast={scheduling.selectedRemotePodcast}
					selectedService={scheduling.selectedService}
					selectedTime={scheduling.selectedTime}
					timeSelectionMessage={scheduling.timeSelectionMessage}
					currentTimestamp={scheduling.currentTimestamp}
					leadTimeMinutes={scheduling.availabilitySettings.leadTimeMinutes}
					onDateChange={scheduling.handleDateChange}
					onMakeDefaultSpace={() => {
						void handleMakeDefaultSpace();
					}}
					onNotesChange={scheduling.setSelectedNotes}
					onRemotePodcastChange={scheduling.handleRemotePodcastChange}
					onServiceChange={scheduling.setSelectedService}
					onRequestUnschedule={handlePackageUnscheduleRequest}
					onRequestSaveSession={handleRequestSaveSession}
					onSessionClose={scheduling.handleCloseSession}
					onSessionSelect={scheduling.handleChooseSession}
					onTimeChange={scheduling.setSelectedTime}
				/>

				<p className="mt-6 text-center text-xs text-muted-foreground">
					Sessions can be changed until {scheduling.noticeWindowLabel} before they start.
				</p>
			</div>
			<BookingModalHost
				isSubmitting={savingSessionKey !== null || unschedulingBookingId !== null}
				onPackageUnscheduleConfirm={() => {
					void handleConfirmUnschedule();
				}}
				onPaymentClose={() => {}}
				onTermsConfirm={() => {}}
			/>
		</BookingStatusLayout>
	);
}
