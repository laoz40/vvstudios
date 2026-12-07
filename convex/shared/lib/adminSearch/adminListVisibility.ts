import type { AdminSearchListPage } from "#convex/shared/lib/adminSearch/adminListSearchPage";

export const STRIPE_CHECKOUT_SESSION_EXPIRY_MS = 24 * 60 * 60 * 1000;

export function isStaleCheckoutRecord(
	status: string,
	createdAt: number,
	now = Date.now()
): boolean {
	if (status === "expired" || status === "abandoned") {
		return true;
	}

	return status === "pending_payment" && createdAt < now - STRIPE_CHECKOUT_SESSION_EXPIRY_MS;
}

export function passesAdminListVisibility({
	archived,
	createdAt,
	includeStale,
	now = Date.now(),
	status,
	view
}: {
	archived: boolean;
	createdAt: number;
	includeStale: boolean;
	now?: number;
	status: string;
	view: "all" | "inbox";
}) {
	if (view === "inbox" && archived) {
		return false;
	}

	if (includeStale) {
		return true;
	}

	if (status === "cancelled") {
		return false;
	}

	return !isStaleCheckoutRecord(status, createdAt, now);
}

export function toAdminSearchListPage<T>(
	cursor: string | null,
	dbPage: { continueCursor: string; isDone: boolean; page: T[] }
): AdminSearchListPage<T> {
	return {
		continueCursor: dbPage.continueCursor,
		isDone: dbPage.isDone,
		page: dbPage.page,
		refineSearch: cursor === null ? !dbPage.isDone : false
	};
}
