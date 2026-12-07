"use node";

import { ok, safeTry } from "neverthrow";

import {
	requestClerkInvitation,
	readClerkInvitationBody,
	validateClerkInvitationResponse
} from "#convex/contractors/lib/clerkInvitations";

function finishClerkInvitation(response: Response) {
	return safeTry(async function* () {
		const body = yield* readClerkInvitationBody(response);
		const invitation = yield* validateClerkInvitationResponse(response, body);

		return ok(invitation);
	});
}

function createClerkInvitation(email: string) {
	return safeTry(async function* () {
		const response = yield* requestClerkInvitation(email);
		const invitation = yield* finishClerkInvitation(response);

		return ok(invitation);
	});
}

export function inviteContractorAfterDomainCheck(email: string) {
	return safeTry(async function* () {
		yield* createClerkInvitation(email);

		return ok({ invitedEmail: email });
	});
}
