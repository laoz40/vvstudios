import { BOOKING_TIME_OPTIONS } from "#/domain/booking/availability";
import { useState, type RefObject } from "react";
import { useMutation, useQuery } from "convex/react";
import { toast } from "sonner";
import { AnimatedIconButton } from "#/components/AnimatedIconButton";
import { Button } from "#/components/ui/button";
import ClockIcon from "#/components/ui/clock-icon";
import { api } from "#convex/_generated/api";
import { exhaustiveCheck, tryCatch } from "#/lib/result";
import {
	Dialog,
	DialogContent,
	DialogFooter,
	DialogHeader,
	DialogTitle
} from "#/components/ui/dialog";
import { Input } from "#/components/ui/input";
import { Label } from "#/components/ui/label";
import {
	bookingDayLabels,
	hoursToMinutes,
	parseNumberSetting,
	type BookingSettings,
	type NumberSettingKey,
	toBookingSettingsDraft
} from "#studio/features/admin/lib/availability-settings";
import { DEFAULT_BOOKING_AVAILABILITY_SETTINGS } from "#/domain/booking/availability";
import { formatTimeValue } from "#/domain/time/studio-time";

interface TimeSelectProps {
	value: string;
	onChange: (value: string) => void;
}

function TimeSelect({ value, onChange }: TimeSelectProps) {
	return (
		<label className="grid gap-1 text-sm">
			<select
				value={value}
				onChange={(event) => onChange(event.target.value)}
				className="h-9 cursor-pointer rounded-md border border-input bg-background px-3 text-base text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring md:text-sm">
				{BOOKING_TIME_OPTIONS.map((time) => (
					<option
						key={time}
						value={time}>
						{formatTimeValue(time)}
					</option>
				))}
			</select>
		</label>
	);
}

export function AdminAvailabilitySettingsButton({
	onClick
}: {
	onClick: React.MouseEventHandler<HTMLButtonElement>;
}) {
	return (
		<AnimatedIconButton
			type="button"
			onClick={onClick}
			variant="ghost"
			size="sm"
			iconPosition="before"
			icon={ClockIcon}
			iconProps={{ "aria-hidden": true }}>
			<button type="button">Availability settings</button>
		</AnimatedIconButton>
	);
}

