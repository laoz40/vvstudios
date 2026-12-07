import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { X } from "lucide-react";
import { Button } from "#/components/ui/button";
import { getRevealMotionProps } from "#studio/features/booking-form/lib/booking-form-styles";

const sectionCopy = {
	description: "You can reuse your last saved booking information.",
	reuseAction: "Reuse Last Booking Info",
	removeAction: "Delete data?"
} as const;

export interface BookingSavedInfoBannerProps {
	onRemove: () => void;
	onReuse: () => void;
}

export function BookingSavedInfoBanner({ onRemove, onReuse }: BookingSavedInfoBannerProps) {
	const [isDismissed, setIsDismissed] = useState(false);
	const shouldReduceMotion = useReducedMotion();
	const revealMotionProps = getRevealMotionProps(shouldReduceMotion === true);

	return (
		<AnimatePresence>
			{!isDismissed ? (
				<motion.div
					key="saved-booking-info-banner"
					{...revealMotionProps}
					transition={{ ...revealMotionProps.transition, duration: 0.3, ease: "easeOut" }}
					className="-mx-4 overflow-hidden px-4">
					<div className="pt-4 pb-4">
						<section className="relative w-full">
							<div className="relative rounded-lg bg-card shadow-lg shadow-background/25">
								<Button
									type="button"
									variant="ghost"
									size="icon-sm"
									className="absolute -top-3 -right-3 z-10 rounded-full bg-background/80 shadow-sm ring-1 ring-border backdrop-blur"
									aria-label="Hide saved booking info"
									onClick={() => setIsDismissed(true)}>
									<X className="size-4" />
								</Button>
								<div className="flex flex-col gap-4 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
									<p className="text-sm text-foreground">
										{sectionCopy.description}{" "}
										<Button
											type="button"
											variant="link"
											className="studio-accent-link inline h-auto p-0 align-baseline text-sm text-muted-foreground underline-offset-4"
											onClick={onRemove}>
											{sectionCopy.removeAction}
										</Button>
									</p>
									<Button
										type="button"
										size="default"
										className="w-full px-6 text-sm! font-semibold shadow-lg shadow-primary/45 sm:w-auto"
										onClick={onReuse}>
										{sectionCopy.reuseAction}
									</Button>
								</div>
							</div>
						</section>
					</div>
				</motion.div>
			) : null}
		</AnimatePresence>
	);
}
