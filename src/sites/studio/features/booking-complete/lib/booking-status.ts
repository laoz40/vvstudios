import type { FunctionReturnType } from "convex/server";
import type { api } from "#convex/_generated/api";
import type { Id } from "#convex/_generated/dataModel";

export type BookingStatus = NonNullable<
	FunctionReturnType<typeof api.sessions.admin.getSessionStatusByStripeSessionId>[1]
>;

export type InstagramPromptTarget =
	| { kind: "booking"; stripeSessionId: string }
	| { kind: "package"; packageId: Id<"packages"> };
