export function normalizePhone(phone: string): string {
	const digits = phone.trim().replace(/\D/g, "");

	if (digits.startsWith("61") && digits.length >= 11) {
		return `0${digits.slice(2)}`;
	}

	return digits;
}

export function normalizeAbn(abn: string): string {
	return abn.replace(/\D/g, "");
}
