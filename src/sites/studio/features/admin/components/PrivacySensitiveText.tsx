import type { ReactNode } from "react";
import { cn } from "#/lib/utils";
import {
	AdminSearchFieldPopover,
	type AdminSearchFieldPopoverExtraField
} from "#studio/features/admin/components/AdminSearchFieldPopover";
import { useAdminPrivacyMode } from "#studio/features/admin/components/AdminPrivacyMode";

interface PrivacySensitiveTextProps {
	additionalPopoverFields?: AdminSearchFieldPopoverExtraField[];
	children: ReactNode;
	className?: string;
	copyable?: boolean;
	label: string;
	onSearch?: (searchQuery: string) => void;
	rowId: string;
	searchPrefix?: string;
	value: string;
}

export function PrivacySensitiveText({
	additionalPopoverFields,
	children,
	className,
	copyable = true,
	label,
	onSearch,
	rowId,
	searchPrefix,
	value
}: PrivacySensitiveTextProps) {
	const { isPrivacyModeEnabled, isRowRevealed, toggleRowPrivacy } = useAdminPrivacyMode();
	const isBlurred = isPrivacyModeEnabled && !isRowRevealed(rowId);

	const canOpenFieldActions =
		copyable && onSearch !== undefined && searchPrefix !== undefined && searchPrefix.length > 0;

	if (isBlurred) {
		return (
			<button
				type="button"
				className={cn("cursor-pointer text-left", className)}
				onClick={() => toggleRowPrivacy(rowId)}
				aria-label={`Reveal ${label}`}>
				<span className="inline-block max-w-full blur-sm select-none">{children}</span>
			</button>
		);
	}

	if (!canOpenFieldActions) {
		if (!isPrivacyModeEnabled) return <span className={className}>{children}</span>;

		return (
			<button
				type="button"
				className={cn("cursor-pointer text-left select-text", className)}
				onClick={() => toggleRowPrivacy(rowId)}
				aria-label={`Hide ${label}`}>
				{children}
			</button>
		);
	}

	return (
		<AdminSearchFieldPopover
			additionalFields={additionalPopoverFields}
			className={className}
			fieldLabel={label}
			onSearch={onSearch}
			searchPrefix={searchPrefix}
			value={value}>
			{children}
		</AdminSearchFieldPopover>
	);
}
