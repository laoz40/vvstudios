import { useEffect, useState, type RefObject } from "react";

type UseCompleteBookingShortcutParams = {
	completeBookingTargetRef: RefObject<HTMLElement | null>;
	dateTimeSectionRef: RefObject<HTMLElement | null>;
	isDateTimeIncomplete: boolean;
	visible: boolean;
};

export function useCompleteBookingShortcut({
	completeBookingTargetRef,
	dateTimeSectionRef,
	isDateTimeIncomplete,
	visible
}: UseCompleteBookingShortcutParams) {
	const [hasReachedCompleteBooking, setHasReachedCompleteBooking] = useState(false);

	// Track whether the submit section is visible only while the scroll cue is shown.
	useEffect(() => {
		if (!visible) {
			return undefined;
		}

		const updateHasReachedCompleteBooking = () => {
			const completeBookingTarget = completeBookingTargetRef.current;

			if (!completeBookingTarget) {
				setHasReachedCompleteBooking(false);

				return;
			}

			const hasReached = completeBookingTarget.getBoundingClientRect().top <= window.innerHeight;

			setHasReachedCompleteBooking((current) => (current === hasReached ? current : hasReached));
		};

		updateHasReachedCompleteBooking();
		window.addEventListener("scroll", updateHasReachedCompleteBooking, { passive: true });
		window.addEventListener("resize", updateHasReachedCompleteBooking);

		return () => {
			window.removeEventListener("scroll", updateHasReachedCompleteBooking);
			window.removeEventListener("resize", updateHasReachedCompleteBooking);
		};
	}, [completeBookingTargetRef, visible]);

	function handleScrollToCompleteBooking() {
		const scrollTarget = isDateTimeIncomplete
			? dateTimeSectionRef.current
			: completeBookingTargetRef.current;

		scrollTarget?.scrollIntoView({
			behavior: "smooth",
			block: isDateTimeIncomplete ? "start" : "center"
		});
	}

	return {
		handleScrollToCompleteBooking,
		hasReachedCompleteBooking: visible && hasReachedCompleteBooking
	};
}
