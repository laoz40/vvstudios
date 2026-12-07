import { useEffect } from "react";

/**
 * Run a one-time external synchronization on mount with optional cleanup on unmount.
 *
 * Prefer derived values, event handlers, TanStack Query, useSyncExternalStore,
 * React 19 ref cleanups, or key-based remounts before reaching for this escape hatch.
 */
export function useMountEffect(effect: () => void | (() => void)) {
	useEffect(effect, []);
}
