import { createContext, useContext, useState } from "react";
import { Store, useSelector } from "@tanstack/react-store";
import { Button } from "#/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle
} from "#/components/ui/dialog";
import { Input } from "#/components/ui/input";
import { Label } from "#/components/ui/label";
import { RadioGroup, RadioGroupItem } from "#/components/ui/radio-group";
import { SERVICES } from "#/domain/booking/catalog";
import { formatAudAmount } from "#/domain/booking/money";
import { getBookingTotal } from "#/domain/booking/pricing";
import { AdminEditConfirmationDialog } from "#studio/features/admin/components/AdminEditConfirmationDialog";
import {
	AdminEditDurationField,
	AdminEditForm,
	adminOptionButtonClassName,
	adminOptionRowClassName,
	useAdminEditFormContext
} from "#studio/features/admin/components/AdminEditFormSections";
import { BusyDialog } from "#studio/features/admin/components/BusyDialog";
import type { EditPaymentSummaryData } from "#studio/features/admin/components/EditPaymentSummary";
import { useEditAction } from "#studio/features/admin/hooks/useEditAction";
import { setAdminEditDraftField } from "#studio/features/admin/lib/admin-edit-draft";
import type { SessionRecord } from "#studio/features/admin/lib/admin-sessions";
import {
	buildSessionEditDraft,
	type SessionEditDraft
} from "#studio/features/admin/lib/session-edit-draft";
import { resolveBookingReceiptNumberForDisplay } from "#studio/features/booking-invoice/lib/receipt-number";
import { toOptionId } from "#studio/lib/bookingdatetime";

type SessionEditDialogProps = { session: SessionRecord; onClose: () => void };

const compactFieldClassName = "grid gap-1.5";

const SessionEditStoreContext = createContext<Store<SessionEditDraft> | null>(null);

function useSessionEditStore() {
	const store = useContext(SessionEditStoreContext);

	if (store === null) {
		throw new Error("useSessionEditStore must be used inside SessionEditDialogForm.");
	}

	return store;
}

function SessionEditDateField() {
	const store = useSessionEditStore();
	const { isSaving } = useAdminEditFormContext();
	const date = useSelector(store, (draft) => draft.date);

	return (
		<div className={compactFieldClassName}>
			<Label htmlFor="edit-session-date">Session date</Label>
			<Input
				id="edit-session-date"
				name="date"
				type="date"
				autoComplete="off"
				value={date}
				onChange={(event) => {
					setAdminEditDraftField(store, "date", event.target.value);
				}}
				required
				disabled={isSaving}
			/>
		</div>
	);
}

function SessionEditTimeField() {
	const store = useSessionEditStore();
	const { isSaving } = useAdminEditFormContext();
	const time = useSelector(store, (draft) => draft.time);

	return (
		<div className={compactFieldClassName}>
			<Label htmlFor="edit-session-time">Session time</Label>
			<Input
				id="edit-session-time"
				name="time"
				type="time"
				autoComplete="off"
				value={time}
				onChange={(event) => {
					setAdminEditDraftField(store, "time", event.target.value);
				}}
				required
				disabled={isSaving}
			/>
		</div>
	);
}

function SessionEditServiceField() {
	const store = useSessionEditStore();
	const { isSaving } = useAdminEditFormContext();
	const service = useSelector(store, (draft) => draft.service);

	return (
		<div className="grid gap-2">
			<Label>Service</Label>
			<RadioGroup
				value={service}
				onValueChange={(value) => {
					const nextService = SERVICES.find((option) => option === value);

					if (nextService) {
						setAdminEditDraftField(store, "service", nextService);
					}
				}}
				className={adminOptionRowClassName}>
				{SERVICES.map((option) => {
					const optionId = `edit-service-${toOptionId(option)}`;

					return (
						<label
							key={option}
							htmlFor={optionId}
							className={adminOptionButtonClassName}>
							<RadioGroupItem
								id={optionId}
								value={option}
								disabled={isSaving}
								className="sr-only"
							/>
							{option}
						</label>
					);
				})}
			</RadioGroup>
		</div>
	);
}

