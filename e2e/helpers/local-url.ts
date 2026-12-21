export function localE2eUrl(value: string) {
	const baseUrl = process.env.E2E_BASE_URL;
	const url = new URL(value);

	if (!baseUrl || url.origin !== "http://localhost:3000") return value;

	return new URL(url.pathname + url.search + url.hash, baseUrl).href;
}
