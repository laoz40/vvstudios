import type { UserIdentity } from "convex/server";
import type { Doc } from "#convex/_generated/dataModel";
import {
	buildBookingSearchBlob,
	buildPackageSearchBlob
} from "#convex/shared/lib/adminSearch/adminSearchBlob";
import type { createConvexTest } from "#convex/test.setup";
import { normalizePhone } from "#/domain/booking/contact";

type BookingInsert = Omit<Doc<"bookings">, "_id" | "_creationTime">;

type PackageInsert = Omit<Doc<"packages">, "_id" | "_creationTime">;

type EditorProfileInsert = Omit<Doc<"editorProfiles">, "_id" | "_creationTime">;

type TestClient = ReturnType<typeof createConvexTest>;

export const adminIdentity = {
	tokenIdentifier: "https://clerk.example|admin",
	subject: "admin",
	issuer: "https://clerk.example",
	email: "admin@example.com",
	publicMetadata: { role: "admin" }
} satisfies UserIdentity;

type BookingSearchBlobSource = Pick<
	BookingInsert,
	"name" | "phone" | "accountName" | "abn" | "email" | "instagramHandle" | "receiptNumber" | "notes"
>;

type PackageSearchBlobSource = Pick<
	PackageInsert,
	"name" | "phone" | "accountName" | "abn" | "email" | "instagramHandle" | "receiptNumber" | "notes"
>;

export function bookingDocument(
	fields: Omit<BookingInsert, "searchBlob" | "phone"> &
		Partial<Pick<BookingInsert, "searchBlob">> & { phone: string }
): BookingInsert {
	const phone = normalizePhone(fields.phone);
	const merged = { ...fields, phone };

	const searchBlob =
		merged.searchBlob ?? buildBookingSearchBlob(merged satisfies BookingSearchBlobSource);

	return { ...merged, searchBlob };
}

export function packageDocument(
	fields: Omit<PackageInsert, "searchBlob" | "phone"> &
		Partial<Pick<PackageInsert, "searchBlob">> & { phone: string }
): PackageInsert {
	const phone = normalizePhone(fields.phone);
	const merged = { ...fields, phone };

	const searchBlob =
		merged.searchBlob ?? buildPackageSearchBlob(merged satisfies PackageSearchBlobSource);

	return { ...merged, searchBlob };
}

export async function seedBooking(t: TestClient, overrides: Partial<BookingInsert> = {}) {
	return await t.run((ctx) =>
		ctx.db.insert(
			"bookings",
			bookingDocument({
				name: "Test customer",
				phone: "0400000000",
				accountName: "Test account",
				email: "customer@example.com",
				date: "2030-01-10",
				time: "10:00",
				sessionStartAt: Date.parse("2030-01-09T23:00:00.000Z"),
				duration: "1h",
				service: "Table Setup",
				addons: [],
				status: "confirmed",
				archived: false,
				pendingPaymentCreatedAt: Date.parse("2030-01-01T00:00:00.000Z"),
				...overrides
			})
		)
	);
}

export async function seedEditorProfile(
	t: TestClient,
	overrides: Partial<EditorProfileInsert> = {}
) {
	return await t.run((ctx) =>
		ctx.db.insert("editorProfiles", {
			tokenIdentifier: "https://clerk.example|editor",
			displayName: "Test Editor",
			email: "editor@example.com",
			isActive: true,
			lastAssignedAt: null,
			totalEdits: 0,
			...overrides
		})
	);
}
