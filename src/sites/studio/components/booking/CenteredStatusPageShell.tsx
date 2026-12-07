import type { ReactNode } from "react";
import { cn } from "#/lib/utils";

export function CenteredStatusPageShell({
	children,
	className
}: {
	children: ReactNode;
	className?: string;
}) {
	return (
		<main
			className={cn(
				"mx-auto flex min-h-screen w-full max-w-3xl flex-1 flex-col justify-center gap-6 px-4 py-8 sm:gap-8 sm:px-6 sm:py-10",
				className
			)}>
			{children}
		</main>
	);
}
