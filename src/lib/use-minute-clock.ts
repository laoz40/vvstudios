import { useSyncExternalStore } from "react";

const MINUTE_MS = 60_000;

let currentMinuteTimestamp = Math.floor(Date.now() / MINUTE_MS) * MINUTE_MS;

let intervalId: number | null = null;

const listeners = new Set<() => void>();

function notifyListeners() {
	const nextTimestamp = Math.floor(Date.now() / MINUTE_MS) * MINUTE_MS;

	if (nextTimestamp === currentMinuteTimestamp) {
		return;
	}

	currentMinuteTimestamp = nextTimestamp;

	for (const listener of listeners) {
		listener();
	}
}

function subscribeToMinuteClock(listener: () => void) {
	if (listeners.size === 0 && typeof window !== "undefined") {
		currentMinuteTimestamp = Math.floor(Date.now() / MINUTE_MS) * MINUTE_MS;
		intervalId = window.setInterval(notifyListeners, MINUTE_MS);
	}

	listeners.add(listener);

	return () => {
		listeners.delete(listener);

		if (listeners.size === 0 && intervalId !== null && typeof window !== "undefined") {
			window.clearInterval(intervalId);
			intervalId = null;
		}
	};
}

function getMinuteTimestampSnapshot() {
	return currentMinuteTimestamp;
}

/** Subscribe to a shared 1-minute wall-clock timestamp without a component effect. */
export function useMinuteClock(): number {
	return useSyncExternalStore(
		subscribeToMinuteClock,
		getMinuteTimestampSnapshot,
		getMinuteTimestampSnapshot
	);
}
