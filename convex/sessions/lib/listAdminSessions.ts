import type { QueryCtx } from "#convex/_generated/server";
import { conversationSummary, latestClientNotes } from "#convex/sessions/lib/messages";
import { loadSessionEditsWithRevisions } from "#convex/editor/lib/edits";
import type { Doc } from "#convex/_generated/dataModel";
import { exhaustiveCheck } from "#/lib/result";
import { env } from "#convex/env";
import { sessionConsumesPackageCapacity } from "#/domain/booking/package-capacity";
import { getCapacityConsumingPackageSessions } from "#convex/packages/lib/scheduling";
import { getDriveWorkflowFailureForBooking } from "#convex/drive/lib/driveStatus";
import {
	calculatePaidAmount,
	listStripeInvoicesForPackage,
	listStripeInvoicesForBookings,
	listStripeInvoicesForBooking,
	summarizeStripeInvoices
} from "#convex/stripe/lib/invoices";
import { normalizeAbn, normalizePhone } from "#/domain/booking/contact";
import { parseAdminSearchDateValue } from "#/domain/admin-search/adminSearchDateParse";
import {
	adminPartialFieldSearchArgs,
	type AdminBookingPartialFieldSearchArgs
} from "#convex/shared/lib/adminSearch/adminSearchPrefixFilters";
import {
	parseTrimmedAdminSearchQuery,
	type ParsedAdminSearchQuery
} from "#/domain/admin-search/adminSearchQuery";
import {
	applyAdminArchivedSearchFilter,
	emptyAdminSearchListPage,
	paginateAdminSearchList,
	type AdminArchivedListView,
	type AdminSearchListPage
} from "#convex/shared/lib/adminSearch/adminListSearchPage";
import { passesAdminListVisibility } from "#convex/shared/lib/adminSearch/adminListVisibility";

export type AdminSessionsView = AdminArchivedListView;

export type AdminSessionListSortDirection = "asc" | "desc";

interface AdminSessionPaginationOpts {
	numItems: number;
	cursor: string | null;
}

type SessionListSortBy = "session" | "createdAt";

export interface ListAdminSessionsArgs {
	sortBy?: SessionListSortBy;
	sortDirection?: AdminSessionListSortDirection;
	view?: AdminSessionsView;
	includeStale?: boolean;
	paginationOpts: AdminSessionPaginationOpts;
	searchQuery?: string;
}

interface AdminSessionSearchContext {
	sortBy: SessionListSortBy;
	sortDirection: AdminSessionListSortDirection;
	view: AdminSessionsView;
	includeStale: boolean;
	paginationOpts: AdminSessionPaginationOpts;
}

interface AdminBlobSearchFilter {
	searchText: string;
	view: AdminArchivedListView;
}

interface AdminBlobSearchIndexArgs extends AdminBlobSearchFilter {
	paginationOpts: AdminSessionPaginationOpts;
}

interface AdminBookingFieldSearchQueryArgs {
	fieldSearch: AdminBookingPartialFieldSearchArgs;
	view: AdminArchivedListView;
}

interface AdminBookingFieldSearchIndexArgs extends AdminBookingFieldSearchQueryArgs {
	paginationOpts: AdminSessionPaginationOpts;
}

interface AdminSessionSearchWithQueryContext extends AdminSessionSearchContext {
	parsedQuery: ParsedAdminSearchQuery;
}

function applyAdminSessionListVisibility(
	sessions: Doc<"bookings">[],
	view: AdminSessionsView,
	includeStale: boolean
) {
	return sessions.filter((session) =>
		passesAdminListVisibility({
			archived: session.archived,
			createdAt: session.pendingPaymentCreatedAt,
			includeStale,
			status: session.status,
			view
		})
	);
}

function paginateAdminSessionsBySessionStart(
	ctx: QueryCtx,
	view: AdminSessionsView,
	sortDirection: AdminSessionListSortDirection,
	paginationOpts: AdminSessionPaginationOpts
) {
	if (view === "inbox") {
		return ctx.db
			.query("bookings")
			.withIndex("by_archived_and_sessionStartAt", (query) => query.eq("archived", false))
			.order(sortDirection)
			.paginate(paginationOpts);
	}

	return ctx.db
		.query("bookings")
		.withIndex("by_sessionStartAt")
		.order(sortDirection)
		.paginate(paginationOpts);
}

