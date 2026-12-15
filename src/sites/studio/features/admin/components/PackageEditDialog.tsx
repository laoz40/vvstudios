import { createContext, useContext, useState } from "react";
import { Store, useSelector } from "@tanstack/react-store";
import { DialogDescription, DialogHeader, DialogTitle } from "#/components/ui/dialog";
import { Input } from "#/components/ui/input";
import { Label } from "#/components/ui/label";
import { RadioGroup, RadioGroupItem } from "#/components/ui/radio-group";
import { PACKAGE_SIZES } from "#/domain/booking/price-constants";
import { calculatePackageAmounts, isPackageSize } from "#/domain/booking/pricing";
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
import { usePackageEditAction } from "#studio/features/admin/hooks/usePackageEditAction";
import { setAdminEditDraftField } from "#studio/features/admin/lib/admin-edit-draft";
import type { AdminPackageRow } from "#studio/features/admin/lib/admin-packages";
import {
	buildPackageEditDraft,
	type PackageEditDraft
} from "#studio/features/admin/lib/package-edit-draft";

interface PackageEditDialogProps {
	packageRow: AdminPackageRow;
	onClose: () => void;
}

const compactFieldClassName = "grid gap-1.5";

const PackageEditStoreContext = createContext<Store<PackageEditDraft> | null>(null);

function usePackageEditStore() {
	const store = useContext(PackageEditStoreContext);

	if (store === null) {
		throw new Error("usePackageEditStore must be used inside PackageEditDialogForm.");
	}

	return store;
}

function PackageEditExpiresDateField() {
	const store = usePackageEditStore();
	const { isSaving } = useAdminEditFormContext();
	const expiresDate = useSelector(store, (draft) => draft.expiresDate);

	return (
		<div className={compactFieldClassName}>
			<Label htmlFor="edit-package-expires-date">Package expiry date</Label>
			<Input
				id="edit-package-expires-date"
				name="expiresDate"
				type="date"
				autoComplete="off"
				value={expiresDate}
				onChange={(event) => {
					setAdminEditDraftField(store, "expiresDate", event.target.value);
				}}
				required
				disabled={isSaving}
			/>
		</div>
	);
}

function PackageEditExpiresTimeField() {
	const store = usePackageEditStore();
	const { isSaving } = useAdminEditFormContext();
	const expiresTime = useSelector(store, (draft) => draft.expiresTime);

	return (
		<div className={compactFieldClassName}>
			<Label htmlFor="edit-package-expires-time">Package expiry time</Label>
			<Input
				id="edit-package-expires-time"
				name="expiresTime"
				type="time"
				autoComplete="off"
				value={expiresTime}
				onChange={(event) => {
					setAdminEditDraftField(store, "expiresTime", event.target.value);
				}}
				required
				disabled={isSaving}
			/>
		</div>
	);
}

function PackageEditPackageSizeField() {
	const store = usePackageEditStore();
	const { isSaving } = useAdminEditFormContext();
	const packageSize = useSelector(store, (draft) => draft.packageSize);

	return (
		<div className="grid gap-2">
			<Label>Package sessions</Label>
			<RadioGroup
				value={String(packageSize)}
				onValueChange={(value) => {
					const nextPackageSize = Number(value);

					if (isPackageSize(nextPackageSize)) {
						setAdminEditDraftField(store, "packageSize", nextPackageSize);
					}
				}}
				className={adminOptionRowClassName}>
				{PACKAGE_SIZES.map((optionPackageSize) => {
					const optionId = `edit-package-size-${optionPackageSize}`;

					return (
						<label
							key={optionPackageSize}
							htmlFor={optionId}
							className={adminOptionButtonClassName}>
							<RadioGroupItem
								id={optionId}
								value={String(optionPackageSize)}
								disabled={isSaving}
								className="sr-only"
							/>
							{optionPackageSize} sessions
						</label>
					);
				})}
			</RadioGroup>
		</div>
	);
}

interface PackageEditDialogFormProps {
	isSaving: boolean;
	billingSummary?: EditPaymentSummaryData | null;
	packageRow: AdminPackageRow;
	onClose: () => void;
	onSave: (values: PackageEditDraft) => Promise<void>;
}

function PackageEditDialogForm({
	isSaving,
	packageRow,
	onClose,
	onSave,
	billingSummary
}: PackageEditDialogFormProps) {
	const [draftStore] = useState(() => new Store(buildPackageEditDraft(packageRow)));
	const originalPrice = packageRow.totalDueAmount;

	return (
		<PackageEditStoreContext value={draftStore}>
			<AdminEditForm
				store={draftStore}
				idPrefix="edit-package"
				contactFieldNames={{
					name: "customerName",
					accountName: "accountName",
					abn: "abn",
					email: "customerEmail",
					phone: "customerPhone",
					notes: "notes"
				}}
				detailsLabel="Package details"
				details={
					<>
						<div className="grid gap-3 sm:grid-cols-2">
							<PackageEditExpiresDateField />
							<PackageEditExpiresTimeField />
						</div>

						<div className="grid gap-3 sm:grid-cols-2">
							<PackageEditPackageSizeField />
							<AdminEditDurationField />
						</div>
					</>
				}
				getPrice={(draft) => calculatePackageAmounts(draft).totalDueAmount}
				originalPrice={originalPrice}
				billingSummary={billingSummary}
				isSaving={isSaving}
				onDiscard={onClose}
				onSave={onSave}
			/>
		</PackageEditStoreContext>
	);
}

export function PackageEditDialog({ packageRow, onClose }: PackageEditDialogProps) {
	const editAction = usePackageEditAction(packageRow, onClose);

	return (
		<>
			<BusyDialog
				onClose={editAction.closeEditDialog}
				closeLabel="Close edit package dialog"
				isBusy={editAction.isSaving}
				className="flex max-h-dvh flex-col gap-4 overflow-hidden sm:max-w-3xl">
				<DialogHeader className="space-y-1 text-left">
					<DialogTitle>Edit package</DialogTitle>
					<DialogDescription>
						This will make changes to package {packageRow.receiptNumber ?? packageRow.id}. There is
						no turning back from this. USE CAUTION.
					</DialogDescription>
				</DialogHeader>

				<PackageEditDialogForm
					key={packageRow.id}
					isSaving={editAction.isSaving}
					packageRow={packageRow}
					onClose={editAction.closeEditDialog}
					onSave={editAction.handleEditPackage}
					billingSummary={{ paidAmount: packageRow.paidAmount ?? null }}
				/>
			</BusyDialog>
			<AdminEditConfirmationDialog
				confirmation={editAction.confirmation}
				nonPricingTitle="Package Info Changes"
				title="Confirm package changes"
			/>
		</>
	);
}
