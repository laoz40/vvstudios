import type { Result as ConvexResult } from "#/lib/result";
import { internal } from "#convex/_generated/api";
import type { BookingClaimStatusError } from "#convex/booking/lib/confirmationClaim";
import type { ActionCtx } from "#convex/_generated/server";
import { fromConvexTuple } from "#convex/shared/lib/result";
import type {
	BookingClaimOutcome,
	ClaimBookingConfirmationArgs
} from "#convex/booking/lib/confirmationMutationsSteps";

export function completeSessionCheckoutServiceOperation(
	ctx: ActionCtx,
	args: ClaimBookingConfirmationArgs
) {
	return fromConvexTuple<
		Promise<
			ConvexResult<
				BookingClaimOutcome,
				{ reason: "BOOKING_NOT_FOUND" | "STRIPE_SESSION_MISMATCH" } | BookingClaimStatusError
			>
		>
	>(ctx.runMutation(internal.booking.confirmation.claimBookingConfirmation, args));
}
