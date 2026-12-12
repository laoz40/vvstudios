const DAY_MS = 24 * 60 * 60 * 1000;

export function getEditorEditDueSubtitleClassName(
	dueAt: number,
	view: "edits" | "history",
	now: Temporal.Instant | number = Temporal.Now.instant()
) {
	if (view === "history") {
		return "text-muted-foreground";
	}

	const nowMs = now instanceof Temporal.Instant ? now.epochMilliseconds : now;
	const msUntilDue = dueAt - nowMs;

	if (msUntilDue >= 4 * DAY_MS) {
		return "text-primary";
	}

	if (msUntilDue >= 2 * DAY_MS) {
		return "text-orange";
	}

	return "text-destructive";
}
