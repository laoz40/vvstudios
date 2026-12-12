import { useCallback, useRef, type RefObject, type SyntheticEvent } from "react";

export function getFocusableElements(container: HTMLElement) {
	return Array.from(
		container.querySelectorAll<HTMLElement>(
			'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), iframe, embed, object, [contenteditable="true"], [tabindex]:not([tabindex="-1"])'
		)
	).filter((element) => !element.hasAttribute("disabled") && !element.getAttribute("aria-hidden"));
}

export function useModalDialog({
	closeButtonRef,
	initialFocus,
	onDismiss,
	open
}: {
	closeButtonRef: RefObject<HTMLButtonElement | null>;
	initialFocus: "close" | "content";
	onDismiss: () => void;
	open: boolean;
}) {
	const dialogRef = useRef<HTMLDialogElement>(null);

	const attachDialog = useCallback(
		(dialog: HTMLDialogElement | null) => {
			dialogRef.current = dialog;

			if (!dialog || !open) {
				return undefined;
			}

			dialog.showModal();

			const previousOverflow = document.body.style.overflow;
			document.body.style.overflow = "hidden";

			const focusFrame = requestAnimationFrame(() => {
				const closeButton = closeButtonRef.current;

				const focusTarget =
					initialFocus === "close"
						? closeButton
						: getFocusableElements(dialog).find((element) => element !== closeButton);

				focusTarget?.focus();
			});

			return () => {
				cancelAnimationFrame(focusFrame);
				document.body.style.overflow = previousOverflow;
				dialog.close();
				dialogRef.current = null;
			};
		},
		[closeButtonRef, initialFocus, open]
	);

	function onDialogClose(event: SyntheticEvent<HTMLDialogElement>) {
		// close() queues an event, which can arrive after Strict Mode reattaches and reopens the dialog.
		if (open && !event.currentTarget.open) {
			onDismiss();
		}
	}

	return { attachDialog, dialogRef, onDialogClose };
}
