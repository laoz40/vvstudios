import type { ReactNode } from "react";
import { MousePointer2 } from "lucide-react";

export function HandbookPreviewPointer() {
	return (
		<MousePointer2
			aria-hidden
			className="pointer-events-none absolute -right-1.5 -bottom-1.5 z-10 size-5 fill-primary text-primary-foreground drop-shadow-sm"
		/>
	);
}

export function HandbookPreviewTarget({ children }: { children: ReactNode }) {
	return (
		<span className="relative inline-flex">
			{children}
			<HandbookPreviewPointer />
		</span>
	);
}
