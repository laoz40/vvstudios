import { mergeInvoiceAddonQuantities } from "#studio/features/admin/lib/admin-edit-draft";
import type { Doc, Id } from "#convex/_generated/dataModel";

import { toAdminSessionDuration } from "#studio/features/admin/lib/admin-sessions";
import type { SessionRecord } from "#studio/features/admin/lib/admin-sessions";
import {
	formatCustomInvoiceAddonText,
	formatCustomInvoiceTotal
} from "#studio/features/admin/lib/custom-invoices";
import {
	type DownloadAdminBookingInvoiceResult,
	downloadAdminBookingInvoice
} from "#studio/features/admin/lib/download-admin-booking-invoice";
import { SERVICES, type BookingService } from "#/domain/booking/catalog";

export interface PreviousCustomInvoiceItem {
	id: Id<"customInvoices">;
	invoiceNumber: string;
	description: string;
	total: string;
}

type CustomInvoiceRecord = Doc<"customInvoices">;

function isBookingService(value: string | undefined): value is BookingService {
	return SERVICES.some((service) => service === value);
}

export function mapSessionCustomInvoicesToListItems(
	customInvoices: CustomInvoiceRecord[],
	session: SessionRecord
): PreviousCustomInvoiceItem[] {
	return customInvoices.map((invoice) => {
		const addonQuantities = mergeInvoiceAddonQuantities(invoice, session);

		const addonText = formatCustomInvoiceAddonText({ addons: invoice.addons, ...addonQuantities });

		return {
			id: invoice._id,
			invoiceNumber: invoice.invoiceNumber,
			description: `${invoice.service ?? "Add-ons only"}${addonText}`,
			total: formatCustomInvoiceTotal({
				service: invoice.service,
				addons: invoice.addons,
				duration: invoice.duration ?? "",
				includeDepositLineItem: invoice.includeDepositLineItem,
				...addonQuantities,
				customTotalDueAmount: invoice.customTotalDueAmount
			})
		};
	});
}

export async function downloadSessionCustomInvoice(input: {
	customInvoice: CustomInvoiceRecord;
	leadTimeMinutes: number;
	session: SessionRecord;
}): Promise<DownloadAdminBookingInvoiceResult> {
	return downloadAdminBookingInvoice({
		session: input.session,
		addons: [...input.customInvoice.addons],
		createdAt: input.customInvoice.createdAt,
		...mergeInvoiceAddonQuantities(input.customInvoice, input.session),
		dueDate: input.customInvoice.dueDate,
		duration: input.customInvoice.duration
			? toAdminSessionDuration(input.customInvoice.duration)
			: undefined,
		includeDepositLineItem: input.customInvoice.includeDepositLineItem,
		invoiceNumber: input.customInvoice.invoiceNumber,
		leadTimeMinutes: input.leadTimeMinutes,
		service:
			isBookingService(input.customInvoice.service) && input.customInvoice.duration
				? input.customInvoice.service
				: null,
		customTotalDueAmount: input.customInvoice.customTotalDueAmount
	});
}
