import { studioSite } from "#/config/sites";
import { BOOKING_INVOICE_BUSINESS } from "#studio/features/booking-invoice/lib/constants";

export const body = {
	fontFamily: '"Gabarito Variable", Helvetica, Arial, sans-serif',
	margin: "0",
	padding: "16px 16px"
};

export const container = {
	backgroundColor: "#2d2d2d",
	border: "1px solid #454545",
	borderRadius: "12px",
	margin: "0 auto",
	maxWidth: "560px",
	padding: "24px"
};

export const logo = { display: "block", margin: "0 auto 16px" };

export const heading = {
	color: "#fafafa",
	fontSize: "22px",
	fontWeight: "700",
	lineHeight: "28px",
	margin: "0 0 16px"
};

export const paragraph = {
	color: "#fafafa",
	fontSize: "15px",
	lineHeight: "24px",
	margin: "0 0 12px"
};

export const section = { margin: "0 0 24px" };

export const sectionTitle = {
	color: "#f5c400",
	fontSize: "13px",
	fontWeight: "600",
	margin: "0 0 8px",
	textTransform: "uppercase" as const
};

export const button = {
	backgroundColor: "#f5c400",
	borderRadius: "12px",
	color: "#1a1a1a",
	fontSize: "14px",
	fontWeight: "600",
	padding: "12px 18px",
	textDecoration: "none"
};

export const detailsCard = {
	backgroundColor: "#383838",
	border: "1px solid #454545",
	borderRadius: "12px",
	padding: "16px"
};

export const secondaryButton = { ...button, color: "#fafafa", backgroundColor: "#212121" };

export const signoff = {
	color: "#fafafa",
	fontSize: "15px",
	lineHeight: "24px",
	margin: "24px 0 4px"
};

export const signature = {
	color: "#fafafa",
	fontSize: "15px",
	fontWeight: "700",
	lineHeight: "24px",
	margin: "0"
};

export const detailLine = {
	color: "#fafafa",
	fontSize: "14px",
	lineHeight: "20px",
	margin: "0 0 8px"
};

export const primaryDetail = {
	color: "#fafafa",
	fontSize: "24px",
	fontWeight: "700",
	lineHeight: "28px",
	margin: "0 0 4px"
};

export const secondaryDetail = {
	color: "#f5c400",
	fontSize: "24px",
	fontWeight: "700",
	lineHeight: "28px",
	margin: "0"
};

export const arrivalReminder = {
	color: "#fafafa",
	fontSize: "14px",
	lineHeight: "20px",
	margin: "8px 0 0"
};

export const buttonWrapper = { margin: "24px 0", textAlign: "center" as const };

export const originalTiming = {
	color: "#d0d0d0",
	fontSize: "14px",
	lineHeight: "20px",
	margin: "0 0 12px"
};

export const newTimingLabel = {
	color: "#f5c400",
	fontSize: "13px",
	fontWeight: "600",
	margin: "0 0 4px",
	textTransform: "uppercase" as const
};

export const customerName = {
	color: "#fafafa",
	fontSize: "18px",
	fontWeight: "400",
	lineHeight: "24px",
	margin: "0 0 12px"
};

export const detailLineLast = {
	color: "#fafafa",
	fontSize: "14px",
	lineHeight: "20px",
	margin: "0"
};

export const quote = {
	color: "#fafafa",
	fontSize: "15px",
	fontStyle: "italic" as const,
	lineHeight: "24px",
	margin: "0 0 8px"
};

export const quoteAttribution = {
	color: "#d0d0d0",
	fontSize: "13px",
	lineHeight: "20px",
	margin: "0"
};

export const mutedNote = {
	color: "#fafafa",
	fontSize: "13px",
	fontStyle: "italic",
	lineHeight: "20px",
	margin: "12px 0 24px"
};

export function buildStudioDashboardUrl() {
	return new URL(studioSite.routes.dashboard, BOOKING_INVOICE_BUSINESS.websiteUrl).href;
}

export function getOwnerFirstName(ownerName: string) {
	return ownerName.split(" ")[0] ?? ownerName;
}
