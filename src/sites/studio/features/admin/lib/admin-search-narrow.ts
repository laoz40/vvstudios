import { parseAdminSearchQuery } from "#/domain/admin-search/adminSearchQuery";

export type AdminSearchNarrowField = { label: string; prefix: string };

export const ADMIN_SESSION_SEARCH_NARROW_FIELDS: AdminSearchNarrowField[] = [
	{ prefix: "name", label: "Name" },
	{ prefix: "account", label: "Account" },
	{ prefix: "email", label: "Email" },
	{ prefix: "phone", label: "Phone" },
	{ prefix: "receipt", label: "Receipt" },
	{ prefix: "ig", label: "IG" },
	{ prefix: "editor", label: "Editor" },
	{ prefix: "abn", label: "ABN" },
	{ prefix: "date", label: "Date" }
];

export const ADMIN_PACKAGE_SEARCH_NARROW_FIELDS: AdminSearchNarrowField[] = [
	{ prefix: "name", label: "Name" },
	{ prefix: "account", label: "Account" },
	{ prefix: "email", label: "Email" },
	{ prefix: "phone", label: "Phone" },
	{ prefix: "receipt", label: "Receipt" },
	{ prefix: "ig", label: "IG" },
	{ prefix: "abn", label: "ABN" }
];

export function getActiveAdminSearchPrefix(
	rawQuery: string,
	narrowFields: readonly AdminSearchNarrowField[]
): string | null {
	const trimmed = rawQuery.trim();
	const colonIndex = trimmed.indexOf(":");

	if (colonIndex === -1) {
		return null;
	}

	const prefix = trimmed.slice(0, colonIndex).trim().toLowerCase();

	return narrowFields.some((field) => field.prefix === prefix) ? prefix : null;
}

export function stripAdminSearchPrefix(rawQuery: string): string {
	const trimmed = rawQuery.trim();

	if (trimmed.length === 0) {
		return "";
	}

	const parsed = parseAdminSearchQuery(trimmed);

	if (parsed.kind !== "blob") {
		return parsed.value;
	}

	const colonIndex = trimmed.indexOf(":");

	if (colonIndex !== -1) {
		const prefix = trimmed.slice(0, colonIndex).trim().toLowerCase();
		const value = trimmed.slice(colonIndex + 1).trim();

		if (
			value.length === 0 &&
			ADMIN_SESSION_SEARCH_NARROW_FIELDS.some((field) => field.prefix === prefix)
		) {
			return "";
		}
	}

	return parsed.text;
}

export function formatAdminSearchNarrowQuery(prefix: string, rawQuery: string): string {
	const value = stripAdminSearchPrefix(rawQuery);

	if (value.length === 0) {
		return `${prefix}:`;
	}

	return `${prefix}:${value}`;
}
