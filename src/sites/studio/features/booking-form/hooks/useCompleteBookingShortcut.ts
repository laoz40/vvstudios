import { useSyncExternalStore, type RefObject } from "react";

interface UseCompleteBookingShortcutParams {
	completeBookingTargetRef: RefObject<HTMLElement | null>;
	dateTimeSectionRef: RefObject<HTMLElement | null>;
	isDateTimeIncomplete: boolean;
	visible: boolean;
}

export function useCompleteBookingShortcut({
	completeBookingTargetRef,
	dateTimeSectionRef,
	isDateTimeIncomplete,
	visible
}: UseCompleteBookingShortcutParams) {
	// Track whether the submit section is visible only while the scroll cue is shown.
	const hasReachedCompleteBooking = useSyncExternalStore(
		(onStoreChange) => {
			if (!visible || typeof window === "undefined") {
				return () => {};
			}

			window.addEventListener("scroll", onStoreChange, { passive: true });
			window.addEventListener("resize", onStoreChange);

			return () => {
				window.removeEventListener("scroll", onStoreChange);
				window.removeEventListener("resize", onStoreChange);
			};
		},
		() => {
			if (!visible || typeof window === "undefined") {
				return false;
			}

			const completeBookingTarget = completeBookingTargetRef.current;

			if (!completeBookingTarget) {
				return false;
			}

			return completeBookingTarget.getBoundingClientRect().top <= window.innerHeight;
		},
		() => false
	);

	function handleScrollToCompleteBooking() {
		const scrollTarget = isDateTimeIncomplete
			? dateTimeSectionRef.current
			: completeBookingTargetRef.current;

		scrollTarget?.scrollIntoView({
			behavior: "smooth",
			block: isDateTimeIncomplete ? "start" : "center"
		});
	}

	return { handleScrollToCompleteBooking, hasReachedCompleteBooking };
}
