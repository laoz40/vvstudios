import { ok, safeTry } from "neverthrow";
import { completeSessionCheckoutServiceOperation } from "#convex/booking/lib/confirmationIo";

import type { ActionCtx } from "#convex/_generated/server";

import type { ClaimBookingConfirmationArgs } from "#convex/booking/lib/confirmationMutationsSteps";
import { checkoutSuccessFromClaimOutcome } from "#convex/booking/lib/confirmationSteps";

export function completeSessionCheckoutService(ctx: ActionCtx, args: ClaimBookingConfirmationArgs) {
	return safeTry(async function* () {
		const claim = yield* completeSessionCheckoutServiceOperation(ctx, args).mapErr((error) => ({
			kind: "claim_failed" as const,
			error
		}));

		return ok(yield* checkoutSuccessFromClaimOutcome(ctx, claim));
	});
}
