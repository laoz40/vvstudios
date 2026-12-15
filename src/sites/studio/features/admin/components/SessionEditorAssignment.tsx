import {
	openSessionAssignmentModal,
	type ActiveEditor
} from "#studio/features/admin/lib/admin-session-modal-store";
import type { FunctionReturnType } from "convex/server";
import { useRef, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "#/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogFooter,
	DialogHeader,
	DialogTitle
} from "#/components/ui/dialog";
import {
	Select,
	SelectContent,
	SelectGroup,
	SelectItem,
	SelectTrigger,
	SelectValue
} from "#/components/ui/select";
import { api } from "#convex/_generated/api";
import { Input } from "#/components/ui/input";
import {
	EDITOR_EDIT_DUE_DAYS_AFTER_SESSION,
	getEditorEditDueAt
} from "#/domain/booking/editor-due";
import { getSydneyDateValue } from "#studio/lib/bookingdatetime";
import { Field, FieldDescription, FieldLabel } from "#/components/ui/field";
import { Textarea } from "#/components/ui/textarea";
import { exhaustiveCheck, tryCatch, type UnexpectedError } from "#/lib/result";
import type { SessionRecord } from "#studio/features/admin/lib/admin-sessions";

type AssignmentError =
	| NonNullable<FunctionReturnType<typeof api.sessions.admin.assignSessionEditor>[0]>
	| UnexpectedError;

const UNASSIGNED_VALUE = "__unassigned__";

function showAssignmentError(error: AssignmentError) {
	const reason = error.reason;

	switch (reason) {
		case "BOOKING_NOT_FOUND":
			toast.error("This session no longer exists.");

			return;
		case "INVALID_EDITOR_DUE_DATE":
			toast.error("Choose a valid due date.");

			return;
		case "EDITOR_NOT_ACTIVE":
			toast.error("That editor is no longer active.");

			return;
		case "SESSION_NOT_ASSIGNABLE":
			toast.error("Editors can only be assigned to confirmed sessions.");

			return;
		case "NOT_AUTHENTICATED":
			toast.error("Please sign in again.");

			return;
		case "NOT_AUTHORIZED":
			toast.error("You do not have permission to assign editors.");

			return;
		case "UNEXPECTED_ERROR":
			toast.error("Unable to update the editor assignment.");

			return;
		default:
			exhaustiveCheck(reason);
	}
}

function EditorDetails({ editor, label }: { editor: ActiveEditor; label: string }) {
	const hasOtherAssignedJobs = editor.workStatus === "assigned" || editor.workStatus === "editing";

	return (
		<div className="flex flex-col gap-2 rounded-lg border p-3">
			<p className="text-sm font-medium">{label}</p>
			<div className="grid grid-cols-2 gap-x-3 gap-y-1 text-sm">
				<span className="text-muted-foreground">Name</span>
				<span>{editor.displayName || "Unnamed editor"}</span>
				<span className="text-muted-foreground">Email</span>
				<span className="break-all">{editor.email}</span>
				<span className="text-muted-foreground">Total jobs</span>
				<span>{editor.totalEdits}</span>
				<span className="text-muted-foreground">Has other jobs assigned</span>
				<span>{hasOtherAssignedJobs ? "Yes" : "No"}</span>
			</div>
		</div>
	);
}

interface EditorSelectProps {
	activeEditors: ActiveEditor[];
	isLoadingEditors: boolean;
	isEditorListUnavailable: boolean;
	session: {
		name: SessionRecord["name"];
		assignedEditorTokenIdentifier?: SessionRecord["assignedEditorTokenIdentifier"];
	};
	onSelect: (value: string) => void;
}

