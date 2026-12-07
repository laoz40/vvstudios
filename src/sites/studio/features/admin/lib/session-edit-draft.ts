import type { Doc } from "#convex/_generated/dataModel";
import { normalizeEditDraftAddonQuantities } from "#studio/features/admin/lib/admin-edit-draft";
import { type BookingAddonQuantities } from "#/domain/booking/addon-quantities";
import { type BookingFormValues } from "#studio/features/booking-form/lib/booking-form-model";
import { toAdminSessionDuration } from "#studio/features/admin/lib/admin-sessions";

type SessionRecord = Doc<"bookings">;

export type SessionEditDraft = {
	accountName: string;
	addons: BookingFormValues["addons"];
	abn: string;
	date: string;
} & BookingAddonQuantities & {
		duration: BookingFormValues["duration"];
		email: string;
		name: string;
		notes: string;
		phone: string;
		service: SessionRecord["service"];
		time: string;
	};

export function buildSessionEditDraft(session: SessionRecord): SessionEditDraft {
	return {
		name: session.name,
		accountName: session.accountName,
		abn: session.abn ?? "",
		date: session.date,
		...normalizeEditDraftAddonQuantities(session),
		time: session.time,
		duration: toAdminSessionDuration(session.duration),
		service: session.service,
		addons: [...session.addons],
		email: session.email,
		phone: session.phone,
		notes: session.notes ?? ""
	};
}
