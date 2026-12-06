const DAY_MS = 24 * 60 * 60 * 1000;

export function getEditorEditDueSubtitleClassName(
	dueAt: number,
	view: "edits" | "history",
	now = new Date()
) {
	if (view === "history") {
		return "text-muted-foreground";
	}

	const msUntilDue = dueAt - now.getTime();

	if (msUntilDue >= 4 * DAY_MS) {
		return "text-primary";
	}

	if (msUntilDue >= 2 * DAY_MS) {
		return "text-orange";
	}

	return "text-destructive";
}
