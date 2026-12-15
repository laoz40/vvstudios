import {
	messagesGuide,
	SessionMessagesMock
} from "#studio/features/handbook/components/SessionMessagesMock";
import type { HandbookSection } from "#studio/features/handbook/lib/handbook-search";
import { ShieldCheckIcon } from "lucide-react";
import { Badge } from "#/components/ui/badge";
import {
	editorWorkStatusBadgeClassNames,
	editorWorkStatusLabels
} from "#studio/features/admin/lib/editor-management";
import {
	AdminInboxArchiveMock,
	AdminOtherMenuMock,
	AdminPrivacyModeMock
} from "#studio/features/handbook/components/AdminActionsHandbookMocks";
import {
	AdminClickableCellsMock,
	AdminSearchPrefixesMock
} from "#studio/features/handbook/components/AdminHandbookMocks";
import { AdminContractorsMock } from "#studio/features/handbook/components/AdminContractorsHandbookMock";
import { AdminPackagesMock } from "#studio/features/handbook/components/AdminPackagesHandbookMock";
import { HandbookReferenceTable } from "#studio/features/handbook/components/HandbookSections";

function PrefixChip({ children }: { children: string }) {
	return (
		<code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground">
			{children}
		</code>
	);
}

function PrefixChipList({ items }: { items: string[] }) {
	return (
		<div className="flex flex-wrap gap-1.5">
			{items.map((item) => (
				<PrefixChip key={item}>{item}</PrefixChip>
			))}
		</div>
	);
}

