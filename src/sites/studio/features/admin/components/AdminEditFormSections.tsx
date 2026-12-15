import { createContext, useContext, type ReactNode } from "react";
import { LoaderCircle } from "lucide-react";
import { useSelector, type Store } from "@tanstack/react-store";
import {
	Accordion,
	AccordionContent,
	AccordionItem,
	AccordionTrigger
} from "#/components/ui/accordion";
import { Button } from "#/components/ui/button";
import { DialogFooter } from "#/components/ui/dialog";
import { Input } from "#/components/ui/input";
import { Label } from "#/components/ui/label";
import { RadioGroup, RadioGroupItem } from "#/components/ui/radio-group";
import { Textarea } from "#/components/ui/textarea";
import {
	pickBookingAddonQuantities,
	type BookingAddonQuantities
} from "#/domain/booking/addon-quantities";
import { DURATION_OPTIONS } from "#/domain/booking/catalog";
import { AdminAddonOptions } from "#studio/features/admin/components/AdminAddonOptions";
import {
	EditPriceSummary,
	type EditPaymentSummaryData
} from "#studio/features/admin/components/EditPaymentSummary";
import { setAdminEditDraftField } from "#studio/features/admin/lib/admin-edit-draft";
import type { BookingFormValues } from "#studio/features/booking-form/lib/booking-form-model";
import { toOptionId } from "#studio/lib/bookingdatetime";

export const adminOptionRowClassName = "grid grid-cols-3 gap-2";

export const adminOptionButtonClassName =
	"flex cursor-pointer items-center justify-center px-2 py-1.5 rounded-md border text-sm font-medium whitespace-nowrap transition-colors has-checked:border-primary has-checked:bg-primary/5";

const accordionTriggerClassName = "!py-3 !text-base !font-bold hover:!text-primary";

const accordionContentClassName = "space-y-3 pb-3 pt-1 text-sm md:text-sm md:pb-3";

interface PricingDraft extends BookingAddonQuantities {
	addons: BookingFormValues["addons"];
	duration: BookingFormValues["duration"];
}

interface PricingDraftSource {
	get: () => PricingDraft;
	subscribe: (listener: (value: PricingDraft) => void) => { unsubscribe: () => void };
}

interface AdminEditFormContextValue {
	idPrefix: string;
	isSaving: boolean;
	pricingSource: PricingDraftSource;
	setDuration: (duration: BookingFormValues["duration"]) => void;
}

const AdminEditFormContext = createContext<AdminEditFormContextValue | null>(null);

export function useAdminEditFormContext() {
	const context = useContext(AdminEditFormContext);

	if (context === null) {
		throw new Error("useAdminEditFormContext must be used inside AdminEditForm.");
	}

	return context;
}

type ContactField = "name" | "accountName" | "abn" | "email" | "phone" | "notes";

const contactFields = {
	name: { label: "Customer name", autoComplete: "name", required: true },
	accountName: { label: "Account name", autoComplete: "organization", required: true },
	abn: { label: "ABN", autoComplete: "off", required: false },
	email: { label: "Email", autoComplete: "email", required: true },
	phone: { label: "Phone number", autoComplete: "tel", required: true },
	notes: { label: "Client notes", autoComplete: "off", required: false }
} satisfies Record<ContactField, { label: string; autoComplete: string; required: boolean }>;

function AdminEditContactField<T>({
	store,
	field,
	kind
}: {
	store: Store<T>;
	field: keyof T;
	kind: ContactField;
}) {
	const { idPrefix, isSaving } = useAdminEditFormContext();
	const value = useSelector(store, (draft) => String(draft[field]));
	const config = contactFields[kind];
	const id = `${idPrefix}-${kind}`;

	const setValue = (nextValue: string) =>
		store.setState((current) => ({ ...current, [field]: nextValue }));

	let type = "text";
	let inputMode: "numeric" | "tel" | undefined;

	if (kind === "email") type = "email";

	if (kind === "phone") {
		type = "tel";
		inputMode = "tel";
	}

	if (kind === "abn") inputMode = "numeric";

	return (
		<div className="grid gap-1.5">
			<Label htmlFor={id}>{config.label}</Label>
			{kind === "notes" ? (
				<Textarea
					id={id}
					name={String(field)}
					autoComplete={config.autoComplete}
					rows={2}
					value={value}
					onChange={(event) => setValue(event.target.value)}
					placeholder="Optional"
					disabled={isSaving}
				/>
			) : (
				<Input
					id={id}
					name={String(field)}
					autoComplete={config.autoComplete}
					type={type}
					inputMode={inputMode}
					spellCheck={kind === "abn" || kind === "email" ? false : undefined}
					value={value}
					onChange={(event) => setValue(event.target.value)}
					required={config.required}
					placeholder={kind === "abn" ? "Optional" : undefined}
					disabled={isSaving}
				/>
			)}
		</div>
	);
}