function paginateAdminSessionsByCreatedAt(
	ctx: QueryCtx,
	view: AdminSessionsView,
	sortDirection: AdminSessionListSortDirection,
	paginationOpts: AdminSessionPaginationOpts
) {
	if (view === "inbox") {
		return ctx.db
			.query("bookings")
			.withIndex("by_archived_and_pendingPaymentCreatedAt", (query) => query.eq("archived", false))
			.order(sortDirection)
			.paginate(paginationOpts);
	}

	return ctx.db
		.query("bookings")
		.withIndex("by_pendingPaymentCreatedAt")
		.order(sortDirection)
		.paginate(paginationOpts);
}

function adminBookingsBlobSearchQuery(ctx: QueryCtx, args: AdminBlobSearchFilter) {
	return ctx.db
		.query("bookings")
		.withSearchIndex("search_admin_blob", (indexQuery) =>
			applyAdminArchivedSearchFilter(indexQuery, "searchBlob", args.searchText, args.view)
		);
}

function adminBookingsPackageFieldSearchQuery(
	ctx: QueryCtx,
	args: AdminBookingFieldSearchQueryArgs
) {
	const { fieldSearch, view } = args;

	return ctx.db
		.query("bookings")
		.withSearchIndex(fieldSearch.indexName, (indexQuery) =>
			applyAdminArchivedSearchFilter(
				indexQuery,
				fieldSearch.searchField,
				fieldSearch.searchText,
				view
			)
		);
}

function adminBookingsFieldSearchQuery(ctx: QueryCtx, args: AdminBookingFieldSearchQueryArgs) {
	const { fieldSearch, view } = args;

	switch (fieldSearch.indexName) {
		case "search_admin_editor":
			return ctx.db
				.query("bookings")
				.withSearchIndex("search_admin_editor", (indexQuery) =>
					applyAdminArchivedSearchFilter(
						indexQuery,
						"assignedEditorDisplayName",
						fieldSearch.searchText,
						view
					)
				);

		case "search_admin_name":
			return adminBookingsPackageFieldSearchQuery(ctx, {
				fieldSearch: {
					indexName: fieldSearch.indexName,
					searchField: "name",
					searchText: fieldSearch.searchText
				},
				view
			});

		case "search_admin_account":
			return adminBookingsPackageFieldSearchQuery(ctx, {
				fieldSearch: {
					indexName: fieldSearch.indexName,
					searchField: "accountName",
					searchText: fieldSearch.searchText
				},
				view
			});

		case "search_admin_ig":
			return adminBookingsPackageFieldSearchQuery(ctx, {
				fieldSearch: {
					indexName: fieldSearch.indexName,
					searchField: "instagramHandle",
					searchText: fieldSearch.searchText
				},
				view
			});

		default:
			return exhaustiveCheck(fieldSearch);
	}
}

async function paginateAdminBookingsFieldSearch(
	ctx: QueryCtx,
	args: AdminBookingFieldSearchIndexArgs
) {
	return paginateAdminSearchList({
		paginationOpts: args.paginationOpts,
		fetchPage: (cursor, numItems) =>
			adminBookingsFieldSearchQuery(ctx, {
				fieldSearch: args.fieldSearch,
				view: args.view
			}).paginate({ cursor, numItems })
	});
}

async function paginateAdminBookingsBlobSearch(ctx: QueryCtx, args: AdminBlobSearchIndexArgs) {
	return paginateAdminSearchList({
		paginationOpts: args.paginationOpts,
		fetchPage: (cursor, numItems) =>
			adminBookingsBlobSearchQuery(ctx, { searchText: args.searchText, view: args.view }).paginate({
				cursor,
				numItems
			})
	});
}

async function paginateSessionsByEmail(
	ctx: QueryCtx,
	args: AdminSessionSearchContext,
	email: string
): Promise<AdminSearchListPage<Doc<"bookings">>> {
	return paginateAdminSearchList({
		paginationOpts: args.paginationOpts,
		fetchPage: (cursor, numItems) =>
			ctx.db
				.query("bookings")
				.withIndex("by_email", (indexQuery) => indexQuery.eq("email", email))
				.paginate({ cursor, numItems })
	});
}

async function paginateSessionsByReceipt(
	ctx: QueryCtx,
	args: AdminSessionSearchContext,
	receiptNumber: string
): Promise<AdminSearchListPage<Doc<"bookings">>> {
	return paginateAdminSearchList({
		paginationOpts: args.paginationOpts,
		fetchPage: (cursor, numItems) =>
			ctx.db
				.query("bookings")
				.withIndex("by_receiptNumber", (indexQuery) =>
					indexQuery.eq("receiptNumber", receiptNumber)
				)
				.paginate({ cursor, numItems })
	});
}