export const ADMIN_HANDBOOK_SECTIONS: [HandbookSection, ...HandbookSection[]] = [
	{
		id: "inbox-archive",
		label: "Inbox & archive",
		title: "Inbox & archiving",
		tryIt: "Open a row's ... menu to archive it, then switch to All sessions to unarchive it.",
		renderGuide: () => (
			<div className="flex flex-col gap-3">
				<HandbookReferenceTable
					headers={["View", "What it shows"]}
					rows={[
						["inbox", "Inbox", "Active sessions and packages that still need attention."],
						[
							"all",
							"All sessions / All packages",
							"Every record, including archived items. Unarchive anything here anytime."
						]
					]}
				/>

				<div className="flex flex-col gap-2 rounded-md border border-border bg-background px-3.5 py-3 text-sm">
					<p className="font-medium text-foreground">When sessions archive automatically</p>
					<ul className="list-disc space-y-1 pl-5 text-muted-foreground">
						<li>
							Confirmed sessions archive once the{" "}
							<strong className="text-foreground">date has passed</strong>,{" "}
							<strong className="text-foreground">deliverables are sent</strong>, and{" "}
							<strong className="text-foreground">no Stripe invoices are unpaid</strong>.
						</li>
						<li>Past cancelled, expired, or abandoned sessions also archive automatically.</li>
						<li>
							If a new unpaid Stripe invoice is added later, the session automatically returns to{" "}
							<strong className="text-foreground">Inbox</strong>.
						</li>
					</ul>
					<p className="pt-1 text-xs text-muted-foreground">
						You can also archive or unarchive manually via the row&apos;s <strong>...</strong> menu
						(a confirmation appears if an editor still has unsent deliverables).
					</p>
				</div>
			</div>
		),
		renderMock: () => <AdminInboxArchiveMock />
	},
	{
		id: "search-prefixes",
		label: "Search prefixes",
		title: "Search prefixes",
		tryIt:
			"Type in Search sessions and click a chip in the Filter by: bar below, or try date:12/05/2026, date:may, or editor:Sam.",
		renderGuide: () => (
			<div className="flex flex-col gap-4">
				<p className="text-sm text-muted-foreground">
					Typing in the search box opens the <strong className="text-foreground">Filter by:</strong>{" "}
					bar at the bottom. Click a field to narrow your search, click{" "}
					<strong className="text-foreground">All</strong> (or the active chip again) to search all
					fields, and use <strong className="text-foreground">Load all</strong> when more than 20
					matches are available. Fields marked with <strong className="text-foreground">*</strong>{" "}
					require an exact match (or a supported date format for <PrefixChip>date:</PrefixChip>).
				</p>
				<HandbookReferenceTable
					headers={["Prefix", "Matches", "Available in"]}
					rows={[
						[
							"customer",
							<PrefixChipList
								key="customer"
								items={["name:", "account:", "abn:"]}
							/>,
							"Customer name, business account, or ABN",
							"Sessions & Packages"
						],
						[
							"contact",
							<PrefixChipList
								key="contact"
								items={["email:", "phone:", "ig:"]}
							/>,
							"Email address, phone number, or Instagram handle",
							"Sessions & Packages"
						],
						[
							"receipt",
							<PrefixChipList
								key="receipt"
								items={["receipt:"]}
							/>,
							"Receipt number (e.g. receipt:VV-2026-0142)",
							"Sessions & Packages"
						],
						[
							"editor",
							<PrefixChipList
								key="editor"
								items={["editor:"]}
							/>,
							"Assigned editor name (e.g. editor:Sam)",
							"Sessions only"
						],
						[
							"date",
							<PrefixChipList
								key="date"
								items={["date:"]}
							/>,
							"Session date by day, month, or relative keyword (see formats below)",
							"Sessions only"
						]
					]}
				/>

				<div className="flex flex-col gap-2">
					<h4 className="text-sm font-semibold text-foreground">Date search formats</h4>
					<HandbookReferenceTable
						headers={["Search by", "Examples"]}
						rows={[
							[
								"quick-days",
								"Quick days",
								<PrefixChipList
									key="quick-days"
									items={["date:today", "date:tomorrow", "date:yesterday"]}
								/>
							],
							[
								"specific-date",
								"Specific date",
								<PrefixChipList
									key="specific-date"
									items={["date:12/05/2026", "date:12/5/26", "date:2026-05-12"]}
								/>
							],
							[
								"whole-month",
								"Whole month",
								<PrefixChipList
									key="whole-month"
									items={["date:may", "date:may 2026", "date:05/2026", "date:2026-05"]}
								/>
							]
						]}
					/>
				</div>
			</div>
		),
		renderMock: () => <AdminSearchPrefixesMock />
	},
	{
		id: "clickable-cells",
		label: "Clickable cells",
		title: "Clickable & hoverable cells",
		tryIt:
			"Click the status icon, customer name, date, or amount. Hover over the setup or add-on badges.",
		renderGuide: () => (
			<HandbookReferenceTable
				headers={["Cell", "Interaction"]}
				rows={[
					[
						"status",
						"Status icon",
						"Click to see the booking status label (e.g. Confirmed, Pending payment, Cancelled)."
					],
					[
						"identity",
						"Customer, Contact, Editor",
						"Click to copy the value or filter the table by that exact field."
					],
					["service", "Services", "Hover a setup or add-on badge to see its full name."],
					[
						"amount",
						"Amount",
						"Click to open Price breakdown. Click any line item inside to copy its Stripe ID."
					],
					[
						"alert",
						"Red alert icon",
						"Appears next to the editor name if Google Drive setup failed or is incomplete. Click for details."
					],
					["date", "Session date", "Click to see relative timing (e.g. In 2 days)."]
				]}
			/>
		),
		renderMock: () => <AdminClickableCellsMock />
	},
	{ ...messagesGuide, renderMock: () => <SessionMessagesMock viewer="admin" /> },
	{
		id: "dropdown-menu",
		label: "Dropdown menu",
		title: "Session dropdown menu",
		tryIt:
			"Open the session actions menu, choose an editor, and confirm with a practice brief. Open Messages on that row to read it.",
		renderGuide: () => (
			<div className="flex flex-col gap-4">
				<HandbookReferenceTable
					headers={["Action", "What it does"]}
					rows={[
						["contact", "Email / Call icons", "Email or call the customer directly."],
						[
							"deliverables",
							"Deliverables tabs",
							"Switch between Not Started and Editing (or Uploading for sessions without editing add-ons). Choose Deliver to email the client their Deliverables folder. Delivered edits show Sent."
						],
						[
							"editor",
							"Editor selector",
							"Assign or change the editor for the session. Add an optional assignment brief to post it in Messages when you confirm."
						],
						[
							"drive",
							"Google Drive folders",
							"Open the session's Raw Media, _Assets, and Deliverables folders."
						],
						[
							"edit-session",
							"Edit session",
							"Change session details, date, time, or add-ons. If the old Calendar event is missing, the dialog confirms that the replacement is linked to the session."
						],
						[
							"cancel",
							"Cancel booking",
							"Cancel the session (and free the slot if it is part of a package)."
						],
						[
							"archive",
							"Archive / Unarchive",
							"Move the session out of Inbox or bring it back anytime."
						]
					]}
				/>

				<div className="flex flex-col gap-2">
					<h4 className="text-sm font-semibold text-foreground">Inside the Other submenu</h4>
					<HandbookReferenceTable
						headers={["Action", "What it does"]}
						rows={[
							[
								"receipt",
								"Receipt number",
								"Copy the receipt number or click Search to filter by it."
							],
							[
								"db-id",
								"Copy database ID",
								"Copy the internal booking ID for support or troubleshooting."
							],
							[
								"stripe-id",
								"Copy Stripe payment ID",
								"Copy the Stripe payment ID to look up the charge in Stripe."
							],
							[
								"receipt-actions",
								"Resend / Download receipt",
								"Email the receipt to the customer again or download the PDF."
							],
							[
								"stripe-billing",
								"Stripe billing",
								"Open Stripe invoices for the session or package, or copy an invoice ID."
							],
							[
								"mark-sent",
								"Set deliverables status to sent",
								"Mark deliverables as sent without sending an email to the client."
							],
							[
								"reschedule",
								"Generate reschedule link",
								"Create a private link the customer can use to pick a new session time."
							]
						]}
					/>
				</div>
			</div>
		),
		renderMock: () => <AdminOtherMenuMock />
	},
	{
		id: "privacy-mode",
		label: "Privacy mode",
		title: "Privacy mode",
		tryIt:
			"Toggle Privacy on/off in the top bar, or click any blurred cell to reveal just that row.",
		renderGuide: () => (
			<HandbookReferenceTable
				headers={["Control", "Behavior"]}
				rows={[
					[
						"toggle",
						"Privacy on / off",
						"Blurs client names, contacts, and dollar amounts ($•••) for screen-sharing."
					],
					[
						"row-click",
						"Click a blurred cell",
						"Reveals only that row while keeping every other row hidden."
					]
				]}
			/>
		),
		renderMock: () => <AdminPrivacyModeMock />
	},
	{
		id: "packages",
		label: "Packages tab",
		title: "Packages tab differences",
		tryIt: "Click a package's booked count, click its expiry/due date, or open the ... menu.",
		renderGuide: () => (
			<div className="flex flex-col gap-3">
				<p className="text-sm text-muted-foreground">
					The <strong className="text-foreground">Packages</strong> tab shares Inbox/All views,
					Privacy mode, and customer search with Sessions, with a few package-specific features:
				</p>
				<HandbookReferenceTable
					headers={["Difference", "How it works in Packages"]}
					rows={[
						[
							"slots",
							"Package slots link",
							"Shows total slots and how many are booked (e.g. 2 / 4 booked). Click it to jump straight to the Sessions tab filtered to that package's sessions."
						],
						[
							"date",
							"Package expiry / Adjustment due",
							"Instead of a session date, shows when the package expires or when a Remote Podcast adjustment invoice is due (highlighted when close or past due)."
						],
						[
							"amounts",
							"Stacked amounts",
							"Shows the original package payment plus any Remote Podcast adjustment invoice and custom Stripe invoices (green = paid, red = unpaid)."
						],
						[
							"menu",
							"Package menu actions",
							"Includes Resend package email (re-sends the customer's private scheduling link), Retry adjustment invoice (if an adjustment email failed), Stripe billing, Edit package, and Archive/Unarchive. Editing, deliverables, and Drive folders live on each individual session instead."
						],
						[
							"auto-archive",
							"Auto-archive & search",
							"Packages auto-archive once all sessions finish (or the package expires), any adjustment is settled, and no custom invoices remain unpaid. Note: editor: and date: search prefixes are Sessions-only."
						]
					]}
				/>
			</div>
		),
		renderMock: () => <AdminPackagesMock />
	},
	{
		id: "contractors",
		label: "Contractors tab",
		title: "Contractors tab",
		tryIt:
			"Click Invite editor, toggle Show retired, click an Active jobs count, or open a row's ... menu.",
		renderGuide: () => (
			<div className="flex flex-col gap-4">
				<div className="flex flex-col gap-2">
					<h4 className="text-sm font-semibold text-foreground">Work statuses</h4>
					<HandbookReferenceTable
						headers={["Status", "Meaning"]}
						rows={[
							[
								"unassigned",
								<Badge
									key="unassigned"
									className={editorWorkStatusBadgeClassNames.unassigned}>
									{editorWorkStatusLabels.unassigned}
								</Badge>,
								"No active editing jobs currently assigned."
							],
							[
								"assigned",
								<Badge
									key="assigned"
									className={editorWorkStatusBadgeClassNames.assigned}>
									{editorWorkStatusLabels.assigned}
								</Badge>,
								"Has assigned jobs, none actively being edited yet."
							],
							[
								"editing",
								<Badge
									key="editing"
									className={editorWorkStatusBadgeClassNames.editing}>
									{editorWorkStatusLabels.editing}
								</Badge>,
								"Actively working on at least one edit."
							]
						]}
					/>
				</div>

				<div className="flex flex-col gap-2">
					<h4 className="text-sm font-semibold text-foreground">
						Contractor actions & permissions
					</h4>
					<HandbookReferenceTable
						headers={["Feature", "What it does"]}
						rows={[
							[
								"client-sending",
								<span
									key="client-sending"
									className="inline-flex items-center gap-1.5">
									<ShieldCheckIcon
										className="size-4 text-primary"
										aria-hidden
									/>
									Client sending permission
								</span>,
								"Toggle via ... -> Enable/Disable client sending. When enabled (shield icon shown next to their name), deliveries go straight to the client. When disabled (e.g. probation), deliveries go to Admin review first."
							],
							[
								"active-jobs",
								"Active jobs popup",
								"Click the Active jobs count to see assigned sessions. Open Messages there to read or reply to the same conversation as in Sessions."
							],
							[
								"invite",
								"Invite editor / Add yourself",
								"Click Invite editor to email a new contractor an account invite. Admins can also click Add yourself as editor to assign sessions to themselves."
							],
							[
								"retire",
								"Retiring & Show retired",
								"Use ... -> Retire contractor to remove them from active assignment lists without deleting history. Toggle Show retired to view and Reactivate retired contractors anytime."
							],
							[
								"notes",
								"Contractor notes",
								"Use ... -> Edit notes to keep internal notes about a contractor."
							]
						]}
					/>
				</div>
			</div>
		),
		renderMock: () => <AdminContractorsMock />
	}
];
