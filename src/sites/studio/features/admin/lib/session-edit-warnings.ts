import { BOOKING_ADDON_QUANTITY_FIELD_NAMES } from "#/domain/booking/addon-quantities";
import {
	adminEditFieldLabels,
	adminEditPricingFields,
	getChangedAdminEditFields,
	getAdminEditFieldLabels
} from "#studio/features/admin/lib/admin-edit-draft";
import type { Doc } from "#convex/_generated/dataModel";
import {
	buildSessionEditDraft,
	type SessionEditDraft
} from "#studio/features/admin/lib/session-edit-draft";

type SessionRecord = Doc<"bookings">;

type SessionEditWarningField = keyof SessionEditDraft;

const googleEventFields: readonly SessionEditWarningField[] = [
	"name",
	"email",
	"service",
	"addons",
	"date",
	"time",
	"duration",
	...BOOKING_ADDON_QUANTITY_FIELD_NAMES,
	"notes"
];

const driveIdentityFields: readonly SessionEditWarningField[] = ["email", "accountName"];

const pricingFields: readonly SessionEditWarningField[] = adminEditPricingFields;

const sessionEditFieldLabels: Record<SessionEditWarningField, string> = {
	...adminEditFieldLabels,
	date: "Session date",
	email: "Customer email",
	name: "Customer name",
	phone: "Phone number",
	service: "Service",
	time: "Session time"
};

export function getSessionEditWarningState(session: SessionRecord, draft: SessionEditDraft) {
	const changedFields = getChangedAdminEditFields(
		draft,
		sessionEditFieldLabels,
		buildSessionEditDraft(session)
	);

	const googleEventFieldLabels = getAdminEditFieldLabels(
		changedFields,
		sessionEditFieldLabels,
		googleEventFields
	);

	const pricingFieldLabels = getAdminEditFieldLabels(
		changedFields,
		sessionEditFieldLabels,
		pricingFields
	);

	const driveIdentityFieldLabels = getAdminEditFieldLabels(
		changedFields,
		sessionEditFieldLabels,
		driveIdentityFields
	);

	return {
		changedFieldLabels: getAdminEditFieldLabels(changedFields, sessionEditFieldLabels),
		driveIdentityFieldLabels,
		googleEventFieldLabels,
		pricingFieldLabels,
		requiresConfirmation:
			googleEventFieldLabels.length > 0 ||
			pricingFieldLabels.length > 0 ||
			driveIdentityFieldLabels.length > 0
	};
}
