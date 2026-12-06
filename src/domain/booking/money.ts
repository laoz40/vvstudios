import { BOOKING_INVOICE_CURRENCY } from "#/domain/booking/price-constants";

const audWithCentsFormatter = new Intl.NumberFormat("en-AU", {
	currency: BOOKING_INVOICE_CURRENCY,
	style: "currency",
	minimumFractionDigits: 2,
	maximumFractionDigits: 2
});

const audWholeFormatter = new Intl.NumberFormat("en-AU", {
	currency: BOOKING_INVOICE_CURRENCY,
	style: "currency",
	minimumFractionDigits: 0,
	maximumFractionDigits: 0
});

function amountHasCents(amount: number) {
	return Math.round(amount * 100) % 100 !== 0;
}

export function formatAud(amount: number) {
	return audWithCentsFormatter.format(amount);
}

export function formatAudAmount(amount: number, options?: { showCents?: boolean }) {
	const showCents = options?.showCents ?? amountHasCents(amount);

	return showCents ? audWithCentsFormatter.format(amount) : audWholeFormatter.format(amount);
}

export function getAudAmountRowShowCents(amounts: readonly number[]) {
	return amounts.some(amountHasCents);
}

export function formatBookingPrice(price: number) {
	return `$${price}`;
}
