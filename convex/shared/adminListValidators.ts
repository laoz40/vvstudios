import { paginationOptsValidator } from "convex/server";
import { v } from "convex/values";

export const adminListQueryArgsValidator = {
	paginationOpts: paginationOptsValidator,
	sortDirection: v.optional(v.union(v.literal("asc"), v.literal("desc"))),
	view: v.optional(v.union(v.literal("inbox"), v.literal("all"))),
	includeStale: v.optional(v.boolean()),
	searchQuery: v.optional(v.string())
};