export function EditorSelect({
	activeEditors,
	isLoadingEditors,
	isEditorListUnavailable,
	session,
	onSelect
}: EditorSelectProps) {
	const assignedEditorTokenIdentifier = session.assignedEditorTokenIdentifier;

	if (isLoadingEditors) {
		return (
			<div
				aria-busy="true"
				className="flex h-8 w-full items-center gap-2 rounded-md border border-input bg-background/60 px-3 text-sm text-muted-foreground opacity-50 dark:bg-background/60">
				<LoaderCircle className="animate-spin" />
				Loading editors
			</div>
		);
	}

	if (isEditorListUnavailable) {
		return (
			<p
				role="status"
				className="text-sm text-muted-foreground">
				Unable to load editors.
			</p>
		);
	}

	return (
		<Select
			value={assignedEditorTokenIdentifier ?? UNASSIGNED_VALUE}
			onValueChange={onSelect}>
			<SelectTrigger
				size="sm"
				className="w-full bg-background/60 dark:bg-background/60 dark:hover:bg-background/60"
				aria-label={`Editor assigned to ${session.name}`}
				onPointerDown={(event) => {
					event.preventDefault();
				}}>
				<SelectValue placeholder="No editor assigned" />
			</SelectTrigger>
			<SelectContent className="bg-background">
				<SelectGroup>
					<SelectItem value={UNASSIGNED_VALUE}>No editor assigned</SelectItem>
					{activeEditors.map((editor) => (
						<SelectItem
							key={editor.tokenIdentifier}
							value={editor.tokenIdentifier}>
							{editor.displayName || editor.email}
						</SelectItem>
					))}
				</SelectGroup>
			</SelectContent>
		</Select>
	);
}

export function SessionEditorAssignment({
	isMenuOpen,
	session
}: {
	isMenuOpen: boolean;
	session: SessionRecord;
}) {
	const activeEditorsResult = useQuery(
		api.sessions.admin.listActiveEditors,
		isMenuOpen ? {} : "skip"
	);

	const activeEditors = activeEditorsResult?.[1] ?? [];

	function requestAssignment(selectedValue: string) {
		const nextEditor =
			activeEditors.find((editor) => editor.tokenIdentifier === selectedValue) ?? null;

		if (selectedValue !== UNASSIGNED_VALUE && nextEditor === null) {
			toast.error("That editor is no longer available.");

			return;
		}

		openSessionAssignmentModal({
			session,
			nextEditor,
			currentEditor: activeEditors.find(
				(editor) => editor.tokenIdentifier === session.assignedEditorTokenIdentifier
			)
		});
	}

	return (
		<EditorSelect
			activeEditors={activeEditors}
			isLoadingEditors={activeEditorsResult === undefined}
			isEditorListUnavailable={Boolean(activeEditorsResult?.[0])}
			session={session}
			onSelect={requestAssignment}
		/>
	);
}

export function SessionEditorAssignmentDialog({
	session,
	nextEditor,
	currentEditor,
	onClose
}: {
	session: SessionRecord;
	nextEditor: ActiveEditor | null;
	currentEditor: ActiveEditor | undefined;
	onClose: () => void;
}) {
	const assignSessionEditor = useMutation(api.sessions.admin.assignSessionEditor);
	const activeEditorsResult = useQuery(api.sessions.admin.listActiveEditors, {});

	const availableEditors = activeEditorsResult?.[1] ?? (currentEditor ? [currentEditor] : []);

	const assignedEditor = availableEditors.find(
		(editor) => editor.tokenIdentifier === session.assignedEditorTokenIdentifier
	);

	const [isSaving, setIsSaving] = useState(false);

	async function confirmAssignment(editorDueDate: string, brief: string) {
		setIsSaving(true);
		const editorTokenIdentifier = nextEditor?.tokenIdentifier ?? null;

		const [error] = await tryCatch(
			assignSessionEditor({
				bookingId: session._id,
				editorTokenIdentifier,
				adminNotes: brief,
				editorDueDate: editorDueDate || undefined
			})
		);

		setIsSaving(false);

		if (error === null) {
			onClose();
			toast.success(editorTokenIdentifier === null ? "Editor unassigned." : "Editor assigned.");

			return;
		}

		showAssignmentError(error);
	}

	return (
		<EditorAssignmentConfirmation
			sessionId={session._id}
			initialDueDate={
				session.editorDueDate ?? getSydneyDateValue(getEditorEditDueAt(session.sessionStartAt))
			}
			isReassignment={session.assignedEditorTokenIdentifier !== undefined}
			assignedEditor={assignedEditor}
			nextEditor={nextEditor}
			isSaving={isSaving}
			onClose={onClose}
			onConfirm={(dueDate, brief) => void confirmAssignment(dueDate, brief)}
		/>
	);
}

