import { STUDIO_TIME_ZONE } from "#/domain/time/studio-time";

function formatDriveFolderDateLabel(timestamp: number) {
	const dateParts = new Intl.DateTimeFormat("en-AU", {
		timeZone: STUDIO_TIME_ZONE,
		day: "2-digit",
		month: "short",
		year: "numeric"
	}).formatToParts(timestamp);

	const valueByType = Object.fromEntries(dateParts.map((part) => [part.type, part.value]));

	return `${valueByType.day} ${valueByType.month} ${valueByType.year}`;
}

function formatDriveSessionFolderTimeLabel(sessionStartAt: number, compactMeridiem: boolean) {
	const time = new Intl.DateTimeFormat("en-AU", {
		timeZone: STUDIO_TIME_ZONE,
		hour: "numeric",
		minute: "2-digit",
		hour12: true
	})
		.format(sessionStartAt)
		.toUpperCase();

	return compactMeridiem ? time.replace(" ", "") : time;
}

export function formatDriveSessionFolderName(sessionStartAt: number) {
	return `${formatDriveFolderDateLabel(sessionStartAt)} - ${formatDriveSessionFolderTimeLabel(sessionStartAt, false)}`;
}

export function formatDrivePackageFolderName({
	packageSize,
	purchasedAt
}: {
	packageSize: number;
	purchasedAt: number;
}) {
	return `${packageSize}-Session Package - Ordered on ${formatDriveFolderDateLabel(purchasedAt)}`;
}

export function formatDriveNumberedSessionFolderName(
	sessionNumber: number,
	sessionStartAt: number
) {
	const dateLabel = formatDriveFolderDateLabel(sessionStartAt);
	const timeLabel = formatDriveSessionFolderTimeLabel(sessionStartAt, true);

	return `${sessionNumber} - ${dateLabel} (${timeLabel})`;
}

export function formatDriveClientFolderName(input: { accountName: string; contactName: string }) {
	const clientName = input.accountName.trim() || input.contactName.trim();

	return `${clientName} (VV Studios)`;
}

export function formatDriveSessionMediaFolderName(
	folderType: "Raw Media" | "Deliverables",
	sessionStartAt: number
) {
	const dateParts = new Intl.DateTimeFormat("en-AU", {
		timeZone: STUDIO_TIME_ZONE,
		day: "numeric",
		month: "numeric",
		year: "2-digit"
	}).formatToParts(sessionStartAt);

	const valueByType = Object.fromEntries(dateParts.map((part) => [part.type, part.value]));

	return `${folderType} (${valueByType.day}.${valueByType.month}.${valueByType.year})`;
}
