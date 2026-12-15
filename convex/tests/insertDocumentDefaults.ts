import type { UserIdentity } from "convex/server";
import type { Doc } from "#convex/_generated/dataModel";
import {
	buildBookingSearchBlob,
	buildPackageSearchBlob
} from "#convex/shared/lib/adminSearch/adminSearchBlob";
import { appendClientNotes } from "#convex/sessions/lib/messages";
import type { createConvexTest } from "#convex/test.setup";
import { normalizePhone } from "#/domain/booking/contact";

type BookingInsert = Omit<Doc<"bookings">, "_id" | "_creationTime">;

type PackageInsert = Omit<Doc<"packages">, "_id" | "_creationTime">;

type BookingSettingsInsert = Omit<Doc<"bookingSettings">, "_id" | "_creationTime">;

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
	"name" | "phone" | "accountName" | "abn" | "email" | "instagramHandle" | "receiptNumber"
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

function packageDocument(
	fields: Omit<PackageInsert, "searchBlob" | "phone"> &
		Partial<Pick<PackageInsert, "searchBlob">> & { phone: string }
): PackageInsert {
	const phone = normalizePhone(fields.phone);
	const merged = { ...fields, phone };

	const searchBlob =
		merged.searchBlob ?? buildPackageSearchBlob(merged satisfies PackageSearchBlobSource);

	return { ...merged, searchBlob };
}

export async function seedBooking(
	t: TestClient,
	overrides: Partial<BookingInsert> & { notes?: string } = {}
) {
	const { notes, ...bookingOverrides } = overrides;

	return await t.run(async (ctx) => {
		const doc = bookingDocument({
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
			...bookingOverrides
		});

		const bookingId = await ctx.db.insert("bookings", {
			...doc,
			searchBlob: bookingOverrides.searchBlob ?? buildBookingSearchBlob({ ...doc, notes })
		});

		await appendClientNotes(ctx, bookingId, notes);

		return bookingId;
	});
}

export async function seedPackage(t: TestClient, overrides: Partial<PackageInsert> = {}) {
	const createdAt = overrides.createdAt ?? Date.parse("2030-01-01T00:00:00.000Z");

	return await t.run((ctx) =>
		ctx.db.insert(
			"packages",
			packageDocument({
				name: "Test customer",
				phone: "0400000000",
				accountName: "Test account",
				email: "customer@example.com",
				duration: "1h",
				addons: [],
				packageSize: 4,
				singleSessionAmount: 200,
				packageSubtotalAmount: 800,
				discountPercent: 10,
				discountAmount: 80,
				totalDueAmount: 720,
				status: "paid",
				archived: false,
				createdAt,
				paidAt:
					overrides.status === "pending_payment"
						? overrides.paidAt
						: (overrides.paidAt ?? createdAt),
				...overrides
			})
		)
	);
}

export async function seedBookingSettings(
	t: TestClient,
	overrides: Partial<BookingSettingsInsert> = {}
) {
	const key = overrides.key ?? "main";

	return await t.run(async (ctx) => {
		const existing = await ctx.db
			.query("bookingSettings")
			.withIndex("by_key", (query) => query.eq("key", key))
			.unique();

		if (existing) return existing._id;

		return await ctx.db.insert("bookingSettings", {
			key,
			leadTimeMinutes: 60,
			eventBufferMinutes: 15,
			maxDaysAhead: 30,
			weekSchedule: Array.from({ length: 7 }, () => ({ startTime: "09:00", endTime: "17:00" })),
			updatedAt: Date.now(),
			...overrides
		});
	});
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
