import { parseAdminSearchQuery } from "#/domain/admin-search/adminSearchQuery";

export type AdminSearchNarrowField =
	| { exactMatch?: false; exactMatchHint?: undefined; label: string; prefix: string }
	| { exactMatch: true; exactMatchHint: string; label: string; prefix: string };

const ADMIN_SEARCH_NARROW_FIELD_MAP = {
	name: { prefix: "name", label: "Name" },
	account: { prefix: "account", label: "Account" },
	email: {
		prefix: "email",
		label: "Email",
		exactMatch: true,
		exactMatchHint: "* Requires exact match (e.g. alex@studio.com)"
	},
	phone: {
		prefix: "phone",
		label: "Phone",
		exactMatch: true,
		exactMatchHint: "* Requires exact match (e.g. 0412 345 678)"
	},
	receipt: {
		prefix: "receipt",
		label: "Receipt",
		exactMatch: true,
		exactMatchHint: "* Requires exact match (e.g. VV-20260327-ABCD)"
	},
	ig: { prefix: "ig", label: "IG" },
	editor: { prefix: "editor", label: "Editor" },
	abn: {
		prefix: "abn",
		label: "ABN",
		exactMatch: true,
		exactMatchHint: "* Requires exact match (11 digits)"
	},
	date: {
		prefix: "date",
		label: "Date",
		exactMatch: true,
		exactMatchHint: "* Requires exact format (e.g. today, 12/04/2026, apr 2026)"
	}
} as const satisfies Record<string, AdminSearchNarrowField>;

export const ADMIN_SESSION_SEARCH_NARROW_FIELDS: AdminSearchNarrowField[] = [
	ADMIN_SEARCH_NARROW_FIELD_MAP.name,
	ADMIN_SEARCH_NARROW_FIELD_MAP.account,
	ADMIN_SEARCH_NARROW_FIELD_MAP.email,
	ADMIN_SEARCH_NARROW_FIELD_MAP.phone,
	ADMIN_SEARCH_NARROW_FIELD_MAP.receipt,
	ADMIN_SEARCH_NARROW_FIELD_MAP.ig,
	ADMIN_SEARCH_NARROW_FIELD_MAP.editor,
	ADMIN_SEARCH_NARROW_FIELD_MAP.abn,
	ADMIN_SEARCH_NARROW_FIELD_MAP.date
];

export const ADMIN_PACKAGE_SEARCH_NARROW_FIELDS: AdminSearchNarrowField[] = [
	ADMIN_SEARCH_NARROW_FIELD_MAP.name,
	ADMIN_SEARCH_NARROW_FIELD_MAP.account,
	ADMIN_SEARCH_NARROW_FIELD_MAP.email,
	ADMIN_SEARCH_NARROW_FIELD_MAP.phone,
	ADMIN_SEARCH_NARROW_FIELD_MAP.receipt,
	ADMIN_SEARCH_NARROW_FIELD_MAP.ig,
	ADMIN_SEARCH_NARROW_FIELD_MAP.abn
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
