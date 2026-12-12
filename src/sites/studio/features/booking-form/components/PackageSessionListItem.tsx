import { Armchair, EllipsisVertical, Globe, Music } from "lucide-react";
import type { KeyboardEvent } from "react";
import { Badge } from "#/components/ui/badge";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger
} from "#/components/ui/dropdown-menu";
import type {
	PackageData,
	PackageSession
} from "#studio/features/booking-form/lib/package-scheduling-types";
import type { PackageScheduleRow } from "#studio/features/booking-form/lib/package-scheduling-rules";
import {
	closePackageScheduleModal,
	openPackageSessionEditor,
	openPackageUnscheduleConfirmation,
	usePackageScheduleStore
} from "#studio/features/booking-form/lib/package-schedule-store";
import { isPackageSessionLocked } from "#/domain/booking/availability";
import { selectablePillButtonClassName } from "#studio/features/booking-form/lib/booking-form-styles";
import { formatBookingTimeRange } from "#/domain/time/studio-time";
import { formatBookingDateCompact } from "#studio/lib/bookingdatetime";
import { formatTimestampDateLong } from "#/domain/time/studio-time";
import { cn } from "#/lib/utils";

const SESSION_STATUS_DETAILS = {
	dateRequired: { label: "Date Required", textClassName: "text-destructive" },
	upcoming: { label: "Upcoming", textClassName: "text-green" },
	completed: { label: "Completed", textClassName: "text-foreground" }
} as const;

interface PackageSessionListItemProps {
	currentTimestamp: number;
	defaultSpace: PackageData["defaultSpace"];
	duration: PackageData["duration"];
	leadTimeMinutes: number;
	session: PackageScheduleRow;
	sessionNumber: number;
}

export function PackageSessionListItem({
	currentTimestamp,
	defaultSpace,
	duration,
	leadTimeMinutes,
	session,
	sessionNumber
}: PackageSessionListItemProps) {
	const booking = session.booking;

	const isSessionLocked =
		booking !== null &&
		isPackageSessionLocked(booking.sessionStartAt, leadTimeMinutes, currentTimestamp);

	const isActive = usePackageScheduleStore(
		({ modal }) => modal.kind === "editor" && modal.sessionKey === session.key
	);

	const isHighlighted = usePackageScheduleStore(
		({ highlightedBookingId }) => highlightedBookingId === booking?._id
	);

	const canEdit = !isSessionLocked;
	const statusDetails = SESSION_STATUS_DETAILS[session.status];

	function handleOpenSession() {
		if (!canEdit) {
			return;
		}

		if (isActive) {
			closePackageScheduleModal();

			return;
		}

		openPackageSessionEditor(session.key, booking, defaultSpace);
	}

	return (
		<div
			data-slot="package-session-item"
			className={cn(
				"rounded-xl border bg-surface-subtle px-4 text-card-foreground shadow-lg transition-colors duration-300 last:border-b sm:px-6",
				session.status === "completed" && "border-muted bg-background opacity-70 shadow-none!",
				isHighlighted && "border-primary"
			)}>
			<div className="flex min-h-24 w-full items-center justify-between gap-4 py-5 sm:gap-6 md:py-6">
				<span className="shrink-0 text-sm text-muted-foreground tabular-nums">{sessionNumber}</span>
				<span className="flex min-w-0 flex-1 flex-col items-start gap-1">
					<Badge
						variant="ghost"
						className={cn("rounded-none border-0 bg-transparent p-0", statusDetails.textClassName)}>
						{statusDetails.label}
					</Badge>
					<PackageSessionBookingDetails
						booking={booking}
						duration={duration}
					/>
				</span>
				<span className="ml-auto flex shrink-0 items-center justify-end gap-2">
					{session.status === "upcoming" && isSessionLocked ? (
						<span className="hidden text-right text-xs whitespace-nowrap text-muted-foreground md:inline">
							This session can no longer be edited.
						</span>
					) : null}
					{canEdit ? (
						<PackageSessionActions
							booking={booking}
							isActive={isActive}
							onToggleSession={handleOpenSession}
							sessionNumber={sessionNumber}
						/>
					) : null}
				</span>
			</div>
		</div>
	);
}

function RecordingSpaceServiceIcon({ service }: { service: PackageSession["service"] }) {
	if (service === "Table Setup") {
		return (
			<svg
				aria-label="Table Setup"
				className="size-4"
				viewBox="2 1 20 20"
				fill="none"
				stroke="currentColor"
				strokeLinecap="round"
				strokeLinejoin="round"
				strokeWidth="2">
				<path d="m4 11 4-5h8l4 5H4Z" />
				<path d="M7 11v6M17 11v6" />
			</svg>
		);
	}

	if (service === "Music Setup") {
		return (
			<Music
				aria-label="Music Setup"
				className="size-4"
			/>
		);
	}

	return (
		<Armchair
			aria-label="Armchair Setup"
			className="size-4"
		/>
	);
}

