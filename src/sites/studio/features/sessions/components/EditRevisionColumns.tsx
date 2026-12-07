import { TableCell, TableHead } from "#/components/ui/table";
import {
	EditFeedbackViewer,
	EditRevisionDots
} from "#studio/features/sessions/components/SessionEditCells";
import type {
	EditRevisionSummary,
	SessionEditWithRevisions
} from "#studio/features/sessions/lib/edit-revisions";

export function EditRevisionColumnHeaders() {
	return (
		<>
			<TableHead className="w-44">Client revisions</TableHead>
			<TableHead>Revision requests</TableHead>
		</>
	);
}

export function EditRevisionColumns({
	edit,
	summary,
	variant
}: {
	edit: SessionEditWithRevisions;
	summary: EditRevisionSummary | undefined;
	variant: "admin" | "editor";
}) {
	return (
		<>
			<TableCell>
				<EditRevisionDots
					dots={summary?.roundDots ?? null}
					editLabel={edit.label}
				/>
			</TableCell>
			<TableCell>
				<EditFeedbackViewer
					edit={edit}
					requiresClipNumber={summary?.requiresClipNumber ?? false}
					roundStatusVariant={variant}
				/>
			</TableCell>
		</>
	);
}
