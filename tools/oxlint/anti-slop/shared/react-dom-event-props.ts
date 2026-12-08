import type { ESTree } from "@oxlint/plugins";
import type { DOMAttributes } from "react";

// React's DOM event props also appear on components that forward them.
const eventsWithCapture = [
	"onAbort",
	"onAnimationEnd",
	"onAnimationIteration",
	"onAnimationStart",
	"onAuxClick",
	"onBeforeInput",
	"onBlur",
	"onCanPlay",
	"onCanPlayThrough",
	"onChange",
	"onClick",
	"onCompositionEnd",
	"onCompositionStart",
	"onCompositionUpdate",
	"onContextMenu",
	"onCopy",
	"onCut",
	"onDoubleClick",
	"onDrag",
	"onDragEnd",
	"onDragEnter",
	"onDragExit",
	"onDragLeave",
	"onDragOver",
	"onDragStart",
	"onDrop",
	"onDurationChange",
	"onEmptied",
	"onEncrypted",
	"onEnded",
	"onError",
	"onFocus",
	"onGotPointerCapture",
	"onInput",
	"onInvalid",
	"onKeyDown",
	"onKeyPress",
	"onKeyUp",
	"onLoad",
	"onLoadedData",
	"onLoadedMetadata",
	"onLoadStart",
	"onLostPointerCapture",
	"onMouseDown",
	"onMouseMove",
	"onMouseOut",
	"onMouseOver",
	"onMouseUp",
	"onPaste",
	"onPause",
	"onPlay",
	"onPlaying",
	"onPointerCancel",
	"onPointerDown",
	"onPointerMove",
	"onPointerOut",
	"onPointerOver",
	"onPointerUp",
	"onProgress",
	"onRateChange",
	"onReset",
	"onScroll",
	"onScrollEnd",
	"onSeeked",
	"onSeeking",
	"onSelect",
	"onStalled",
	"onSubmit",
	"onSuspend",
	"onTimeUpdate",
	"onTouchCancel",
	"onTouchEnd",
	"onTouchMove",
	"onTouchStart",
	"onTransitionCancel",
	"onTransitionEnd",
	"onTransitionRun",
	"onTransitionStart",
	"onVolumeChange",
	"onWaiting",
	"onWheel"
] satisfies readonly (keyof DOMAttributes<unknown>)[];

const eventsWithoutCapture = [
	"onBeforeToggle",
	"onMouseEnter",
	"onMouseLeave",
	"onPointerEnter",
	"onPointerLeave",
	"onToggle"
] satisfies readonly (keyof DOMAttributes<unknown>)[];

const domEventProps = new Set<string>([
	...eventsWithCapture,
	...eventsWithCapture.map((prop) => `${prop}Capture`),
	...eventsWithoutCapture
]);

export function isReactDomEventProp({ name, parent }: ESTree.JSXAttribute): boolean {
	if (name.type !== "JSXIdentifier") return false;
	if (domEventProps.has(name.name)) return true;
	if (parent.type !== "JSXOpeningElement" || parent.name.type !== "JSXIdentifier") return false;

	switch (parent.name.name) {
		case "dialog":
			return name.name === "onCancel" || name.name === "onClose";
		case "video":
			return name.name === "onResize" || name.name === "onResizeCapture";
		default:
			return false;
	}
}