type SessionEditDialogFormProps = {
	session: SessionRecord;
	onClose: () => void;
	onSave: (values: SessionEditDraft) => Promise<void>;
	isSaving: boolean;
	billingSummary?: EditPaymentSummaryData | null;
};

function SessionEditDialogForm({
	session,
	onClose,
	onSave,
	isSaving,
	billingSummary
}: SessionEditDialogFormProps) {
	const [draftStore] = useState(() => new Store(buildSessionEditDraft(session)));
	const originalPrice = getBookingTotal(buildSessionEditDraft(session));
	const paymentSummary = session.packageId ? null : billingSummary;

	return (
		<SessionEditStoreContext value={draftStore}>
			<AdminEditForm
				store={draftStore}
				idPrefix="edit-session"
				contactFieldNames={{
					name: "name",
					accountName: "accountName",
					abn: "abn",
					email: "email",
					phone: "phone",
					notes: "notes"
				}}
				detailsLabel="Session details"
				details={
					<>
						<div className="grid gap-3 sm:grid-cols-2">
							<SessionEditDateField />
							<SessionEditTimeField />
						</div>

						<div className="grid gap-3 sm:grid-cols-2">
							<AdminEditDurationField />
							<SessionEditServiceField />
						</div>
					</>
				}
				getPrice={getBookingTotal}
				originalPrice={originalPrice}
				billingSummary={paymentSummary}
				paymentNote={
					session.packageId &&
					billingSummary?.paidAmount !== null &&
					billingSummary?.paidAmount !== undefined ? (
						<p className="text-sm">
							Package paid: {formatAudAmount(billingSummary.paidAmount)}. Remote Podcast is invoiced
							with the package adjustment.
						</p>
					) : null
				}
				isSaving={isSaving}
				onDiscard={onClose}
				onSave={onSave}
			/>
		</SessionEditStoreContext>
	);
}

function ReplacementEventDialog({ onClose }: { onClose: () => void }) {
	return (
		<Dialog
			open
			onOpenChange={(open) => {
				if (!open) onClose();
			}}>
			<DialogContent className="sm:max-w-md">
				<DialogHeader>
					<DialogTitle>Google Calendar event repaired</DialogTitle>
					<DialogDescription>
						The old Google Calendar event was missing or deleted, so a replacement event was created
						and linked to this session.
					</DialogDescription>
				</DialogHeader>
				<DialogFooter>
					<Button
						type="button"
						onClick={onClose}>
						OK
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}

export function SessionEditDialog({ session, onClose }: SessionEditDialogProps) {
	const editAction = useEditAction(session, onClose);
	const bookingId = resolveBookingReceiptNumberForDisplay(session) ?? session._id;

	if (editAction.isReplacementEventDialogOpen && !editAction.confirmation.isOpen) {
		return <ReplacementEventDialog onClose={onClose} />;
	}

	return (
		<>
			<BusyDialog
				onClose={editAction.closeEditDialog}
				closeLabel="Close edit session dialog"
				isBusy={editAction.isSaving}
				className="flex max-h-dvh flex-col gap-4 overflow-hidden sm:max-w-3xl">
				<DialogHeader className="space-y-1 text-left">
					<DialogTitle>Edit session</DialogTitle>
					<DialogDescription>
						This will make changes to session {bookingId}. There is no turning back from this. USE
						CAUTION.
					</DialogDescription>
				</DialogHeader>

				<SessionEditDialogForm
					key={bookingId}
					session={session}
					onClose={editAction.closeEditDialog}
					onSave={editAction.handleEditBooking}
					isSaving={editAction.isSaving}
					billingSummary={{ paidAmount: session.paidAmount ?? null }}
				/>
			</BusyDialog>
			<AdminEditConfirmationDialog confirmation={editAction.confirmation} />
		</>
	);
}
