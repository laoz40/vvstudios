import Stack3Icon from "#/components/ui/stack-3-icon";
import BrandStripeIcon from "#/components/ui/brand-stripe-icon";
import { AnimatedDropdownMenuItem } from "#studio/features/admin/components/AnimatedDropdownMenuItem";
import { copyText } from "#studio/features/admin/lib/clipboard";

interface StripeIdCopyMenuItemsProps {
	stripePaymentIntentId?: string;
}

function StripeIdCopyMenuItems({ stripePaymentIntentId }: StripeIdCopyMenuItemsProps) {
	if (!stripePaymentIntentId) {
		return null;
	}

	return (
		<AnimatedDropdownMenuItem
			onSelect={() => void copyText(stripePaymentIntentId, "Stripe Payment ID")}
			renderIcon={(iconRef) => (
				<BrandStripeIcon
					ref={iconRef}
					size={16}
					aria-hidden
					className="shrink-0 text-current"
				/>
			)}>
			Copy Stripe Payment ID
		</AnimatedDropdownMenuItem>
	);
}

export function CopyRecordIdsMenuItems({
	databaseId,
	stripePaymentIntentId
}: {
	databaseId: string;
	stripePaymentIntentId?: string;
}) {
	return (
		<>
			<AnimatedDropdownMenuItem
				onSelect={() => void copyText(databaseId, "database ID")}
				renderIcon={(iconRef) => (
					<Stack3Icon
						ref={iconRef}
						size={16}
						aria-hidden
						className="shrink-0 text-current"
					/>
				)}>
				Copy database ID
			</AnimatedDropdownMenuItem>
			<StripeIdCopyMenuItems stripePaymentIntentId={stripePaymentIntentId} />
		</>
	);
}