export function AdminAvailabilitySettingsDialog({
	isOpen,
	setIsOpen,
	triggerRef
}: {
	isOpen: boolean;
	setIsOpen: (open: boolean) => void;
	triggerRef: RefObject<HTMLButtonElement | null>;
}) {
	const bookingSettings = useQuery(api.booking.settings.get, isOpen ? {} : "skip");
	const updateBookingSettings = useMutation(api.booking.settings.update);

	const [draft, setDraft] = useState<BookingSettings>(() =>
		bookingSettings
			? toBookingSettingsDraft(bookingSettings)
			: DEFAULT_BOOKING_AVAILABILITY_SETTINGS
	);

	const [isSaving, setIsSaving] = useState(false);

	const [previousSettings, setPreviousSettings] = useState(bookingSettings);

	if (bookingSettings && previousSettings !== bookingSettings) {
		setPreviousSettings(bookingSettings);
		setDraft(toBookingSettingsDraft(bookingSettings));
	}

	async function handleSaveSettings() {
		setIsSaving(true);

		const [error] = await tryCatch(updateBookingSettings(toBookingSettingsDraft(draft)));

		if (error !== null) {
			const reason = error.reason;

			switch (reason) {
				case "NOT_AUTHENTICATED":
					toast.error("Please sign in first.");
					break;

				case "NOT_AUTHORIZED":
					toast.error("You do not have permission to update availability settings.");
					break;

				case "INVALID_BOOKING_SETTINGS":
					toast.error("Check the availability settings and try again.");
					break;

				case "UNEXPECTED_ERROR":
					toast.error("Something went wrong with saving availability settings.");
					break;
				default:
					exhaustiveCheck(reason);
			}

			setIsSaving(false);

			return;
		}

		toast.success("Availability settings saved.");
		setIsOpen(false);
		setIsSaving(false);
	}

	function updateNumberSetting(key: NumberSettingKey, value: string) {
		setDraft((current) => ({ ...current, [key]: parseNumberSetting(value) }));
	}

	function updateLeadTimeHours(value: string) {
		setDraft((current) => ({ ...current, leadTimeMinutes: hoursToMinutes(value) }));
	}

	function updateDaySchedule(day: number, field: "endTime" | "startTime", value: string) {
		setDraft((current) => ({
			...current,
			weekSchedule: current.weekSchedule.map((schedule, index) =>
				index === day ? { ...schedule, [field]: value } : schedule
			)
		}));
	}

	return (
		<Dialog
			open={isOpen}
			onOpenChange={setIsOpen}>
			<DialogContent
				className="max-h-svh overflow-y-auto sm:max-w-3xl"
				onCloseAutoFocus={(event) => {
					event.preventDefault();
					triggerRef.current?.focus();
				}}>
				<DialogHeader>
					<DialogTitle>Availability settings</DialogTitle>
				</DialogHeader>

				<div className="grid gap-5">
					<div className="grid gap-4 md:grid-cols-3">
						<div className="grid gap-2">
							<Label htmlFor="lead-time-hours">Minimum notice</Label>
							<div className="flex items-center gap-2">
								<Input
									id="lead-time-hours"
									type="number"
									min={0}
									step={0.5}
									value={draft.leadTimeMinutes / 60}
									onChange={(event) => updateLeadTimeHours(event.target.value)}
								/>
								<span className="text-sm text-muted-foreground">hours</span>
							</div>
						</div>
						<div className="grid gap-2">
							<Label htmlFor="event-buffer-minutes">Time between events</Label>
							<div className="flex items-center gap-2">
								<Input
									id="event-buffer-minutes"
									type="number"
									min={0}
									value={draft.eventBufferMinutes}
									onChange={(event) =>
										updateNumberSetting("eventBufferMinutes", event.target.value)
									}
								/>
								<span className="text-sm text-muted-foreground">minutes</span>
							</div>
						</div>
						<div className="grid gap-2">
							<Label htmlFor="max-days-ahead">Booking range</Label>
							<div className="flex items-center gap-2">
								<Input
									id="max-days-ahead"
									type="number"
									min={1}
									value={draft.maxDaysAhead}
									onChange={(event) => updateNumberSetting("maxDaysAhead", event.target.value)}
								/>
								<span className="text-sm text-muted-foreground">days</span>
							</div>
						</div>
					</div>

					<div className="overflow-hidden rounded-md border">
						{bookingDayLabels.map((label, day) => {
							const daySchedule = draft.weekSchedule[day];

							if (!daySchedule) {
								return null;
							}

							return (
								<div
									key={label}
									className="flex flex-col gap-3 border-b p-3 last:border-b-0 md:flex-row md:items-center">
									<p className="text-sm font-medium md:w-20 md:shrink-0">{label}</p>
									<div className="grid flex-1 gap-3 md:grid-cols-2">
										<TimeSelect
											value={daySchedule.startTime}
											onChange={(value) => updateDaySchedule(day, "startTime", value)}
										/>
										<TimeSelect
											value={daySchedule.endTime}
											onChange={(value) => updateDaySchedule(day, "endTime", value)}
										/>
									</div>
								</div>
							);
						})}
					</div>

					<span className="text-sm text-muted-foreground">
						Set a day to 12am–12am to close that day.
					</span>
				</div>

				<DialogFooter>
					<Button
						variant="outline"
						onClick={() => setIsOpen(false)}
						disabled={isSaving}>
						Cancel
					</Button>
					<Button
						onClick={() => void handleSaveSettings()}
						disabled={isSaving || !bookingSettings}>
						{isSaving ? "Saving..." : "Save settings"}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
