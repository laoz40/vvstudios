export const loadBookingPaymentModal = () =>
	import("#studio/components/booking/PaymentModal").then((module) => ({
		default: module.BookingPaymentModal
	}));
