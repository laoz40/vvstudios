import type { Doc, Id } from "#convex/_generated/dataModel";
import { okAsync, ResultAsync } from "neverthrow";
import type { MutationCtx, QueryCtx } from "#convex/_generated/server";
import { normalizeAbn, normalizePhone } from "#/domain/booking/contact";
import {
	getEditorDisplayName,
	lookupEditorProfileByToken
} from "#convex/shared/lib/editorProfiles";
import { latestClientNotes } from "#convex/sessions/lib/messages";
import { okOrThrow } from "#convex/shared/lib/result";

export interface PackageContactSearchFields {
	name: string;
	phone: string;
	accountName: string;
	abn?: string;
	email: string;
	instagramHandle?: string;
}

interface ContactSearchBlobFields extends PackageContactSearchFields {
	receiptNumber?: string;
	notes?: string;
}

function joinSearchStrings(strings: Array<string | undefined>): string {
	return strings
		.filter((value): value is string => value !== undefined && value.length > 0)
		.join(" ");
}

function contactSearchStrings(
	fields: ContactSearchBlobFields,
	extraStrings: Array<string | undefined> = []
): Array<string | undefined> {
	return [
		fields.name,
		fields.accountName,
		fields.email,
		normalizePhone(fields.phone),
		fields.abn ? normalizeAbn(fields.abn) : undefined,
		fields.instagramHandle,
		fields.receiptNumber,
		...extraStrings,
		fields.notes
	];
}

export function buildBookingSearchBlob(
	fields: ContactSearchBlobFields,
	options?: { assignedEditorDisplayName?: string }
): string {
	return joinSearchStrings(contactSearchStrings(fields, [options?.assignedEditorDisplayName]));
}

export function buildPackageSearchBlob(fields: ContactSearchBlobFields): string {
	return joinSearchStrings(contactSearchStrings(fields));
}

function loadAssignedEditorDisplayName(ctx: QueryCtx, tokenIdentifier: string) {
	return lookupEditorProfileByToken(ctx, tokenIdentifier).map((editor) =>
		editor === null ? undefined : getEditorDisplayName(editor)
	);
}

export interface BookingSearchPatchOverrides extends Partial<ContactSearchBlobFields> {
	assignedEditorTokenIdentifier?: string;
	assignedEditorDisplayName?: string;
}

export interface BookingSearchBlobPatch {
	searchBlob: string;
	assignedEditorDisplayName?: string;
}

export function searchBlobPatchForBookingAsync(
	ctx: QueryCtx,
	booking: Doc<"bookings">,
	overrides: BookingSearchPatchOverrides = {}
) {
	const merged = { ...booking, ...overrides };
	const token = merged.assignedEditorTokenIdentifier;

	const editor =
		token && !merged.assignedEditorDisplayName
			? loadAssignedEditorDisplayName(ctx, token)
			: okAsync(token ? merged.assignedEditorDisplayName : undefined);

	return ResultAsync.combine([
		editor,
		ResultAsync.fromSafePromise(latestClientNotes(ctx, booking._id))
	]).map(([assignedEditorDisplayName, notes]) => ({
		searchBlob: buildBookingSearchBlob({ ...merged, notes }, { assignedEditorDisplayName }),
		assignedEditorDisplayName
	}));
}

export function searchBlobPatchForPackage(
	packageRecord: Doc<"packages">,
	overrides: Partial<ContactSearchBlobFields> = {}
) {
	return { searchBlob: buildPackageSearchBlob({ ...packageRecord, ...overrides }) };
}

export interface PackageSessionBookingContactSearchPatch extends PackageContactSearchFields {
	searchBlob: string;
	assignedEditorDisplayName?: string;
}

export function buildPackageSessionBookingContactSearchPatch(
	ctx: QueryCtx,
	booking: Doc<"bookings">,
	contactFields: PackageContactSearchFields
) {
	const phone = normalizePhone(contactFields.phone);

	return searchBlobPatchForBookingAsync(ctx, booking, { ...contactFields, phone }).map(
		(searchBlobPatch) => ({ ...contactFields, phone, ...searchBlobPatch })
	);
}

export function patchPackageSessionBookingContactSearch(
	ctx: MutationCtx,
	bookingId: Id<"bookings">,
	patch: PackageSessionBookingContactSearchPatch
) {
	return okOrThrow(ctx.db.patch("bookings", bookingId, patch).then(() => null));
}
