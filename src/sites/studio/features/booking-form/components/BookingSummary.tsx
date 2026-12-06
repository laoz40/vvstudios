import { useState } from "react";
import {
	Accordion,
	AccordionContent,
	AccordionItem,
	AccordionTrigger
} from "#/components/ui/accordion";
import {
	buildPackagePriceLines,
	buildSessionPriceLines
} from "#/domain/booking/billable-line-items";
import { calculatePackageAmounts, getBookingTotal, isPackageSize } from "#/domain/booking/pricing";
import { formatAud } from "#/domain/booking/money";
import {
	getBookingAddonQuantityForForm as getBookingAddonQuantity,
	isQuantityTrackedAddon
} from "#/domain/booking/addon-quantities";
import { useBookingPricingValues } from "#studio/features/booking-form/hooks/useBookingPricingValues";
import { BOOKING_ADDON_QUANTITY_FIELD_CONFIG } from "#studio/features/booking-form/lib/booking-form-model";
import { getCustomerAddonDisplayLabel, type BookingAddon } from "#/domain/booking/catalog";
import { sectionHeadingClassName } from "#studio/features/booking-form/lib/booking-form-styles";

function BookingSummaryTotal({
	isWaitingForPackage,
	packageAmounts,
	total
}: {
	isWaitingForPackage: boolean;
	packageAmounts: ReturnType<typeof calculatePackageAmounts> | null;
	total: number;
}) {
	if (packageAmounts) {
		return (
			<>
				<div className="flex items-center justify-between text-muted-foreground">
					<p>Package subtotal</p>
					<p>{formatAud(packageAmounts.packageSubtotalAmount)}</p>
				</div>
				<div className="flex items-center justify-between text-primary">
					<p>{packageAmounts.discountPercent}% package discount</p>
					<p>-{formatAud(packageAmounts.discountAmount)}</p>
				</div>
				<div className="flex items-center justify-between border-t border-border pt-2 text-lg font-semibold text-foreground">
					<p>Total</p>
					<p>{formatAud(packageAmounts.totalDueAmount)}</p>
				</div>
				<p className="pt-1 text-sm leading-snug text-muted-foreground italic">
					You can schedule session dates after payment.
				</p>
			</>
		);
	}

	if (isWaitingForPackage) {
		return (
			<p className="text-sm leading-snug text-muted-foreground italic">
				Select a package size to see your package total.
			</p>
		);
	}

	return (
		<div className="flex items-center justify-between text-lg font-semibold text-foreground">
			<p>Total</p>
			<p>{formatAud(total)}</p>
		</div>
	);
}

export function BookingSummary() {
	const [openSummaryItem, setOpenSummaryItem] = useState<string | undefined>();
	const values = useBookingPricingValues();
	const isPackageBooking = values.bookingMode === "package";
	const total = getBookingTotal(values);

	const packageAmounts =
		isPackageBooking && isPackageSize(values.packageSize)
			? calculatePackageAmounts({ ...values, packageSize: values.packageSize })
			: null;

	const isWaitingForPackage = isPackageBooking && !packageAmounts;
	const sessionQuantity = packageAmounts?.packageSize ?? 1;
	const addonQuantity = (addon: BookingAddon) => getBookingAddonQuantity(addon, values);

	const [durationLine, ...addonLines] = packageAmounts
		? buildPackagePriceLines({
				...values,
				packageSize: packageAmounts.packageSize,
				addonQuantityPerSession: addonQuantity
			})
		: buildSessionPriceLines({ ...values, addonQuantity });

	const addonsByLabel = new Map(addonLines.map((line) => [line.description, line]));

	const bookingLabel = isPackageBooking
		? `${values.duration} Studio Session`
		: [values.service, values.duration].filter(Boolean).join(" ");

	const showBookingLine = isPackageBooking ? Boolean(values.duration) : Boolean(bookingLabel);

	return (
		<div className="text-sm leading-normal tabular-nums">
			<Accordion
				type="single"
				collapsible
				value={openSummaryItem}
				onValueChange={setOpenSummaryItem}>
				<AccordionItem
					value="booking-summary"
					className="border-b-0">
					<AccordionTrigger
						showArrow={false}
						className="py-2 text-sm hover:text-foreground md:py-2">
						<span className="flex w-full items-center justify-between gap-4">
							<span className={sectionHeadingClassName}>Booking Summary</span>
							<span className="text-sm font-medium text-muted-foreground transition-colors group-hover:text-primary">
								{openSummaryItem === "booking-summary" ? "Hide" : "Show items"}
							</span>
						</span>
					</AccordionTrigger>
					<AccordionContent className="border-b border-border pb-2 text-sm md:pb-2 md:text-sm">
						<div className="space-y-2">
							{showBookingLine && !isWaitingForPackage ? (
								<div className="flex items-start justify-between gap-4">
									<p className="text-muted-foreground">
										{sessionQuantity} x {bookingLabel}
									</p>
									<p>{formatAud(durationLine?.amount ?? 0)}</p>
								</div>
							) : null}
							{values.addons.map((addon) => {
								const label = getCustomerAddonDisplayLabel(addon);
								const line = addonsByLabel.get(label);
								const totalQuantity = line?.quantity ?? 0;

								return (
									<div
										key={addon}
										className="flex items-start justify-between gap-4">
										<p>
											{isQuantityTrackedAddon(addon)
												? `${label} for ${totalQuantity} ${totalQuantity === 1 ? BOOKING_ADDON_QUANTITY_FIELD_CONFIG[addon].unitLabels.single : BOOKING_ADDON_QUANTITY_FIELD_CONFIG[addon].unitLabels.plural}`
												: `${totalQuantity} x ${label}`}
										</p>
										<p>{formatAud(line?.amount ?? 0)}</p>
									</div>
								);
							})}
						</div>
					</AccordionContent>
					<div className="space-y-2 pt-1">
						<BookingSummaryTotal
							isWaitingForPackage={isWaitingForPackage}
							packageAmounts={packageAmounts}
							total={total}
						/>
					</div>
				</AccordionItem>
			</Accordion>
		</div>
	);
}