async function paginateSessionsByPhone(
	ctx: QueryCtx,
	args: AdminSessionSearchContext,
	phoneQuery: string
): Promise<AdminSearchListPage<Doc<"bookings">>> {
	const canonicalPhone = normalizePhone(phoneQuery);

	if (canonicalPhone.length === 0) {
		return emptyAdminSearchListPage();
	}

	return paginateAdminSearchList({
		paginationOpts: args.paginationOpts,
		fetchPage: (cursor, numItems) =>
			ctx.db
				.query("bookings")
				.withIndex("by_phone", (indexQuery) => indexQuery.eq("phone", canonicalPhone))
				.paginate({ cursor, numItems })
	});
}

async function paginateSessionsByAbn(
	ctx: QueryCtx,
	args: AdminSessionSearchContext,
	abnQuery: string
): Promise<AdminSearchListPage<Doc<"bookings">>> {
	const normalizedAbn = normalizeAbn(abnQuery);

	if (normalizedAbn.length === 0) {
		return emptyAdminSearchListPage();
	}

	return paginateAdminSearchList({
		paginationOpts: args.paginationOpts,
		fetchPage: (cursor, numItems) =>
			ctx.db
				.query("bookings")
				.withIndex("by_abn", (indexQuery) => indexQuery.eq("abn", normalizedAbn))
				.paginate({ cursor, numItems })
	});
}

async function paginateSessionsByDate(
	ctx: QueryCtx,
	args: AdminSessionSearchContext,
	dateValue: string
): Promise<AdminSearchListPage<Doc<"bookings">>> {
	const sessionStartRange = parseAdminSearchDateValue(dateValue, {
		now: Date.now(),
		timeZone: env.GOOGLE_CALENDAR_TIMEZONE
	});

	if (sessionStartRange === null) {
		return emptyAdminSearchListPage();
	}

	if (args.view === "inbox") {
		return paginateAdminSearchList({
			paginationOpts: args.paginationOpts,
			fetchPage: (cursor, numItems) =>
				ctx.db
					.query("bookings")
					.withIndex("by_archived_and_sessionStartAt", (indexQuery) =>
						indexQuery
							.eq("archived", false)
							.gte("sessionStartAt", sessionStartRange.rangeStart)
							.lt("sessionStartAt", sessionStartRange.rangeEnd)
					)
					.order(args.sortDirection)
					.paginate({ cursor, numItems })
		});
	}

	return paginateAdminSearchList({
		paginationOpts: args.paginationOpts,
		fetchPage: (cursor, numItems) =>
			ctx.db
				.query("bookings")
				.withIndex("by_sessionStartAt", (indexQuery) =>
					indexQuery
						.gte("sessionStartAt", sessionStartRange.rangeStart)
						.lt("sessionStartAt", sessionStartRange.rangeEnd)
				)
				.order(args.sortDirection)
				.paginate({ cursor, numItems })
	});
}

async function paginateAdminSessionsByPrefixQuery(
	ctx: QueryCtx,
	args: AdminSessionSearchContext,
	parsedQuery: Exclude<ParsedAdminSearchQuery, { kind: "blob" }>
): Promise<AdminSearchListPage<Doc<"bookings">>> {
	switch (parsedQuery.kind) {
		case "email":
			return paginateSessionsByEmail(ctx, args, parsedQuery.value);
		case "receipt":
			return paginateSessionsByReceipt(ctx, args, parsedQuery.value);
		case "date":
			return paginateSessionsByDate(ctx, args, parsedQuery.value);
		case "phone":
			return paginateSessionsByPhone(ctx, args, parsedQuery.value);
		case "abn":
			return paginateSessionsByAbn(ctx, args, parsedQuery.value);
		case "name":
		case "account":
		case "ig":
		case "editor": {
			const fieldSearch = adminPartialFieldSearchArgs(parsedQuery);

			return paginateAdminBookingsFieldSearch(ctx, {
				fieldSearch,
				view: args.view,
				paginationOpts: args.paginationOpts
			});
		}

		default:
			return exhaustiveCheck(parsedQuery);
	}
}

async function paginateAdminSessionsWithSearch(
	ctx: QueryCtx,
	args: AdminSessionSearchWithQueryContext
): Promise<AdminSearchListPage<Doc<"bookings">>> {
	const { parsedQuery } = args;

	if (parsedQuery.kind === "blob") {
		if (parsedQuery.text.length === 0) {
			return emptyAdminSearchListPage();
		}

		return paginateAdminBookingsBlobSearch(ctx, {
			searchText: parsedQuery.text,
			view: args.view,
			paginationOpts: args.paginationOpts
		});
	}

	return paginateAdminSessionsByPrefixQuery(ctx, args, parsedQuery);
}