export function AdminEditDurationField() {
	const { idPrefix, isSaving, pricingSource, setDuration } = useAdminEditFormContext();
	const duration = useSelector(pricingSource, (draft) => draft.duration);

	return (
		<div className="grid gap-2">
			<Label>Session duration</Label>
			<RadioGroup
				value={duration}
				onValueChange={(value) => {
					const next = DURATION_OPTIONS.find((option) => option === value);

					if (next) setDuration(next);
				}}
				className={adminOptionRowClassName}>
				{DURATION_OPTIONS.map((option) => {
					const id = `${idPrefix}-duration-${toOptionId(option)}`;

					return (
						<label
							key={option}
							htmlFor={id}
							className={adminOptionButtonClassName}>
							<RadioGroupItem
								id={id}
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

function AdminEditAddonsSection<T extends PricingDraft>({ store }: { store: Store<T> }) {
	const { isSaving } = useAdminEditFormContext();

	return (
		<AdminAddonOptions
			initialAddons={store.state.addons}
			initialQuantities={pickBookingAddonQuantities(store.state)}
			disabled={isSaving}
			onChange={(next) => store.setState((current) => ({ ...current, ...next }))}
		/>
	);
}

function AdminEditPriceSummary<T extends PricingDraft>({
	store,
	originalPrice,
	billingSummary,
	getPrice
}: {
	store: Store<T>;
	originalPrice: number;
	billingSummary?: EditPaymentSummaryData | null;
	getPrice: (draft: T) => number;
}) {
	const newPrice = useSelector(store, getPrice);

	return (
		<EditPriceSummary
			currentTotal={originalPrice}
			newTotal={newPrice}
			summary={billingSummary}
		/>
	);
}

export function AdminEditForm<T extends PricingDraft>({
	store,
	idPrefix,
	contactFieldNames,
	detailsLabel,
	details,
	billingSummary,
	originalPrice,
	getPrice,
	paymentNote,
	isSaving,
	onDiscard,
	onSave
}: {
	store: Store<T>;
	idPrefix: string;
	contactFieldNames: Record<ContactField, keyof T>;
	detailsLabel: string;
	details: ReactNode;
	billingSummary?: EditPaymentSummaryData | null;
	originalPrice: number;
	getPrice: (draft: T) => number;
	paymentNote?: ReactNode;
	isSaving: boolean;
	onDiscard: () => void;
	onSave: (draft: T) => Promise<void>;
}) {
	const contactFieldsInOrder = ["name", "accountName", "abn", "email", "phone"] as const;

	const formContext: AdminEditFormContextValue = {
		idPrefix,
		isSaving,
		pricingSource: store,
		setDuration: (duration) => setAdminEditDraftField(store, "duration", duration)
	};

	return (
		<AdminEditFormContext value={formContext}>
			<form
				className="flex min-h-0 flex-col gap-3 overflow-y-auto overscroll-contain pr-1"
				data-lenis-prevent
				onSubmit={(event) => {
					event.preventDefault();
					void onSave(store.state);
				}}>
				<Accordion
					type="single"
					collapsible
					className="w-full">
					<AccordionItem value="client-details">
						<AccordionTrigger className={accordionTriggerClassName}>
							Client details
						</AccordionTrigger>
						<AccordionContent className={accordionContentClassName}>
							<div className="grid gap-3 sm:grid-cols-2">
								{contactFieldsInOrder.map((field) => (
									<AdminEditContactField
										key={field}
										store={store}
										field={contactFieldNames[field]}
										kind={field}
									/>
								))}
							</div>
							<AdminEditContactField
								store={store}
								field={contactFieldNames.notes}
								kind="notes"
							/>
						</AccordionContent>
					</AccordionItem>
					<AccordionItem value="details">
						<AccordionTrigger className={accordionTriggerClassName}>
							{detailsLabel}
						</AccordionTrigger>
						<AccordionContent className={accordionContentClassName}>{details}</AccordionContent>
					</AccordionItem>
					<AccordionItem value="addons">
						<AccordionTrigger className={accordionTriggerClassName}>Add-ons</AccordionTrigger>
						<AccordionContent className={accordionContentClassName}>
							<AdminEditAddonsSection store={store} />
						</AccordionContent>
					</AccordionItem>
				</Accordion>

				<AdminEditPriceSummary
					store={store}
					getPrice={getPrice}
					originalPrice={originalPrice}
					billingSummary={billingSummary}
				/>
				{paymentNote}

				<DialogFooter className="gap-2">
					<Button
						type="button"
						variant="outline"
						onClick={onDiscard}
						disabled={isSaving}>
						Discard changes
					</Button>
					<Button
						type="submit"
						variant="destructive"
						disabled={isSaving}>
						{isSaving ? <LoaderCircle className="size-4 animate-spin" /> : null}
						{isSaving ? "Saving" : "I am sure I want to make permanent changes"}
					</Button>
				</DialogFooter>
			</form>
		</AdminEditFormContext>
	);
}
