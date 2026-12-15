import type { FunctionReturnType } from "convex/server";
import type { api } from "#convex/_generated/api";

export type SessionMessage = NonNullable<
	FunctionReturnType<typeof api.sessions.messages.list>[1]
>[number];

export const messageRoleLabels = { admin: "Admin", editor: "Editor", client: "Client notes" };

export const messageRoleClassNames = {
	admin: "text-destructive",
	editor: "text-primary",
	client: "text-admin-review"
} satisfies Record<SessionMessage["role"], string>;

export function sessionMessageText(message: SessionMessage) {
	return message.role === "client" && !message.text.trim() ? "Client notes cleared" : message.text;
}

const COVERAGE_TOLERANCE_PX = 1;

export type CoverageRange = { start: number; end: number };

export function recordVisibleCoverage(
	existing: readonly CoverageRange[],
	bounds: { bodyTop: number; bodyBottom: number; viewportTop: number; viewportBottom: number }
): CoverageRange[] {
	const height = bounds.bodyBottom - bounds.bodyTop;

	if (height <= 0 || bounds.viewportBottom <= bounds.viewportTop) return [...existing];

	const visibleTop = Math.max(bounds.bodyTop, bounds.viewportTop);
	const visibleBottom = Math.min(bounds.bodyBottom, bounds.viewportBottom);

	if (visibleBottom <= visibleTop) return [...existing];

	const startPx = visibleTop - bounds.bodyTop;
	const endPx = visibleBottom - bounds.bodyTop;

	const nextRange: CoverageRange = {
		start: startPx <= COVERAGE_TOLERANCE_PX ? 0 : startPx / height,
		end: endPx >= height - COVERAGE_TOLERANCE_PX ? 1 : endPx / height
	};

	const gapTolerance = COVERAGE_TOLERANCE_PX / height;
	const sorted = [...existing, nextRange].toSorted((a, b) => a.start - b.start);
	const merged: CoverageRange[] = [];

	for (const range of sorted) {
		const previous = merged.at(-1);

		if (!previous || range.start > previous.end + gapTolerance) {
			merged.push({ ...range });
		} else if (range.end > previous.end) {
			previous.end = range.end;
		}
	}

	return merged;
}

export function isCoverageComplete(ranges: readonly CoverageRange[]) {
	const [only] = ranges;

	return ranges.length === 1 && only !== undefined && only.start === 0 && only.end === 1;
}
