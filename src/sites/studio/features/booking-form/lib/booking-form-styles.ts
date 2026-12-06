import { cn } from "#/lib/utils";

export const sectionHeadingClassName = "text-base font-semibold text-primary";

export const transitionClassName =
	"transform-gpu transition-[transform,border-color,background-color,color] duration-200 ease-in";

const cardHoverClassName = "hover:border-primary/40 hover:bg-primary/10";

const cardSelectedClassName = "border-primary/40 bg-primary/10";

const textIdleClassName = "text-foreground/80";

const textSelectedClassName = "text-foreground";

const footerBaseClassName = "bg-input/30";

const footerHoverClassName = "group-hover:bg-primary/10";

const footerSelectedClassName = "bg-primary/10";

export const fieldSetClassName = "gap-5 md:gap-6";

export const fieldStackClassName = "gap-1 md:gap-2";

export const sectionLegendClassName = `${sectionHeadingClassName} mb-2 md:mb-3`;

export const formControlShadowClassName = "shadow-lg shadow-background/25";

export const selectablePillButtonClassName =
	"rounded-lg border border-border bg-input/30 text-foreground/85 text-sm font-medium tracking-wider shadow-md transition-all duration-200 ease-in hover:bg-secondary hover:text-primary";

export function getCardStateClassName(isSelected: boolean) {
	return cn(cardHoverClassName, isSelected && cardSelectedClassName);
}

export function getTextStateClassName(isSelected: boolean) {
	return isSelected ? textSelectedClassName : textIdleClassName;
}

export function getFooterStateClassName(isSelected: boolean) {
	return cn(footerBaseClassName, isSelected ? footerSelectedClassName : footerHoverClassName);
}

export function getRevealMotionProps(shouldReduceMotion: boolean) {
	if (shouldReduceMotion) {
		return {
			initial: { height: 0 },
			animate: { height: "auto" },
			exit: { height: 0 },
			transition: { duration: 0 }
		} as const;
	}

	return {
		initial: { height: 0, opacity: 0, y: -8 },
		animate: { height: "auto", opacity: 1, y: 0 },
		exit: { height: 0, opacity: 0, y: -8 },
		transition: { duration: 0.2, ease: "easeOut" }
	} as const;
}
