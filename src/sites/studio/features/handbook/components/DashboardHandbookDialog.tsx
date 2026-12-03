import { useState, type ReactNode } from "react";
import { MousePointerClick, X } from "lucide-react";
import { Button } from "#/components/ui/button";
import {
	Dialog,
	DialogClose,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle
} from "#/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger } from "#/components/ui/tabs";
import { cn } from "#/lib/utils";
import { editStatuses } from "#studio/features/sessions/lib/edit-status-display";
import {
	AdminInboxArchiveMock,
	AdminOtherMenuMock,
	AdminPrivacyModeMock
} from "#studio/features/handbook/components/AdminActionsHandbookMocks";
import {
	AdminClickableCellsMock,
	AdminSearchPrefixesMock
} from "#studio/features/handbook/components/AdminHandbookMocks";
import {
	EditorDeliveringMock,
	EditorNotesMock,
	EditorRevisionsMock
} from "#studio/features/handbook/components/EditorDeliveryHandbookMocks";
import {
	EditorDriveMock,
	EditorWorkflowMock
} from "#studio/features/handbook/components/EditorHandbookDialogs";
import { EditorOverviewMock } from "#studio/features/handbook/components/EditorHandbookMocks";

export type HandbookRole = "admin" | "editor";

type HandbookSection = {
	id: string;
	label: string;
	title: string;
	tryIt: string;
	renderGuide: () => ReactNode;
	renderMock: () => ReactNode;
};

function ReferenceTable({
	headers,
	rows
}: {
	headers: string[];
	rows: Array<[string, ...ReactNode[]]>;
}) {
	return (
		<div className="overflow-x-auto rounded-md border border-border bg-background">
			<table className="w-full text-left text-sm">
				<thead>
					<tr className="border-b border-border bg-muted/40 text-xs font-medium text-muted-foreground">
						{headers.map((header) => (
							<th
								key={header}
								className="px-3 py-2 font-medium">
								{header}
							</th>
						))}
					</tr>
				</thead>
				<tbody className="divide-y divide-border">
					{rows.map(([rowKey, ...cells]) => (
						<tr key={rowKey}>
							{cells.map((cell, index) => (
								<td
									key={headers[index]}
									className={cn(
										"px-3 py-2 align-top",
										index === 0 ? "font-medium text-foreground" : "text-muted-foreground"
									)}>
									{cell}
								</td>
							))}
						</tr>
					))}
				</tbody>
			</table>
		</div>
	);
}

function StepStrip({ steps }: { steps: string[] }) {
	return (
		<ol className="grid grid-cols-1 gap-2 sm:grid-cols-3">
			{steps.map((step, index) => (
				<li
					key={step}
					className="flex items-start gap-2.5 rounded-md border border-border bg-background px-3 py-2 text-sm">
					<span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-primary/15 text-xs font-semibold text-primary">
						{index + 1}
					</span>
					<span className="text-foreground">{step}</span>
				</li>
			))}
		</ol>
	);
}