export function EditorAssignmentConfirmation({
	sessionId,
	initialDueDate,
	isReassignment,
	assignedEditor,
	nextEditor,
	isSaving = false,
	onClose,
	onConfirm
}: {
	sessionId: string;
	initialDueDate: string;
	isReassignment: boolean;
	assignedEditor: ActiveEditor | undefined;
	nextEditor: ActiveEditor | null;
	isSaving?: boolean;
	onClose: () => void;
	onConfirm: (dueDate: string, brief: string) => void;
}) {
	const dialogTitleRef = useRef<HTMLHeadingElement>(null);
	const [editorDueDate, setEditorDueDate] = useState(initialDueDate);
	const [brief, setBrief] = useState("");

	let dialogTitle = "Assign editor?";

	if (isReassignment) dialogTitle = nextEditor === null ? "Unassign editor?" : "Reassign editor?";

	const confirmButtonLabel = nextEditor === null ? "Confirm unassignment" : "Confirm assignment";

	return (
		<Dialog
			open
			onOpenChange={(open) => {
				if (!open && !isSaving) onClose();
			}}>
			<DialogContent
				onOpenAutoFocus={(event) => {
					event.preventDefault();
					dialogTitleRef.current?.focus();
				}}>
				<DialogHeader>
					<DialogTitle
						ref={dialogTitleRef}
						tabIndex={-1}>
						{dialogTitle}
					</DialogTitle>
				</DialogHeader>

				<div className="flex flex-col gap-3">
					{assignedEditor ? (
						<EditorDetails
							editor={assignedEditor}
							label="Currently assigned"
						/>
					) : null}
					{nextEditor ? (
						<EditorDetails
							editor={nextEditor}
							label={isReassignment ? "Switching to" : "Assigning"}
						/>
					) : (
						<p className="rounded-lg border p-3 text-sm text-muted-foreground">
							This session will have no editor assigned.
						</p>
					)}
					{nextEditor ? (
						<Field>
							<FieldLabel htmlFor={`assignment-due-date-${sessionId}`}>Due date</FieldLabel>
							<Input
								id={`assignment-due-date-${sessionId}`}
								type="date"
								value={editorDueDate}
								disabled={isSaving}
								aria-describedby={`assignment-due-date-help-${sessionId}`}
								onChange={(event) => setEditorDueDate(event.target.value)}
							/>
							<FieldDescription id={`assignment-due-date-help-${sessionId}`}>
								Default is {EDITOR_EDIT_DUE_DAYS_AFTER_SESSION} days after the session.
							</FieldDescription>
						</Field>
					) : null}
					{nextEditor ? (
						<Field>
							<FieldLabel htmlFor={`assignment-admin-notes-${sessionId}`}>
								Assignment brief (optional)
							</FieldLabel>
							<Textarea
								id={`assignment-admin-notes-${sessionId}`}
								className="min-h-40"
								value={brief}
								disabled={isSaving}
								placeholder="Add instructions for the editor..."
								onChange={(event) => setBrief(event.target.value)}
							/>
							<FieldDescription>The brief appears in Messages for this session.</FieldDescription>
						</Field>
					) : null}
				</div>
				<DialogFooter>
					<Button
						variant="outline"
						disabled={isSaving}
						onClick={onClose}>
						Cancel
					</Button>
					<Button
						variant={isReassignment ? "destructive" : "default"}
						disabled={isSaving}
						onClick={() => onConfirm(editorDueDate, brief)}>
						{isSaving ? (
							<>
								<LoaderCircle
									data-icon="inline-start"
									className="animate-spin"
								/>
								{nextEditor === null ? "Unassigning" : "Assigning"}
							</>
						) : (
							confirmButtonLabel
						)}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
