import { useState } from "react";
import {
	Popover,
	PopoverContent,
	PopoverHeader,
	PopoverTitle,
	PopoverTrigger
} from "#/components/ui/popover";
import { Separator } from "#/components/ui/separator";
import { cn } from "#/lib/utils";
import { copyText } from "#studio/features/admin/components/AdminDashboardTableUtils";
import {
	AdminSearchFieldPopover,
	type AdminSearchFieldPopoverExtraField
} from "#studio/features/admin/components/AdminSearchFieldPopover";
import type { DeliverableStatus } from "#studio/features/admin/lib/session-edit-status";

export type MockAdminSession = {
	id: string;
	name: string;
	account: string;
	email: string;
	phone: string;
	receipt: string;
	ig: string;
	editor: string;
	abn: string;
	date: string;
	dateDisplay: string;
	relativeDate: string;
	timeDisplay: string;
	createdDate: string;
	createdTime: string;
	service: string;
	addons: readonly string[];
	completeEditQuantity: string;
	handcraftedClipsQuantity: string;
	packageLabel: string | null;
	clientNotes: string;
	editorNotes: string;
	adminNotes: string;
	checkoutAmount: string;
	invoiceAmount: string | null;
	totalAmount: string;
	deliverableStatus: DeliverableStatus;
	hasDriveAlert: boolean;
	archived: boolean;
};

export const INITIAL_MOCK_ADMIN_SESSIONS: MockAdminSession[] = [
	{
		id: "1",
		name: "Alex Rivera",
		account: "Rivera Media",
		email: "alex@rivera.co",
		phone: "0412 555 014",
		receipt: "VV-2026-0142",
		ig: "@alexrivera",
		editor: "Sam",
		abn: "12 345 678 901",
		date: "2026-05-12",
		dateDisplay: "12 May 2026",
		relativeDate: "In 2 days",
		timeDisplay: "10:00 am · 2h",
		createdDate: "2 May 2026",
		createdTime: "9:14 am",
		service: "Studio A",
		addons: ["complete_edit", "handcrafted_clips"],
		completeEditQuantity: "1",
		handcraftedClipsQuantity: "3",
		packageLabel: null,
		clientNotes: "Two guests, bringing USB drive for logo.",
		editorNotes: "Mic 2 clipped briefly at 12:10, cleaned up.",
		adminNotes: "Upbeat intro music + brand yellow captions.",
		checkoutAmount: "$390.00",
		invoiceAmount: "$110.00",
		totalAmount: "$500.00",
		deliverableStatus: "editing",
		hasDriveAlert: true,
		archived: false
	},
	{
		id: "2",
		name: "Jordan Lee",
		account: "Northside Podcast",
		email: "jordan@northside.fm",
		phone: "0421 555 088",
		receipt: "VV-2026-0143",
		ig: "@northsidepod",
		editor: "Maya",
		abn: "98 765 432 109",
		date: "2026-05-14",
		dateDisplay: "14 May 2026",
		relativeDate: "In 4 days",
		timeDisplay: "1:00 pm · 2h",
		createdDate: "4 May 2026",
		createdTime: "2:40 pm",
		service: "Studio B",
		addons: ["complete_edit"],
		completeEditQuantity: "1",
		handcraftedClipsQuantity: "0",
		packageLabel: "2 of 4",
		clientNotes: "Regular monthly episode.",
		editorNotes: "",
		adminNotes: "Priority turnaround requested.",
		checkoutAmount: "$520.00",
		invoiceAmount: null,
		totalAmount: "$520.00",
		deliverableStatus: "to_edit",
		hasDriveAlert: false,
		archived: false
	},
	{
		id: "3",
		name: "Taylor Chen",
		account: "Studio Nine",
		email: "taylor@studionine.au",
		phone: "0433 555 092",
		receipt: "VV-2026-0144",
		ig: "@studionine",
		editor: "Sam",
		abn: "45 678 901 234",
		date: "2026-05-18",
		dateDisplay: "18 May 2026",
		relativeDate: "In 8 days",
		timeDisplay: "3:00 pm · 1h",
		createdDate: "6 May 2026",
		createdTime: "11:05 am",
		service: "Studio A",
		addons: ["complete_edit"],
		completeEditQuantity: "1",
		handcraftedClipsQuantity: "0",
		packageLabel: null,
		clientNotes: "Solo video podcast.",
		editorNotes: "Delivered final cut.",
		adminNotes: "",
		checkoutAmount: "$260.00",
		invoiceAmount: null,
		totalAmount: "$260.00",
		deliverableStatus: "completed",
		hasDriveAlert: false,
		archived: true
	}
];

