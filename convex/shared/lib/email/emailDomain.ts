"use node";

import { errAsync, okAsync } from "neverthrow";
import { resolveMx } from "node:dns/promises";
import { logError } from "#convex/shared/lib/logger";
import { tryPromise } from "#convex/shared/lib/result";

export function emailDomainCanReceiveMailAsync(email: string) {
	const domain = email.trim().toLowerCase().split("@").at(-1);

	if (!domain) {
		return okAsync(false);
	}

	return tryPromise({
		try: () => resolveMx(domain).then((mxRecords) => mxRecords.length > 0),
		catch: (cause) => {
			const code = cause instanceof Error && "code" in cause ? cause.code : undefined;

			if (code === "ENOTFOUND" || code === "ENODATA") {
				return false;
			}

			logError(
				{ operation: "email.resolveMx", reason: "EMAIL_DOMAIN_LOOKUP_FAILED", domain },
				cause
			);

			return true;
		}
	}).orElse((canReceiveMail) => okAsync(canReceiveMail));
}

export function rejectUninvitableEmailDomain(email: string, canReceiveMail: boolean) {
	return canReceiveMail ? okAsync(email) : errAsync({ reason: "EMAIL_DOMAIN_INVALID" as const });
}

export function validateBookingEmailDomain(canReceiveMail: boolean) {
	return canReceiveMail
		? okAsync(null)
		: errAsync({ reason: "BOOKING_EMAIL_DOMAIN_INVALID" as const });
}
