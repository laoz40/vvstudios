import { MousePointer2 } from "lucide-react";

export function HandbookPreviewPointer() {
	return (
		<MousePointer2
			aria-hidden
			className="pointer-events-none absolute -right-2 -bottom-2 z-10 size-5 fill-primary text-primary-foreground drop-shadow-sm"
		/>
	);
}
