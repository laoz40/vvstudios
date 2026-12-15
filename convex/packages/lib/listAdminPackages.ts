import {
	calculatePaidAmount,
	summarizeCustomPackageStripeInvoices
} from "#convex/stripe/lib/invoices";
import { okAsync, type ResultAsync as ResultAsyncType } from "neverthrow";
import {
	passesAdminListVisibility,
	toAdminSearchListPage
} from "#convex/shared/lib/adminSearch/adminListVisibility";
import { okOrThrow } from "#convex/shared/lib/result";
import type { Doc } from "#convex/_generated/dataModel";
import type { QueryCtx } from "#convex/_generated/server";
import { exhaustiveCheck } from "#/lib/result";
import { normalizeAbn, normalizePhone } from "#/domain/booking/contact";
import {
	adminPartialFieldSearchArgs,
	type AdminPackagePartialFieldSearchArgs
} from "#convex/shared/lib/adminSearch/adminSearchPrefixFilters";
import {
	parseTrimmedAdminSearchQuery,
	type ParsedAdminSearchQuery
} from "#/domain/admin-search/adminSearchQuery";
import {
	applyAdminArchivedSearchFilter,
	emptyAdminSearchListPage,
	type AdminArchivedListView,
	type AdminSearchListPage
} from "#convex/shared/lib/adminSearch/adminListSearchPage";

export type AdminPackagesView = AdminArchivedListView;

export type AdminPackageListSortDirection = "asc" | "desc";

interface AdminPackagePaginationOpts {
	numItems: number;
	cursor: string | null;
}

export interface ListAdminPackagesArgs {
	sortDirection?: AdminPackageListSortDirection;
	view?: AdminPackagesView;
	includeStale?: boolean;
	paginationOpts: AdminPackagePaginationOpts;
	searchQuery?: string;
}

interface AdminPackageSearchContext {
	sortDirection: AdminPackageListSortDirection;
	view: AdminPackagesView;
	includeStale: boolean;
	paginationOpts: AdminPackagePaginationOpts;
}

interface AdminBlobSearchIndexArgs {
	searchText: string;
	view: AdminArchivedListView;
	paginationOpts: AdminPackagePaginationOpts;
}

interface AdminPackageFieldSearchIndexArgs
	extends AdminPackagePartialFieldSearchArgs, AdminBlobSearchIndexArgs {}

interface AdminPackageSearchWithQueryContext extends AdminPackageSearchContext {
	parsedQuery: ParsedAdminSearchQuery;
}

export function applyAdminPackageListVisibility(
	packages: Doc<"packages">[],
	view: AdminPackagesView,
	includeStale: boolean
) {
	return packages.filter((packageRecord) =>
		passesAdminListVisibility({
			archived: packageRecord.archived,
			createdAt: packageRecord.createdAt,
			includeStale,
			status: packageRecord.status,
			view
		})
	);
}

function mapAdminPackageSearchPage<T>(
	paginationOpts: AdminPackagePaginationOpts,
	dbPage: { continueCursor: string; isDone: boolean; page: T[] }
): AdminSearchListPage<T> {
	return toAdminSearchListPage(paginationOpts.cursor, dbPage);
}

function paginateAdminPackagesFieldSearch(ctx: QueryCtx, args: AdminPackageFieldSearchIndexArgs) {
	const { paginationOpts } = args;

	return okOrThrow(
		ctx.db
			.query("packages")
			.withSearchIndex(args.indexName, (indexQuery) =>
				applyAdminArchivedSearchFilter(indexQuery, args.searchField, args.searchText, args.view)
			)
			.paginate({ cursor: paginationOpts.cursor, numItems: paginationOpts.numItems })
	).map((dbPage) => mapAdminPackageSearchPage(paginationOpts, dbPage));
}

