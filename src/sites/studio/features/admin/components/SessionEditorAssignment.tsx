import type { FunctionReturnType } from "convex/server";
import { ConvexError } from "convex/values";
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

type ActiveEditorsResult = FunctionReturnType<typeof api.sessions.admin.listActiveEditors>;

type ActiveEditor = NonNullable<ActiveEditorsResult[1]>[number];

type SessionEditorAssignmentProps = { isMenuOpen: boolean; session: SessionRecord };

type AssignmentConfirmation =
	| { status: "closed" }
	| { status: "open"; nextEditor: ActiveEditor | null };

type AssignmentError =
	| NonNullable<FunctionReturnType<typeof api.sessions.admin.assignSessionEditor>[0]>
	| UnexpectedError;

const UNASSIGNED_VALUE = "__unassigned__";

function activeEditorsFromResult(result: ActiveEditorsResult | undefined) {
	if (result === undefined) return undefined;

	const [error, editors] = result;

	if (error) throw new ConvexError(error);

	return editors;
}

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

type EditorSelectProps = {
	activeEditors: ActiveEditor[];
	isLoadingEditors: boolean;
	session: SessionRecord;
	isSaving: boolean;
	onSelect: (value: string) => void;
};

function EditorSelect({
	activeEditors,
	isLoadingEditors,
	session,
	isSaving,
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

	return (
		<Select
			value={assignedEditorTokenIdentifier ?? UNASSIGNED_VALUE}
			disabled={isSaving}
			onValueChange={onSelect}>
			<SelectTrigger
				size="sm"
				className="w-full bg-background/60 dark:bg-background/60 dark:hover:bg-background/60"
				aria-label={`Editor assigned to ${session.name}`}
				onPointerDown={(event) => {
					event.preventDefault();
				}}>
				{isSaving ? (
					<>
						<LoaderCircle className="animate-spin" />
						Assigning
					</>
				) : (
					<SelectValue placeholder="No editor assigned" />
				)}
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

function useAdminNotesDraft(notes: string | undefined) {
	const [adminNotes, setAdminNotes] = useState(notes ?? "");
	const [previousNotes, setPreviousNotes] = useState(notes);

	if (previousNotes !== notes) {
		setPreviousNotes(notes);
		setAdminNotes(notes ?? "");
	}

	return [adminNotes, setAdminNotes] as const;
}

export function SessionEditorAssignment({ isMenuOpen, session }: SessionEditorAssignmentProps) {
	const assignSessionEditor = useMutation(api.sessions.admin.assignSessionEditor);

	const activeEditorsResult = useQuery(
		api.sessions.admin.listActiveEditors,
		isMenuOpen ? {} : "skip"
	);

	const activeEditors = activeEditorsFromResult(activeEditorsResult) ?? [];
	const isLoadingEditors = isMenuOpen && activeEditorsResult === undefined;
	const [isSaving, setIsSaving] = useState(false);
	const dialogTitleRef = useRef<HTMLHeadingElement>(null);
	const [editorDueDate, setEditorDueDate] = useState("");
	const [adminNotes, setAdminNotes] = useAdminNotesDraft(session.adminNotes);

	const [confirmation, setConfirmation] = useState<AssignmentConfirmation>({ status: "closed" });

	const currentEditor = activeEditors.find(
		(editor) => editor.tokenIdentifier === session.assignedEditorTokenIdentifier
	);

	function requestAssignment(selectedValue: string) {
		const nextEditor =
			selectedValue === UNASSIGNED_VALUE
				? null
				: (activeEditors.find((editor) => editor.tokenIdentifier === selectedValue) ?? null);

		if (selectedValue !== UNASSIGNED_VALUE && nextEditor === null) {
			toast.error("That editor is no longer available.");

			return;
		}

		setEditorDueDate(
			session.editorDueDate ??
				getSydneyDateValue(new Date(getEditorEditDueAt(session.sessionStartAt)))
		);
		setConfirmation({ status: "open", nextEditor });
	}

	async function confirmAssignment() {
		if (confirmation.status !== "open") return;

		setIsSaving(true);

		const editorTokenIdentifier = confirmation.nextEditor?.tokenIdentifier ?? null;

		const [error] = await tryCatch(
			assignSessionEditor({
				bookingId: session._id,
				editorTokenIdentifier,
				adminNotes,
				editorDueDate: editorDueDate || undefined
			})
		);

		setIsSaving(false);

		if (error === null) {
			setConfirmation({ status: "closed" });
			toast.success(editorTokenIdentifier === null ? "Editor unassigned." : "Editor assigned.");

			return;
		}

		showAssignmentError(error);
	}

	const nextEditor = confirmation.status === "open" ? confirmation.nextEditor : null;

	const isReassignment = currentEditor !== undefined;
	let dialogTitle = "Assign editor?";

	if (isReassignment) dialogTitle = nextEditor === null ? "Unassign editor?" : "Reassign editor?";

	const confirmButtonLabel = nextEditor === null ? "Confirm unassignment" : "Confirm assignment";

	return (
		<>
			<EditorSelect
				activeEditors={activeEditors}
				isLoadingEditors={isLoadingEditors}
				session={session}
				isSaving={isSaving}
				onSelect={requestAssignment}
			/>

			<Dialog
				open={confirmation.status === "open"}
				onOpenChange={(open) => {
					if (!open && !isSaving) setConfirmation({ status: "closed" });
				}}>
				<DialogContent
					className="sm:max-w-md"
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
						{currentEditor ? (
							<EditorDetails
								editor={currentEditor}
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
								<FieldLabel htmlFor={`assignment-due-date-${session._id}`}>Due date</FieldLabel>
								<Input
									id={`assignment-due-date-${session._id}`}
									type="date"
									value={editorDueDate}
									disabled={isSaving}
									aria-describedby={`assignment-due-date-help-${session._id}`}
									onChange={(event) => setEditorDueDate(event.target.value)}
								/>
								<FieldDescription id={`assignment-due-date-help-${session._id}`}>
									Default is {EDITOR_EDIT_DUE_DAYS_AFTER_SESSION} days after the session.
								</FieldDescription>
							</Field>
						) : null}
						<Field>
							<FieldLabel htmlFor={`assignment-admin-notes-${session._id}`}>Admin notes</FieldLabel>
							<Textarea
								id={`assignment-admin-notes-${session._id}`}
								className="min-h-40"
								value={adminNotes}
								disabled={isSaving}
								placeholder="Add instructions for the editor..."
								onChange={(event) => setAdminNotes(event.target.value)}
							/>
						</Field>
					</div>

					<DialogFooter>
						<Button
							variant="outline"
							disabled={isSaving}
							onClick={() => setConfirmation({ status: "closed" })}>
							Cancel
						</Button>
						<Button
							variant={isReassignment ? "destructive" : "default"}
							disabled={isSaving}
							onClick={() => void confirmAssignment()}>
							{isSaving ? (
								<>
									<LoaderCircle
										data-icon="inline-start"
										className="animate-spin"
									/>
									Assigning
								</>
							) : (
								confirmButtonLabel
							)}
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		</>
	);
}