async function paginateAdminSessionsWithoutSearch(
	ctx: QueryCtx,
	args: AdminSessionSearchContext
): Promise<AdminSearchListPage<Doc<"bookings">>> {
	const { sortBy, sortDirection, view, paginationOpts } = args;

	const bookingsPage =
		sortBy === "createdAt"
			? await paginateAdminSessionsByCreatedAt(ctx, view, sortDirection, paginationOpts)
			: await paginateAdminSessionsBySessionStart(ctx, view, sortDirection, paginationOpts);

	return {
		continueCursor: bookingsPage.continueCursor,
		isDone: bookingsPage.isDone,
		page: bookingsPage.page,
		refineSearch: false
	};
}

async function loadAdminSessionListRows(
	ctx: QueryCtx,
	sessionsPage: Doc<"bookings">[],
	viewerToken: string
) {
	return Promise.all(
		sessionsPage.map(async (session) => {
			const [hasDriveWorkflowFailure, stripeInvoicesResult, editsResult, conversation, notes] =
				await Promise.all([
					getDriveWorkflowFailureForBooking(ctx, session),
					listStripeInvoicesForBooking(ctx, session._id),
					loadSessionEditsWithRevisions(ctx, session),
					conversationSummary(ctx, session._id, viewerToken),
					latestClientNotes(ctx, session._id)
				]);

			const invoices = stripeInvoicesResult.unwrapOr([]);
			const edits = editsResult.unwrapOr(undefined);

			const stripeInvoicesSummary = summarizeStripeInvoices(invoices);

			const paidAmount = calculatePaidAmount({
				originalPaidAmount: session.originalPaidAmount ?? null,
				invoices,
				paidRemainingBalanceAmount: session.paidRemainingBalance
					? session.remainingBalanceAmount
					: 0
			});

			const row = {
				...session,
				conversation,
				notes,
				edits,
				hasDriveWorkflowFailure,
				stripeInvoicesSummary,
				paidAmount
			};

			if (!session.packageId) return row;

			const packageRecord = await ctx.db.get("packages", session.packageId);

			if (!packageRecord) return row;

			const packageSessions = (
				await getCapacityConsumingPackageSessions(ctx, packageRecord._id, packageRecord.packageSize)
			).unwrapOr([]);

			const [packageInvoices, sessionInvoices] = await Promise.all([
				listStripeInvoicesForPackage(ctx, packageRecord._id),
				listStripeInvoicesForBookings(
					ctx,
					packageSessions.map((booking) => booking._id)
				)
			]);

			return {
				...row,
				paidAmount: calculatePaidAmount({
					originalPaidAmount: packageRecord.originalPaidAmount ?? null,
					invoices: [...packageInvoices.unwrapOr([]), ...sessionInvoices.unwrapOr([])]
				}),
				linkedPackageSize: packageRecord.packageSize,
				packageStripeCustomerId: packageRecord.stripeCustomerId,
				packageSessionPosition: sessionConsumesPackageCapacity(session)
					? packageSessions.findIndex(({ _id }) => _id === session._id) + 1
					: undefined
			};
		})
	);
}

async function fetchAdminSessionsListPage(
	ctx: QueryCtx,
	args: ListAdminSessionsArgs
): Promise<AdminSearchListPage<Doc<"bookings">>> {
	const sortBy = args.sortBy ?? "session";
	const sortDirection = args.sortDirection ?? "asc";
	const view = args.view ?? "inbox";
	const includeStale = args.includeStale ?? true;
	const parsedSearchQuery = parseTrimmedAdminSearchQuery(args.searchQuery);

	const searchContext: AdminSessionSearchContext = {
		sortBy,
		sortDirection,
		view,
		includeStale,
		paginationOpts: args.paginationOpts
	};

	return parsedSearchQuery
		? paginateAdminSessionsWithSearch(ctx, { ...searchContext, parsedQuery: parsedSearchQuery })
		: paginateAdminSessionsWithoutSearch(ctx, searchContext);
}

export async function listAdminSessions(
	ctx: QueryCtx,
	args: ListAdminSessionsArgs,
	viewerToken: string
) {
	const view = args.view ?? "inbox";
	const includeStale = args.includeStale ?? true;

	const bookingsPage = await fetchAdminSessionsListPage(ctx, args);

	const visibleSessions = applyAdminSessionListVisibility(bookingsPage.page, view, includeStale);

	const page = await loadAdminSessionListRows(ctx, visibleSessions, viewerToken);

	return { ...bookingsPage, page };
}