function paginateAdminPackagesBlobSearch(ctx: QueryCtx, args: AdminBlobSearchIndexArgs) {
	const { paginationOpts } = args;

	return okOrThrow(
		ctx.db
			.query("packages")
			.withSearchIndex("search_admin_blob", (indexQuery) =>
				applyAdminArchivedSearchFilter(indexQuery, "searchBlob", args.searchText, args.view)
			)
			.paginate({ cursor: paginationOpts.cursor, numItems: paginationOpts.numItems })
	).map((dbPage) => mapAdminPackageSearchPage(paginationOpts, dbPage));
}

function paginatePackagesByEmail(ctx: QueryCtx, args: AdminPackageSearchContext, email: string) {
	const { paginationOpts } = args;

	return okOrThrow(
		ctx.db
			.query("packages")
			.withIndex("by_email", (indexQuery) => indexQuery.eq("email", email))
			.paginate({ cursor: paginationOpts.cursor, numItems: paginationOpts.numItems })
	).map((dbPage) => mapAdminPackageSearchPage(paginationOpts, dbPage));
}

function paginatePackagesByReceipt(
	ctx: QueryCtx,
	args: AdminPackageSearchContext,
	receiptNumber: string
) {
	const { paginationOpts } = args;

	return okOrThrow(
		ctx.db
			.query("packages")
			.withIndex("by_receiptNumber", (indexQuery) => indexQuery.eq("receiptNumber", receiptNumber))
			.paginate({ cursor: paginationOpts.cursor, numItems: paginationOpts.numItems })
	).map((dbPage) => mapAdminPackageSearchPage(paginationOpts, dbPage));
}

function paginatePackagesByPhone(
	ctx: QueryCtx,
	args: AdminPackageSearchContext,
	phoneQuery: string
) {
	const canonicalPhone = normalizePhone(phoneQuery);

	if (canonicalPhone.length === 0) {
		return okAsync(emptyAdminSearchListPage<Doc<"packages">>());
	}

	const { paginationOpts } = args;

	return okOrThrow(
		ctx.db
			.query("packages")
			.withIndex("by_phone", (indexQuery) => indexQuery.eq("phone", canonicalPhone))
			.paginate({ cursor: paginationOpts.cursor, numItems: paginationOpts.numItems })
	).map((dbPage) => mapAdminPackageSearchPage(paginationOpts, dbPage));
}

function paginatePackagesByAbn(ctx: QueryCtx, args: AdminPackageSearchContext, abnQuery: string) {
	const normalizedAbn = normalizeAbn(abnQuery);

	if (normalizedAbn.length === 0) {
		return okAsync(emptyAdminSearchListPage<Doc<"packages">>());
	}

	const { paginationOpts } = args;

	return okOrThrow(
		ctx.db
			.query("packages")
			.withIndex("by_abn", (indexQuery) => indexQuery.eq("abn", normalizedAbn))
			.paginate({ cursor: paginationOpts.cursor, numItems: paginationOpts.numItems })
	).map((dbPage) => mapAdminPackageSearchPage(paginationOpts, dbPage));
}

function paginateAdminPackagesByPrefixQuery(
	ctx: QueryCtx,
	args: AdminPackageSearchContext,
	parsedQuery: Exclude<
		ParsedAdminSearchQuery,
		{ kind: "blob" } | { kind: "editor" } | { kind: "date" }
	>
) {
	switch (parsedQuery.kind) {
		case "email":
			return paginatePackagesByEmail(ctx, args, parsedQuery.value);
		case "receipt":
			return paginatePackagesByReceipt(ctx, args, parsedQuery.value);
		case "phone":
			return paginatePackagesByPhone(ctx, args, parsedQuery.value);
		case "abn":
			return paginatePackagesByAbn(ctx, args, parsedQuery.value);
		case "name":
		case "account":
		case "ig": {
			const fieldSearch = adminPartialFieldSearchArgs(parsedQuery);

			return paginateAdminPackagesFieldSearch(ctx, {
				...fieldSearch,
				view: args.view,
				paginationOpts: args.paginationOpts
			});
		}

		default:
			return exhaustiveCheck(parsedQuery);
	}
}

