import { StyleSheet, Text, View } from "@react-pdf/renderer";
import type { BookingInvoiceData } from "#studio/features/booking-invoice/lib/types";
import { formatTimeValue } from "#/domain/time/studio-time";
import { StudioDocumentPdf } from "#studio/features/booking-invoice/pdf/StudioDocumentPdf";

function getSessionSummary(data: BookingInvoiceData) {
	if (data.package) {
		return `${data.package.size} pack · ${data.booking.duration} sessions`;
	}

	const formattedSessionTime = formatTimeValue(data.booking.time);

	if (data.booking.service) {
		return `${data.booking.service} · ${data.booking.duration} · ${formattedSessionTime}`;
	}

	return `Add-ons only · ${formattedSessionTime}`;
}

export function BookingInvoicePdf({ data }: { data: BookingInvoiceData }) {
	const totals = [{ label: "Subtotal", amount: data.amounts.subtotalAmount }];

	if (data.amounts.depositAmount > 0) {
		totals.push({ label: "Deposit paid", amount: -data.amounts.depositAmount });
	}

	if (data.package && data.package.discountAmount > 0) {
		totals.push({ label: "Package discount", amount: -data.package.discountAmount });
	}

	return (
		<StudioDocumentPdf
			data={data}
			title="VV Studios Booking Invoice"
			details={[
				{ label: "Invoice number:", value: data.invoice.number },
				{ label: "Invoice date:", value: data.invoice.invoiceDateLabel },
				{ label: "Due date:", value: data.invoice.dueDateLabel }
			]}
			sessionLabel="Session"
			sessionSummary={getSessionSummary(data)}
			totals={totals}
			totalLabel="Total due"
			totalAmount={data.amounts.totalDueAmount}
			paymentDetails={<InvoicePaymentDetails data={data} />}
		/>
	);
}

function InvoicePaymentDetails({ data }: { data: BookingInvoiceData }) {
	return (
		<View style={styles.paymentSection}>
			<View style={styles.paymentColumns}>
				<View style={styles.paymentInstructionsGroup}>
					<View style={styles.paymentNoteBlock}>
						<Text style={styles.paymentNoteHeading}>Payment terms:</Text>
						<Text style={styles.paymentMethodText}>{data.notes.paymentNote}</Text>
					</View>
					{data.package ? null : (
						<Text style={styles.paymentHelperText}>
							*If transferring on the day, please email the receipt.
						</Text>
					)}
				</View>
				<View style={styles.paymentMethodsGroup}>
					<View style={styles.paymentMethodGroup}>
						<Text style={styles.paymentMethodHeading}>{data.payment.bankTransferLabel}</Text>
						<Text style={styles.paymentMethodText}>BSB: {data.payment.bsb}</Text>
						<Text style={styles.paymentMethodText}>Acc: {data.payment.accountNumber}</Text>
					</View>
					<View style={styles.paymentMethodGroupSpaced}>
						<Text style={styles.paymentMethodHeading}>{data.payment.payIdLabel}</Text>
						<Text style={styles.paymentMethodText}>{data.payment.payId}</Text>
					</View>
				</View>
			</View>
		</View>
	);
}

const styles = StyleSheet.create({
	paymentSection: {
		borderTopColor: "#d1d5db",
		borderTopStyle: "solid",
		borderTopWidth: 1,
		marginBottom: 14,
		paddingTop: 12
	},
	paymentColumns: {
		alignItems: "flex-start",
		flexDirection: "row",
		justifyContent: "space-between"
	},
	paymentInstructionsGroup: {
		borderLeftColor: "#111827",
		borderLeftStyle: "solid",
		borderLeftWidth: 2,
		paddingLeft: 10,
		width: "44%"
	},
	paymentMethodsGroup: { width: "44%" },
	paymentMethodGroup: { width: "50%" },
	paymentMethodGroupSpaced: { marginTop: 10, width: "50%" },
	paymentMethodHeading: { fontSize: 11, fontWeight: 700, lineHeight: 1.3, marginBottom: 2 },
	paymentMethodText: { color: "#374151", fontSize: 9, lineHeight: 1.35 },
	paymentNoteBlock: { marginBottom: 6 },
	paymentNoteHeading: { fontSize: 10, fontWeight: 700, lineHeight: 1.3, marginBottom: 1 },
	paymentHelperText: { color: "#6b7280", fontSize: 8, fontStyle: "italic", lineHeight: 1.35 }
});
