import { ResultAsync } from "neverthrow";
import { bytesToHex } from "#convex/shared/lib/crypto/bytesToHex";

const DEFAULT_TOKEN_BYTE_LENGTH = 32;

export function generateOpaqueToken(byteLength = DEFAULT_TOKEN_BYTE_LENGTH) {
	const bytes = new Uint8Array(byteLength);
	crypto.getRandomValues(bytes);

	return bytesToHex(bytes);
}

export function hashTokenAsync(token: string): ResultAsync<string, never> {
	return ResultAsync.fromSafePromise(hashToken(token));
}

export async function hashToken(token: string) {
	const encodedToken = new TextEncoder().encode(token);
	const hashBuffer = await crypto.subtle.digest("SHA-256", encodedToken);

	return bytesToHex(new Uint8Array(hashBuffer));
}
