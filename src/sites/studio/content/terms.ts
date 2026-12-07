import {
	DEFAULT_BOOKING_AVAILABILITY_SETTINGS,
	formatNoticeWindowLabel
} from "#/domain/booking/availability";
import { formatBookingPrice } from "#/domain/booking/money";
import {
	MAX_PAID_REVISION_ROUNDS,
	PAID_REVISION_PRICE_AUD,
	REVISION_RULES_BY_ADDON,
	REVISION_WINDOW_BUSINESS_DAYS
} from "#/domain/revisions/rules";

const rescheduleNotice = formatNoticeWindowLabel(
	DEFAULT_BOOKING_AVAILABILITY_SETTINGS.leadTimeMinutes
);

const roughCutRounds = REVISION_RULES_BY_ADDON["Essential Edit"].freeRounds;

const completeEditRounds = REVISION_RULES_BY_ADDON["Complete Edit"].freeRounds;

export const terms = [
	{ title: "1 - Payment", body: "Full payment is required upfront to secure all bookings." },
	{
		title: "2 - Damage & Liability",
		body: "Clients will be charged for any equipment or property damage during their session (excluding fair wear and tear). We are not responsible for left items or poor remote guest connections. To the extent permitted by law, liability for studio equipment failure or corrupted files is limited to a full refund or free reshoot. Nothing in these terms excludes, restricts or modifies rights or remedies that cannot lawfully be excluded under Australian Consumer Law."
	},
	{
		title: "3 - Cancellations & Rescheduling",
		body: `Payments are non-refundable for cancellations, change of mind, or no-shows (subject to Australian Consumer Law). Bookings may be rescheduled at least ${rescheduleNotice} in advance.`
	},
	{
		title: "4 - Conduct, Surveillance & Media",
		body: "Session times include setup and pack-down. Late arrivals will not be extended. The studio is under video surveillance. Sessions may be ended without refund for unsafe, illegal, or inappropriate behaviour. Unless requested otherwise, we may use session snippets or behind-the-scenes for promotion."
	},
	{
		title: "5 - Delivery & Revisions",
		body: `Delivered files expire and are permanently deleted after 7 days. Revisions must be requested within ${REVISION_WINDOW_BUSINESS_DAYS} business days of delivery (all clip feedback must be submitted together per round):\n\n• Rough Cut & Clip Volume Pack: ${roughCutRounds} free revision (cuts, timing & text errors only).\n\n• Complete Edit & Handcrafted Clips: ${completeEditRounds} free revisions (stylised changes allowed).\n\n• Clip Selection: Editors select the best moments unless timestamps are provided before editing begins. Swapping chosen clips for completely new timestamps counts as a new order.\n\n• Extra Revisions: ${formatBookingPrice(PAID_REVISION_PRICE_AUD)} per additional round, up to a maximum of ${MAX_PAID_REVISION_ROUNDS} additional rounds, excluding the free revisions listed above.`
	}
] as const;