const EDITOR_SECTIONS: [HandbookSection, ...HandbookSection[]] = [
	{
		id: "overview",
		label: "Overview & tabs",
		title: "Overview & tabs",
		tryIt: "Switch tabs, sort Next Edit Due, click a row to expand edits, or hover the due date.",
		renderGuide: () => (
			<ReferenceTable
				headers={["Area", "What it does"]}
				rows={[
					["edits", "Edits tab", "Active sessions assigned to you, including open revision rounds."],
					["history", "History tab", "Completed sessions once all deliverables are sent."],
					["expand", "Click any session row", "Expands the inset table of individual edits."],
					[
						"due",
						"Next Edit Due",
						"Click the header to sort; hover any date to see Sydney studio time."
					]
				]}
			/>
		),
		renderMock: () => <EditorOverviewMock />
	},
	{
		id: "workflow",
		label: "Edit workflow",
		title: "Edit workflow",
		tryIt: "Click Next to advance stages (watch Downloading open Drive) or Undo to step back.",
		renderGuide: () => (
			<div className="flex flex-col gap-3">
				<div className="flex flex-wrap items-center gap-1.5 rounded-md border border-border bg-background px-3 py-2 text-xs font-medium text-foreground">
					<span>Not started</span>
					<span className="text-muted-foreground">-&gt;</span>
					<span>Downloading</span>
					<span className="text-muted-foreground">-&gt;</span>
					<span>Editing</span>
					<span className="text-muted-foreground">-&gt;</span>
					<span>Uploading</span>
					<span className="text-muted-foreground">-&gt;</span>
					<span className="text-green">Deliver</span>
				</div>
				<ReferenceTable
					headers={["Button", "Behavior"]}
					rows={[
						[
							"next",
							"Next",
							"Moves to the next stage. Starting Downloading auto-opens Google Drive folders."
						],
						["undo", "Undo icon", "Steps back one stage if you clicked too early."],
						["deliver", "Deliver", "Appears at Uploading and opens the delivery confirmation dialog."]
					]}
				/>
			</div>
		),
		renderMock: () => <EditorWorkflowMock />
	},
	{
		id: "drive",
		label: "Google Drive",
		title: "Google Drive folders",
		tryIt: "Click each folder inside the dialog to preview what belongs there.",
		renderGuide: () => (
			<ReferenceTable
				headers={["Folder", "What belongs there"]}
				rows={[
					["assets", "_Assets", "Client logos, brand guidelines, and reusable files."],
					["raw", "Raw Media", "Download original camera and audio recordings here."],
					[
						"deliverables",
						"Deliverables",
						"Upload finished exports and revisions here before delivering."
					]
				]}
			/>
		),
		renderMock: () => <EditorDriveMock />
	},
	{
		id: "delivering",
		label: "Delivering edits",
		title: "Delivering edits",
		tryIt: "Add an optional client note and click Send deliverables to see the sent state.",
		renderGuide: () => (
			<div className="flex flex-col gap-3">
				<StepStrip
					steps={[
						"Upload finished files to Deliverables",
						"Click Deliver on the edit row",
						"Add an optional note & send"
					]}
				/>
				<p className="text-xs text-muted-foreground">
					Once sent, a clock icon appears next to the Sent badge while the client&apos;s revision
					window is open.
				</p>
			</div>
		),
		renderMock: () => <EditorDeliveringMock />
	},
	{
		id: "revisions",
		label: "Revisions",
		title: "Client revisions",
		tryIt: "Hover the revision dots, open View revision requests, or click Deliver to send Round 2.",
		renderGuide: () => (
			<ReferenceTable
				headers={["Indicator", "Meaning"]}
				rows={[
					[
						"delivered",
						<span
							key="delivered"
							className="inline-flex items-center gap-2">
							<span className={cn("size-2.5 rounded-full", editStatuses.sent.segmentClassName)} />
							Green dot
						</span>,
						"Revision round delivered."
					],
					[
						"requested",
						<span
							key="requested"
							className="inline-flex items-center gap-2">
							<span
								className={cn(
									"size-2.5 rounded-full",
									editStatuses.revision_requested.segmentClassName
								)}
							/>
							Amber dot
						</span>,
						"Client requested changes; open View revision requests for timestamped notes."
					],
					[
						"unused",
						<span
							key="unused"
							className="inline-flex items-center gap-2">
							<span className="size-2.5 rounded-full border border-muted-foreground/60" />
							Outline dot
						</span>,
						"Revision round not requested yet."
					]
				]}
			/>
		),
		renderMock: () => <EditorRevisionsMock />
	},
	{
		id: "notes",
		label: "Session notes",
		title: "Session notes",
		tryIt: "Click View more in Admin notes, or click the pencil icon in Editor notes.",
		renderGuide: () => (
			<ReferenceTable
				headers={["Column", "How to use"]}
				rows={[
					["admin", "Admin notes", "Click View more on truncated briefs to read the full dialog."],
					[
						"editor",
						"Editor notes",
						"Click the pencil icon to add or update notes. Saving emails the admin."
					]
				]}
			/>
		),
		renderMock: () => <EditorNotesMock />
	}
];

