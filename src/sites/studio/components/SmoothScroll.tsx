import { useRef } from "react";
import { useRouter } from "@tanstack/react-router";
import type LenisInstance from "lenis";
import { useMountEffect } from "#/lib/use-mount-effect";

const MOBILE_SCROLL_MEDIA_QUERY = "(max-width: 767.98px)";

function getScrollMarginTop(element: HTMLElement) {
	const scrollMarginTop = window.getComputedStyle(element).scrollMarginTop;
	const parsedScrollMarginTop = Number.parseFloat(scrollMarginTop);

	return Number.isNaN(parsedScrollMarginTop) ? 0 : parsedScrollMarginTop;
}

function scrollToHash(hash: string, lenis: LenisInstance | null) {
	if (!hash) {
		return;
	}

	requestAnimationFrame(() => {
		const target = document.getElementById(hash);

		if (!target) {
			return;
		}

		if (lenis) {
			lenis.scrollTo(target, { force: true, offset: -getScrollMarginTop(target) });

			return;
		}

		target.scrollIntoView({ behavior: "smooth", block: "start" });
	});
}

export function SmoothScroll() {
	const router = useRouter();
	const lenisRef = useRef<LenisInstance | null>(null);

	useMountEffect(() => {
		let isMounted = true;
		let lenis: LenisInstance | null = null;
		let isNavigating = false;

		function syncScrollLock() {
			if (isNavigating || window.getComputedStyle(document.body).overflow === "hidden") {
				lenis?.stop();
			} else {
				lenis?.start();
			}
		}

		const scrollLockObserver = new MutationObserver(syncScrollLock);

		const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
		const mobileScroll = window.matchMedia(MOBILE_SCROLL_MEDIA_QUERY);

		if (!prefersReducedMotion.matches && !mobileScroll.matches) {
			void import("lenis").then(({ default: Lenis }) => {
				if (!isMounted) {
					return;
				}

				lenis = new Lenis({ autoRaf: true, anchors: true });
				lenisRef.current = lenis;
				// A modal body lock does not stop an in-progress Lenis scroll.
				scrollLockObserver.observe(document.body, {
					attributes: true,
					attributeFilter: ["data-scroll-locked", "style"]
				});
				syncScrollLock();
			});
		}

		scrollToHash(router.state.location.hash, lenisRef.current);

		const unsubscribeBeforeNavigate = router.subscribe("onBeforeNavigate", (event) => {
			if (!event.pathChanged || event.toLocation.hash) {
				return;
			}

			isNavigating = true;
			syncScrollLock();
		});

		const unsubscribeBeforeRouteMount = router.subscribe("onBeforeRouteMount", (event) => {
			if (!event.pathChanged || event.toLocation.hash) {
				return;
			}

			isNavigating = false;

			if (lenisRef.current) {
				lenisRef.current.scrollTo(0, { immediate: true, force: true });
				syncScrollLock();

				return;
			}

			window.scrollTo({ top: 0, left: 0, behavior: "instant" });
		});

		const unsubscribeResolved = router.subscribe("onResolved", (event) => {
			if (event.toLocation.hash) {
				scrollToHash(event.toLocation.hash, lenisRef.current);
			}
		});

		return () => {
			isMounted = false;
			scrollLockObserver.disconnect();
			unsubscribeBeforeNavigate();
			unsubscribeBeforeRouteMount();
			unsubscribeResolved();
			lenis?.destroy();
			lenisRef.current = null;
		};
	});

	return null;
}
