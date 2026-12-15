import { exhaustiveCheck } from "#/lib/result";

export interface DeliverablesEmailState {
	deliverablesEditorNotesDraft: string;
	markDeliverablesAsSentAfterSending: boolean;
	editorDueDate: string;
	kind: "ready" | "sending" | "repairingStatus" | "statusRepair";
}

type DeliverablesEmailEvent =
	| { type: "notesChanged"; notes: string }
	| { type: "markAsSentChanged"; checked: boolean }
	| { type: "dueDateChanged"; date: string }
	| { type: "sendStarted" }
	| { type: "emailFailed" }
	| { type: "statusUpdateStarted" }
	| { type: "statusUpdateFailed" };

export function createDeliverablesEmailState(editorNotes: string): DeliverablesEmailState {
	return {
		deliverablesEditorNotesDraft: editorNotes,
		markDeliverablesAsSentAfterSending: true,
		editorDueDate: "",
		kind: "ready"
	};
}

export function reduceDeliverablesEmail(
	state: DeliverablesEmailState,
	event: DeliverablesEmailEvent
): DeliverablesEmailState {
	switch (event.type) {
		case "notesChanged":
			return { ...state, deliverablesEditorNotesDraft: event.notes };
		case "dueDateChanged":
			return { ...state, editorDueDate: event.date };
		case "markAsSentChanged":
			return { ...state, markDeliverablesAsSentAfterSending: event.checked };
		case "sendStarted":
			return {
				...state,
				kind:
					state.kind === "statusRepair" || state.kind === "repairingStatus"
						? "repairingStatus"
						: "sending"
			};
		case "emailFailed":
			return { ...state, kind: "ready" };
		case "statusUpdateStarted":
			return { ...state, kind: "repairingStatus" };
		case "statusUpdateFailed":
			return { ...state, kind: "statusRepair" };
		default:
			return exhaustiveCheck(event);
	}
}
