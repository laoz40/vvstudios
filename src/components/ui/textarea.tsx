import * as React from "react";

import { cn } from "#/lib/utils";

function Textarea({
	className,
	size = "default",
	variant = "default",
	...props
}: React.ComponentProps<"textarea"> & {
	size?: "default" | "compact";
	variant?: "default" | "plain";
}) {
	return (
		<textarea
			data-slot="textarea"
			className={cn(
				"flex field-sizing-content w-full max-w-full min-w-0 bg-transparent text-base font-normal outline-none [overflow-wrap:anywhere] placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50",
				variant === "plain"
					? "min-h-8 resize-none py-1 leading-6"
					: cn(
							"min-h-16 resize-y rounded-md border px-3 shadow-xs transition-[color,box-shadow] focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 md:text-sm dark:bg-input/30 dark:aria-invalid:ring-destructive/40",
							size === "compact" ? "py-1.5" : "py-2"
						),
				className
			)}
			{...props}
		/>
	);
}

export { Textarea };
