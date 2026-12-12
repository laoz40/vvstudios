"use node";

import { ok, safeTry } from "neverthrow";

import { inviteContractorAfterDomainCheck } from "#convex/contractors/services/clerkInvitations";

import { parseInviteEmail } from "#convex/contractors/lib/clerkInvitations";
import {
	emailDomainCanReceiveMailAsync,
	rejectUninvitableEmailDomain
} from "#convex/shared/lib/email/emailDomain";

function inviteValidatedEmail(email: string) {
	return safeTry(async function* () {
		const canReceiveMail = yield* emailDomainCanReceiveMailAsync(email);
		const validatedEmail = yield* rejectUninvitableEmailDomain(email, canReceiveMail);
		const invitation = yield* inviteContractorAfterDomainCheck(validatedEmail);

		return ok(invitation);
	});
}

export function inviteContractorByEmail(emailInput: string) {
	return safeTry(async function* () {
		const email = yield* parseInviteEmail(emailInput);
		const invitation = yield* inviteValidatedEmail(email);

		return ok(invitation);
	});
}
