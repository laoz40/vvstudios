import { useSyncExternalStore } from "react";

const listeners = new Set<() => void>();

let now = Date.now();

let stop: (() => void) | null = null;

function tick() {
	now = Date.now();

	for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
	listeners.add(listener);

	if (!stop) {
		tick();
		const interval = setInterval(tick, 60_000);

		const onVisible = () => {
			if (document.visibilityState === "visible") tick();
		};

		document.addEventListener("visibilitychange", onVisible);
		window.addEventListener("focus", tick);

		stop = () => {
			clearInterval(interval);
			document.removeEventListener("visibilitychange", onVisible);
			window.removeEventListener("focus", tick);
			stop = null;
		};
	}

	return () => {
		listeners.delete(listener);

		if (listeners.size === 0) stop?.();
	};
}

const getSnapshot = () => now;

/** Shared reactive clock (ms) that ticks every minute and on tab focus. */
export function useNow() {
	return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