function paginateAdminPackagesWithSearch(
	ctx: QueryCtx,
	args: AdminPackageSearchWithQueryContext
): ResultAsyncType<AdminSearchListPage<Doc<"packages">>, never> {
	const { parsedQuery } = args;

	if (parsedQuery.kind === "editor" || parsedQuery.kind === "date") {
		return okAsync(emptyAdminSearchListPage<Doc<"packages">>());
	}

	if (parsedQuery.kind === "blob") {
		if (parsedQuery.text.length === 0) {
			return okAsync(emptyAdminSearchListPage<Doc<"packages">>());
		}

		return paginateAdminPackagesBlobSearch(ctx, {
			searchText: parsedQuery.text,
			view: args.view,
			paginationOpts: args.paginationOpts
		});
	}

	return paginateAdminPackagesByPrefixQuery(ctx, args, parsedQuery);
}

function paginateAdminPackagesWithoutSearch(ctx: QueryCtx, args: AdminPackageSearchContext) {
	const { sortDirection, view, paginationOpts } = args;

	if (view === "inbox") {
		return okOrThrow(
			ctx.db
				.query("packages")
				.withIndex("by_archived_and_createdAt", (query) => query.eq("archived", false))
				.order(sortDirection)
				.paginate(paginationOpts)
		).map((packagesPage) => ({
			continueCursor: packagesPage.continueCursor,
			isDone: packagesPage.isDone,
			page: packagesPage.page,
			refineSearch: false
		}));
	}

	return okOrThrow(
		ctx.db.query("packages").withIndex("by_createdAt").order(sortDirection).paginate(paginationOpts)
	).map((packagesPage) => ({
		continueCursor: packagesPage.continueCursor,
		isDone: packagesPage.isDone,
		page: packagesPage.page,
		refineSearch: false
	}));
}

export function fetchAdminPackagesListPage(
	ctx: QueryCtx,
	args: ListAdminPackagesArgs
): ResultAsyncType<AdminSearchListPage<Doc<"packages">>, never> {
	const sortDirection = args.sortDirection ?? "desc";
	const view = args.view ?? "inbox";
	const includeStale = args.includeStale ?? false;
	const parsedSearchQuery = parseTrimmedAdminSearchQuery(args.searchQuery);

	const searchContext: AdminPackageSearchContext = {
		sortDirection,
		view,
		includeStale,
		paginationOpts: args.paginationOpts
	};

	return parsedSearchQuery
		? paginateAdminPackagesWithSearch(ctx, { ...searchContext, parsedQuery: parsedSearchQuery })
		: paginateAdminPackagesWithoutSearch(ctx, searchContext);
}

export function getPackageAdjustment(ctx: QueryCtx, packageId: Doc<"packages">["_id"]) {
	return okOrThrow(
		ctx.db
			.query("packageAdjustments")
			.withIndex("by_packageId", (query) => query.eq("packageId", packageId))
			.unique()
	);
}

export function buildAdminPackageListRow(
	packageFromDb: Doc<"packages">,
	adjustment: Doc<"packageAdjustments"> | null,
	sessions: Doc<"bookings">[],
	[invoices, sessionInvoices]: [Doc<"stripeInvoices">[], Doc<"stripeInvoices">[]]
) {
	return {
		...packageFromDb,
		bookedSessions: sessions.length,
		areSessionsComplete: adjustment !== null,
		adjustment:
			adjustment?.outcome === "invoice_required"
				? {
						_id: adjustment._id,
						totalAmount: adjustment.totalAmount,
						invoiceDueAt: adjustment.invoiceDueAt,
						invoiceEmailStatus: adjustment.invoiceEmailStatus,
						paymentStatus: adjustment.paymentStatus
					}
				: null,
		paidAmount: calculatePaidAmount({
			originalPaidAmount: packageFromDb.originalPaidAmount ?? null,
			invoices: [...invoices, ...sessionInvoices]
		}),
		customStripeInvoicesSummary: summarizeCustomPackageStripeInvoices(invoices)
	};
}
