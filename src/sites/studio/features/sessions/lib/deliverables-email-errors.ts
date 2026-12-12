const DELIVERABLES_EMAIL_ERRORS = new Map<string, string>([
	["NOT_AUTHENTICATED", "You are not signed in."],
	["NOT_AUTHORIZED", "You do not have access to send deliverables emails."],
	["BOOKING_NOT_FOUND", "That session no longer exists."],
	["EDIT_NOT_FOUND", "That edit no longer exists."],
	[
		"INVALID_EDIT_STATUS",
		"The status of this edit has changed. Check the edit before trying again."
	],
	[
		"INVALID_REVISION_ROUNDS",
		"One or more selected revision rounds are no longer available to deliver. Refresh and try again."
	],
	["EDIT_EMAIL_IN_PROGRESS", "An email is already being sent for this edit."],
	["SESSION_NOT_ASSIGNED_TO_EDITOR", "This session is not eligible for a deliverables email."],
	["SESSION_NOT_CONFIRMED", "This session is not eligible for a deliverables email."],
	["SESSION_NOT_IN_PAST", "This session is not eligible for a deliverables email."],
	["DELIVERABLES_FOLDER_EMPTY", "Deliverables is empty. Add the finished files before sending."],
	["EMAIL_RENDER_FAILED", "Unable to send deliverables email."],
	["EMAIL_REQUEST_FAILED", "Unable to send deliverables email."],
	["EMAIL_RESPONSE_FAILED", "Unable to send deliverables email."]
]);

export function deliverablesEmailErrorToast(reason: string) {
	const driveError = getDeliverablesDriveErrorToast(reason);

	if (driveError !== undefined) return driveError;

	return (
		DELIVERABLES_EMAIL_ERRORS.get(reason) ??
		"Something went wrong while sending the deliverables email."
	);
}

function getDeliverablesDriveErrorToast(reason: string): string | undefined {
	switch (reason) {
		case "GOOGLE_DRIVE_AUTH_FAILED":
			return "Couldn't access Google Drive. Try again.";
		case "GOOGLE_DRIVE_FOLDER_MISSING":
			return "This session has no Deliverables folder yet.";
		case "GOOGLE_DRIVE_FOLDER_CREATE_FAILED":
		case "GOOGLE_DRIVE_FOLDER_RESPONSE_INVALID":
		case "GOOGLE_DRIVE_FOLDER_LOOKUP_FAILED":
		case "GOOGLE_DRIVE_FOLDER_RENAME_FAILED":
		case "GOOGLE_DRIVE_FOLDER_DELETE_FAILED":
			return "Couldn't access the Deliverables folder. Try again.";
		case "GOOGLE_DRIVE_PERMISSION_CREATE_FAILED":
		case "GOOGLE_DRIVE_PERMISSION_DELETE_FAILED":
		case "GOOGLE_DRIVE_PERMISSION_LOOKUP_FAILED":
		case "GOOGLE_DRIVE_PERMISSION_RESPONSE_INVALID":
		case "GOOGLE_DRIVE_SHARE_TARGET_MISSING":
			return "Couldn't create a viewable Deliverables link. Try again.";
		default:
			return undefined;
	}
}