function PackageSessionBookingDetails({
	booking,
	duration
}: {
	booking: PackageSession | null;
	duration: PackageData["duration"];
}) {
	if (!booking) {
		return (
			<span className="block text-left text-base text-muted-foreground transition-colors duration-300 select-text!">
				<span className="md:hidden">Set your session date</span>
				<span className="hidden md:inline">Pick a date to confirm your session</span>
			</span>
		);
	}

	return (
		<span className="block text-left text-base text-muted-foreground transition-colors duration-300 select-text!">
			<span className="font-semibold text-foreground">
				<span className="md:hidden">{formatBookingDateCompact(booking.date)}</span>
				<span className="hidden md:inline">{formatTimestampDateLong(booking.sessionStartAt)}</span>
			</span>{" "}
			· {formatBookingTimeRange(booking.time, duration)}
			<span className="ml-2 inline-flex items-center gap-1.5 align-text-bottom text-foreground">
				<span title={booking.service}>
					<RecordingSpaceServiceIcon service={booking.service} />
				</span>
				{booking.addons.includes("Remote Podcast") ? (
					<span title="Remote Podcast">
						<Globe
							aria-label="Remote Podcast"
							className="size-4"
						/>
					</span>
				) : null}
			</span>
		</span>
	);
}

interface PackageSessionActionsProps {
	booking: PackageSession | null;
	isActive: boolean;
	onToggleSession: () => void;
	sessionNumber: number;
}

function handleUnscheduleKeyDown(
	event: KeyboardEvent<HTMLSpanElement>,
	selectedBooking: PackageSession
) {
	if (event.key !== "Enter" && event.key !== " ") {
		return;
	}

	event.preventDefault();
	event.stopPropagation();
	openPackageUnscheduleConfirmation(selectedBooking._id, selectedBooking.date);
}

function PackageSessionActions({
	booking,
	isActive,
	onToggleSession,
	sessionNumber
}: PackageSessionActionsProps) {
	let editButtonLabel = "Schedule";

	if (booking) {
		editButtonLabel = "Edit";
	}

	if (isActive) {
		editButtonLabel = "Close";
	}

	function handleToggleSessionKeyDown(event: KeyboardEvent<HTMLSpanElement>) {
		if (event.key !== "Enter" && event.key !== " ") {
			return;
		}

		event.preventDefault();
		onToggleSession();
	}

	return (
		<>
			{booking ? (
				<DropdownMenu>
					<DropdownMenuTrigger asChild>
						<span
							role="button"
							tabIndex={0}
							aria-label={`Open session ${sessionNumber} actions`}
							className="inline-flex size-9 cursor-pointer items-center justify-center rounded-lg border border-foreground/15 bg-background/30 text-foreground/85 shadow-md hover:text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden md:hidden"
							onClick={(event) => {
								event.stopPropagation();
							}}
							onKeyDown={(event) => {
								event.stopPropagation();
							}}>
							<EllipsisVertical className="size-4" />
						</span>
					</DropdownMenuTrigger>
					<DropdownMenuContent align="end">
						<DropdownMenuItem onSelect={onToggleSession}>
							{isActive ? "Close" : "Edit"}
						</DropdownMenuItem>
						<DropdownMenuItem
							variant="destructive"
							onSelect={() => {
								openPackageUnscheduleConfirmation(booking._id, booking.date);
							}}>
							Unschedule
						</DropdownMenuItem>
					</DropdownMenuContent>
				</DropdownMenu>
			) : null}
			{booking ? (
				<span
					role="button"
					tabIndex={0}
					className={cn(
						"peer/unschedule hidden min-h-8 min-w-16 cursor-pointer items-center justify-center px-3 py-1 outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:inline-flex",
						selectablePillButtonClassName
					)}
					onClick={(event) => {
						event.preventDefault();
						event.stopPropagation();
						openPackageUnscheduleConfirmation(booking._id, booking.date);
					}}
					onKeyDown={(event) => handleUnscheduleKeyDown(event, booking)}>
					Unschedule
				</span>
			) : null}
			<span
				role="button"
				tabIndex={0}
				className={cn(
					"min-h-8 min-w-16 cursor-pointer items-center justify-center px-3 py-1 outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
					booking ? "hidden md:inline-flex" : "inline-flex",
					!booking && !isActive
						? "rounded-lg border border-primary bg-primary text-sm font-medium text-primary-foreground shadow-md transition-all duration-200 ease-in hover:darker-bg-primary"
						: cn(selectablePillButtonClassName, "peer-hover/unschedule:text-foreground/85")
				)}
				onClick={onToggleSession}
				onKeyDown={handleToggleSessionKeyDown}>
				{editButtonLabel}
			</span>
		</>
	);
}
