import { useAction } from "convex/react";
import { toast } from "sonner";
import { api } from "#convex/_generated/api";
import { exhaustiveCheck, tryCatch } from "#/lib/result";
import { formatTimestampDateLong } from "#/domain/time/studio-time";
import { CenteredStatusPageShell } from "#studio/components/booking/CenteredStatusPageShell";
import { PackageSessionDetailsModal } from "#studio/features/booking-form/components/PackageSessionDetailsModal";
import { PackageSessionEditorDialog } from "#studio/features/booking-form/components/PackageSessionEditorDialog";
import { PackageSessionsList } from "#studio/features/booking-form/components/PackageSessionsList";
import { PackageUnscheduleConfirmation } from "#studio/features/booking-form/components/PackageUnscheduleConfirmation";
import { usePackageSchedule } from "#studio/features/booking-form/hooks/usePackageSchedule";
import { sectionHeadingClassName } from "#studio/features/booking-form/lib/booking-form-styles";
import {
	closePackageScheduleModal,
	finishPackageScheduleOperation,
	startPackageScheduleOperation,
	usePackageScheduleStore
} from "#studio/features/booking-form/lib/package-schedule-store";
import { getUnschedulePackageBookingToastMessage } from "#studio/features/booking-form/lib/package-scheduling-errors";
import {
	getPackageScheduleRows,
	getPackageSchedulingProgressMessage
} from "#studio/features/booking-form/lib/package-scheduling-rules";
import type { PackageData } from "#studio/features/booking-form/lib/package-scheduling-types";
import { formatBookingDateSummary, formatBookingTimestampTime } from "#studio/lib/bookingdatetime";

export function PackageScheduleContent({
	packageData,
	token
}: {
	packageData: PackageData;
	token: string;
}) {
	const unschedulePackageSession = useAction(api.packages.scheduling.unschedulePackageSession);
	const modal = usePackageScheduleStore((state) => state.modal);

	const isUnscheduling = usePackageScheduleStore(
		(state) => state.operation.kind === "unscheduling"
	);

	const scheduling = usePackageSchedule(packageData, token);

	const sessions = getPackageScheduleRows(packageData, scheduling.currentTimestamp);

	const schedulingProgressMessage = getPackageSchedulingProgressMessage(
		packageData.packageSize,
		packageData.sessions.length
	);

	async function handleConfirmUnschedule() {
		if (modal.kind !== "unschedule") {
			return;
		}

		const { bookingId } = modal;
		const operation = { kind: "unscheduling", bookingId } as const;

		if (!startPackageScheduleOperation(operation)) {
			return;
		}

		const [error] = await tryCatch(unschedulePackageSession({ bookingId, token }));

		if (error !== null) {
			finishPackageScheduleOperation(operation, { kind: "failed" });
			toast.error(getUnschedulePackageBookingToastMessage(error, scheduling.noticeWindowLabel));

			return;
		}

		finishPackageScheduleOperation(operation, { kind: "succeeded", highlightedBookingId: null });
		scheduling.invalidateCalendarCache();
		toast.success("Session unscheduled.");
	}

	function renderScheduleModal() {
		switch (modal.kind) {
			case "none":
				return null;
			case "editor": {
				const sessionIndex = sessions.findIndex(({ key }) => key === modal.sessionKey);

				return sessionIndex < 0 ? null : (
					<PackageSessionEditorDialog
						booking={scheduling.activeBooking}
						packageData={packageData}
						scheduling={scheduling}
						sessionNumber={sessionIndex + 1}
						token={token}
					/>
				);
			}

			case "unschedule":
				return (
					<PackageUnscheduleConfirmation
						dateSummary={formatBookingDateSummary(modal.date)}
						isSubmitting={isUnscheduling}
						onClose={closePackageScheduleModal}
						onConfirm={() => void handleConfirmUnschedule()}
					/>
				);
			default:
				return exhaustiveCheck(modal);
		}
	}

	return (
		<CenteredStatusPageShell className="max-w-4xl justify-start pt-16 sm:pt-20">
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
					sessions={sessions}
					packageData={packageData}
					currentTimestamp={scheduling.currentTimestamp}
					leadTimeMinutes={scheduling.leadTimeMinutes}
				/>

				<p className="mt-6 text-center text-xs text-muted-foreground">
					Sessions can be changed until {scheduling.noticeWindowLabel} before they start.
				</p>
			</div>
			{renderScheduleModal()}
		</CenteredStatusPageShell>
	);
}