const ADMIN_SECTIONS: [HandbookSection, ...HandbookSection[]] = [
	{
		id: "search-prefixes",
		label: "Search prefixes",
		title: "Search prefixes",
		tryIt: "Type prefix:value in Search sessions or click any field in the refine banner.",
		renderGuide: () => (
			<ReferenceTable
				headers={["Prefix", "Matches", "Available in"]}
				rows={[
					[
						"customer",
						<span
							key="customer"
							className="font-mono text-xs">
							name: account: abn:
						</span>,
						"Customer name, business account, or ABN",
						"Sessions & Packages"
					],
					[
						"contact",
						<span
							key="contact"
							className="font-mono text-xs">
							email: phone: ig:
						</span>,
						"Email address, phone number, or Instagram handle",
						"Sessions & Packages"
					],
					[
						"receipt",
						<span
							key="receipt"
							className="font-mono text-xs">
							receipt:
						</span>,
						"Receipt number (e.g. receipt:VV-2026-0142)",
						"Sessions & Packages"
					],
					[
						"session-only",
						<span
							key="session-only"
							className="font-mono text-xs">
							editor: date:
						</span>,
						"Assigned editor name or booking date (YYYY-MM-DD)",
						"Sessions only"
					]
				]}
			/>
		),
		renderMock: () => <AdminSearchPrefixesMock />
	},
	{
		id: "clickable-cells",
		label: "Clickable cells",
		title: "Clickable table cells",
		tryIt: "Click the customer name, session date, amount (and line items), or red Drive alert.",
		renderGuide: () => (
			<ReferenceTable
				headers={["Cell", "Click action"]}
				rows={[
					[
						"identity",
						"Customer, Contact, Editor",
						"Opens Copy + Search popover to filter by that exact field."
					],
					[
						"amount",
						"Amount",
						"Opens Price breakdown. Click any line item inside to copy its Stripe ID."
					],
					["alert", "Red alert icon", "Shows incomplete or failed Google Drive setup details."],
					["date", "Session date", "Shows relative timing (e.g. In 2 days)."]
				]}
			/>
		),
		renderMock: () => <AdminClickableCellsMock />
	},
	{
		id: "other-menu",
		label: "Other submenu",
		title: "The Other submenu",
		tryIt: "Open the ... row menu, hover or click Other, and test any action.",
		renderGuide: () => (
			<ReferenceTable
				headers={["Group", "Included actions"]}
				rows={[
					[
						"ids",
						"IDs & receipt",
						"Copy or search the receipt number, copy database ID, or copy Stripe payment ID."
					],
					[
						"billing",
						"Receipts & Stripe",
						"Resend receipt, download PDF receipt, or open Stripe billing."
					],
					[
						"status",
						"Status & rescheduling",
						"Generate reschedule link, or set deliverables to sent without emailing the client."
					]
				]}
			/>
		),
		renderMock: () => <AdminOtherMenuMock />
	},
	{
		id: "privacy-mode",
		label: "Privacy mode",
		title: "Privacy mode",
		tryIt: "Toggle Privacy on/off in the top bar, or click any blurred cell to reveal just that row.",
		renderGuide: () => (
			<ReferenceTable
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
		id: "inbox-archive",
		label: "Inbox & archive",
		title: "Inbox vs. All sessions",
		tryIt: "Open a row's ... menu to Archive session, then switch to All sessions to unarchive it.",
		renderGuide: () => (
			<ReferenceTable
				headers={["View", "What it shows"]}
				rows={[
					["inbox", "Inbox", "Active unarchived sessions or packages that still need attention."],
					[
						"all",
						"All sessions / All packages",
						"Every record including archived items; open ... to unarchive anytime."
					]
				]}
			/>
		),
		renderMock: () => <AdminInboxArchiveMock />
	}
];

function getSectionsForRole(role: HandbookRole): [HandbookSection, ...HandbookSection[]] {
	return role === "admin" ? ADMIN_SECTIONS : EDITOR_SECTIONS;
}

type DashboardHandbookDialogProps = {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	initialRole: HandbookRole;
	allowRoleSwitch?: boolean;
};

export function DashboardHandbookDialog({
	open,
	onOpenChange,
	initialRole,
	allowRoleSwitch = false
}: DashboardHandbookDialogProps) {
	const [activeRole, setActiveRole] = useState<HandbookRole>(initialRole);
	const sections = getSectionsForRole(activeRole);
	const [activeSectionId, setActiveSectionId] = useState<string>(sections[0].id);

	const activeSection = sections.find((section) => section.id === activeSectionId) ?? sections[0];

	function handleRoleChange(nextValue: string) {
		if (nextValue !== "admin" && nextValue !== "editor") return;

		setActiveRole(nextValue);
		setActiveSectionId(getSectionsForRole(nextValue)[0].id);
	}

	return (
		<Dialog
			open={open}
			onOpenChange={onOpenChange}>
			<DialogContent className="flex h-5/6 w-11/12 max-w-none flex-col gap-0 p-0 sm:max-w-none sm:p-0">
				<div className="flex shrink-0 items-center justify-between gap-4 border-b border-border px-6 py-3.5">
					<DialogHeader className="gap-0 text-left">
						<DialogTitle className="text-lg">
							{activeRole === "admin" ? "Admin handbook" : "Editor handbook"}
						</DialogTitle>
						<DialogDescription className="sr-only">
							Interactive guide for dashboard features.
						</DialogDescription>
					</DialogHeader>
					<DialogClose asChild>
						<Button
							type="button"
							variant="ghost"
							size="icon-sm"
							aria-label="Close handbook">
							<X aria-hidden />
						</Button>
					</DialogClose>
				</div>

				<div className="flex min-h-0 flex-1 flex-col overflow-hidden md:flex-row">
					<aside
						aria-label="Handbook contents"
						className="flex shrink-0 flex-col gap-3 border-b border-border bg-muted/20 p-3 md:w-60 md:border-r md:border-b-0 md:p-4">
						{allowRoleSwitch ? (
							<Tabs
								value={activeRole}
								onValueChange={handleRoleChange}>
								<TabsList className="w-full">
									<TabsTrigger
										value="admin"
										className="flex-1">
										Admin
									</TabsTrigger>
									<TabsTrigger
										value="editor"
										className="flex-1">
										Editor
									</TabsTrigger>
								</TabsList>
							</Tabs>
						) : null}

						<nav className="flex gap-1 overflow-x-auto pb-1 md:flex-col md:overflow-x-visible md:overflow-y-auto md:pb-0">
							{sections.map((section) => {
								const isActive = section.id === activeSection.id;

								return (
									<button
										key={section.id}
										type="button"
										aria-current={isActive ? "page" : undefined}
										onClick={() => setActiveSectionId(section.id)}
										className={cn(
											"shrink-0 cursor-pointer rounded-md px-3 py-2 text-left text-sm whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none md:whitespace-normal",
											isActive
												? "bg-accent font-medium text-accent-foreground"
												: "text-muted-foreground hover:bg-accent/50 hover:text-foreground"
										)}>
										{section.label}
									</button>
								);
							})}
						</nav>
					</aside>

					<section
						aria-live="polite"
						className="min-w-0 flex-1 overflow-y-auto p-6">
						<div className="mx-auto flex max-w-6xl flex-col gap-6">
							<div className="flex flex-col gap-3">
								<h3 className="text-xl font-semibold text-foreground">{activeSection.title}</h3>
								{activeSection.renderGuide()}
							</div>

							<div className="flex flex-col gap-2.5">
								<div className="flex items-center gap-2 rounded-md border border-dashed border-primary/40 bg-primary/5 px-3 py-2 text-xs text-muted-foreground">
									<MousePointerClick
										className="size-3.5 shrink-0 text-primary"
										aria-hidden
									/>
									<p>
										<span className="font-medium text-foreground">Interactive preview:</span>{" "}
										{activeSection.tryIt}
									</p>
								</div>

								<div className="rounded-lg border border-border bg-background p-4">
									{activeSection.renderMock()}
								</div>
							</div>
						</div>
					</section>
				</div>
			</DialogContent>
		</Dialog>
	);
}