export function MockPrivacyField({
	isBlurred,
	onReveal,
	fieldLabel,
	searchPrefix,
	value,
	additionalFields,
	className,
	onSearch
}: {
	isBlurred: boolean;
	onReveal: () => void;
	fieldLabel: string;
	searchPrefix: string;
	value: string;
	additionalFields?: AdminSearchFieldPopoverExtraField[];
	className?: string;
	onSearch: (query: string) => void;
}) {
	if (isBlurred) {
		return (
			<button
				type="button"
				className={cn("cursor-pointer text-left font-normal", className)}
				onClick={onReveal}
				aria-label={`Reveal ${fieldLabel}`}>
				<span className="inline-block max-w-full blur-sm select-none">{value}</span>
			</button>
		);
	}

	return (
		<AdminSearchFieldPopover
			fieldLabel={fieldLabel}
			searchPrefix={searchPrefix}
			value={value}
			additionalFields={additionalFields}
			className={className}
			onSearch={onSearch}>
			{value}
		</AdminSearchFieldPopover>
	);
}

export function MockAmountPopover({
	session,
	isBlurred,
	onReveal
}: {
	session: MockAdminSession;
	isBlurred: boolean;
	onReveal: () => void;
}) {
	const [open, setOpen] = useState(false);

	return (
		<Popover
			open={open && !isBlurred}
			onOpenChange={(nextOpen) => {
				if (!isBlurred) setOpen(nextOpen);
			}}>
			<PopoverTrigger asChild>
				<button
					type="button"
					aria-label={isBlurred ? "Reveal session amounts" : "View session amount breakdown"}
					className="ml-auto flex cursor-pointer flex-col items-end gap-1 rounded-sm text-right underline-offset-4 select-text hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
					onClick={() => {
						if (isBlurred) onReveal();
					}}>
					{isBlurred ? (
						<span className="text-muted-foreground blur-sm select-none">$•••</span>
					) : (
						<>
							<span className="text-green">{session.checkoutAmount}</span>
							{session.invoiceAmount ? (
								<span className="text-foreground">{session.invoiceAmount}</span>
							) : null}
						</>
					)}
				</button>
			</PopoverTrigger>
			{!isBlurred ? (
				<PopoverContent
					align="end"
					className="max-h-96 w-80 overflow-y-auto">
					<PopoverHeader className="mb-3">
						<PopoverTitle>Price breakdown</PopoverTitle>
					</PopoverHeader>
					<div className="flex flex-col gap-3 text-sm">
						<dl className="grid grid-cols-2 gap-x-4 gap-y-2">
							<dt>
								<button
									type="button"
									className="cursor-pointer rounded-sm underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
									onClick={() =>
										void copyText(
											"pi_3Qx8kL2eZvKYlo2C",
											"Stripe payment ID",
											"Stripe payment ID copied"
										)
									}>
									Checkout total
								</button>
							</dt>
							<dd className="text-right text-green tabular-nums">
								<button
									type="button"
									className="cursor-pointer rounded-sm underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
									onClick={() =>
										void copyText(
											"pi_3Qx8kL2eZvKYlo2C",
											"Stripe payment ID",
											"Stripe payment ID copied"
										)
									}>
									{session.checkoutAmount}
								</button>
							</dd>
						</dl>
						{session.invoiceAmount ? (
							<ul className="flex flex-col gap-3">
								<li className="flex justify-between gap-3">
									<p>
										<button
											type="button"
											className="cursor-pointer rounded-sm underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
											onClick={() =>
												void copyText(
													"in_1Qx9mR2eZvKYlo2C",
													"Stripe invoice ID",
													"Stripe invoice ID copied"
												)
											}>
											Edit invoice
										</button>
									</p>
									<p className="text-right text-foreground tabular-nums">
										<button
											type="button"
											className="cursor-pointer rounded-sm underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
											onClick={() =>
												void copyText(
													"in_1Qx9mR2eZvKYlo2C",
													"Stripe invoice ID",
													"Stripe invoice ID copied"
												)
											}>
											{session.invoiceAmount}
										</button>
									</p>
								</li>
							</ul>
						) : (
							<p className="text-xs text-muted-foreground">No invoices.</p>
						)}
						<Separator />
						<dl className="grid grid-cols-2 gap-x-4 gap-y-2">
							<dt>Invoices total</dt>
							<dd className="text-right tabular-nums">{session.invoiceAmount ?? "$0.00"}</dd>
							<dt className="font-medium">Total</dt>
							<dd className="text-right font-medium tabular-nums">{session.totalAmount}</dd>
						</dl>
					</div>
				</PopoverContent>
			) : null}
		</Popover>
	);
}
