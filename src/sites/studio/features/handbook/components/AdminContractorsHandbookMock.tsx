import { MockConversation } from "#studio/features/handbook/components/SessionMessagesMock";
import { EditDueCell } from "#studio/features/sessions/components/SessionEditCells";
import type { SessionMessage } from "#studio/features/sessions/lib/session-messages";
import { getBookingStartTimestamp, getEditorEditDueAt } from "#/domain/booking/editor-due";
import { formatBookingDateMedium, formatBookingTimeLabel } from "#studio/lib/bookingdatetime";
import {
	adminTableActionsCellClassName,
	adminTableActionsColumnClassName,
	adminTableRowClassName
} from "#studio/features/admin/lib/admin-table-styles";
import { useState } from "react";
import {
	CheckIcon,
	MoreHorizontalIcon,
	NotebookPenIcon,
	ShieldCheckIcon,
	UserRoundPlusIcon,
	UserRoundXIcon,
	XIcon
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { toast } from "sonner";
import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import {
	Dialog,
	DialogClose,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle
} from "#/components/ui/dialog";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuGroup,
	DropdownMenuItem,
	DropdownMenuTrigger
} from "#/components/ui/dropdown-menu";
import { Input } from "#/components/ui/input";
import { Switch } from "#/components/ui/switch";
import { TableCell, TableRow } from "#/components/ui/table";
import UserPlusIcon from "#/components/ui/user-plus-icon";
import { cn } from "#/lib/utils";
import { FixedDataTable } from "#studio/components/FixedDataTable";
import {
	editorWorkStatusBadgeClassNames,
	editorWorkStatusLabels,
	type EditorWorkStatus
} from "#studio/features/admin/lib/editor-management";
import {
	deliverableStatusBadgeClassNameMap,
	deliverableStatusLabelMap
} from "#studio/features/sessions/lib/edit-status-display";

interface MockContractor {
	id: string;
	name: string;
	email: string;
	workStatus: EditorWorkStatus;
	canSendDeliverables: boolean;
	activeJobs: number;
	totalJobs: number;
	lastAssigned: string;
	notes: string;
	isActive: boolean;
}

const INITIAL_MOCK_CONTRACTORS: MockContractor[] = [
	{
		id: "c1",
		name: "Sam Taylor",
		email: "sam@example.com",
		workStatus: "editing",
		canSendDeliverables: true,
		activeJobs: 2,
		totalJobs: 38,
		lastAssigned: "12 May, 10:15 am",
		notes: "Fast turnaround on Handcrafted Clips.",
		isActive: true
	},
	{
		id: "c2",
		name: "Maya Lin",
		email: "maya@example.com",
		workStatus: "assigned",
		canSendDeliverables: false,
		activeJobs: 1,
		totalJobs: 4,
		lastAssigned: "13 May, 2:00 pm",
		notes: "New contractor (probation review).",
		isActive: true
	},
	{
		id: "c3",
		name: "Chris Park",
		email: "chris@example.com",
		workStatus: "unassigned",
		canSendDeliverables: true,
		activeJobs: 0,
		totalJobs: 19,
		lastAssigned: "28 Apr, 9:30 am",
		notes: "On break until next month.",
		isActive: false
	}
];

const mockActiveJobs = [
	{
		contractorId: "c1",
		name: "Alex Rivera",
		account: "Rivera Media",
		date: "2026-05-12",
		time: "10:00",
		service: "Complete Edit",
		status: "editing"
	},
	{
		contractorId: "c1",
		name: "Jordan Lee",
		account: "Jordan Lee",
		date: "2026-05-14",
		time: "11:00",
		service: "Handcrafted Clips",
		status: "to_edit"
	},
	{
		contractorId: "c2",
		name: "Cameron Wolfe",
		account: "Wolfe Media",
		date: "2026-05-13",
		time: "14:00",
		service: "Complete Edit",
		status: "to_edit"
	}
] as const;

export function AdminContractorsMock() {
	const [contractors, setContractors] = useState<MockContractor[]>(INITIAL_MOCK_CONTRACTORS);
	const [showRetired, setShowRetired] = useState(false);
	const [inviteOpen, setInviteOpen] = useState(false);
	const [inviteEmail, setInviteEmail] = useState("");
	const [jobsContractor, setJobsContractor] = useState<MockContractor | null>(null);
	const [jobMessages, setJobMessages] = useState<Record<string, SessionMessage[]>>({});
	const activeJobs = mockActiveJobs.filter((job) => job.contractorId === jobsContractor?.id);
	const reduceMotion = useReducedMotion();

	const visibleContractors = showRetired
		? contractors
		: contractors.filter((contractor) => contractor.isActive);

	return (
		<div className="flex flex-col gap-4">
			<div className="flex flex-wrap items-center justify-between gap-3">
				<div className="flex flex-wrap items-center gap-2">
					<Button
						type="button"
						variant="outline"
						size="sm"
						onClick={() => setInviteOpen(true)}>
						<UserPlusIcon
							size={16}
							aria-hidden
						/>
						Invite editor
					</Button>
					<Button
						type="button"
						variant="outline"
						size="sm"
						onClick={() => toast.success("Enrolled yourself as an editor.")}>
						<UserRoundPlusIcon aria-hidden />
						Add yourself as editor
					</Button>
				</div>
				<div className="flex items-center gap-2">
					<label
						htmlFor="handbook-show-retired"
						className="text-sm text-muted-foreground">
						Show retired
					</label>
					<Switch
						id="handbook-show-retired"
						checked={showRetired}
						onCheckedChange={setShowRetired}
					/>
				</div>
			</div>

			<div className="overflow-x-auto border-y">
				<FixedDataTable
					minWidthClassName="min-w-0"
					columns={[
						{ key: "status", colClassName: "w-7/51", header: "Work status" },
						{ key: "name", colClassName: "w-10/51", header: "Name" },
						{
							key: "active-jobs",
							colClassName: "w-2/17",
							header: "Active jobs",
							headerClassName: "font-bold"
						},
						{ key: "total-jobs", colClassName: "w-2/17", header: "Total jobs" },
						{ key: "last-assigned", colClassName: "w-3/17", header: "Last assigned" },
						{ key: "notes", colClassName: "w-13/51", header: "Notes" },
						{ key: "actions", colClassName: adminTableActionsColumnClassName, header: "" }
					]}>
					{visibleContractors.map((contractor) => (
						<TableRow
							key={contractor.id}
							className={cn(
								adminTableRowClassName,
								"bg-background hover:bg-background",
								!contractor.isActive && "opacity-65"
							)}>
							<TableCell>
								<Badge className={editorWorkStatusBadgeClassNames[contractor.workStatus]}>
									{editorWorkStatusLabels[contractor.workStatus]}
								</Badge>
							</TableCell>
							<TableCell className="font-medium">
								<div className="flex items-center gap-1.5">
									<span className="truncate">{contractor.name}</span>
									{contractor.canSendDeliverables ? (
										<ShieldCheckIcon
											className="size-4 shrink-0 text-primary"
											aria-label="Client sending enabled"
										/>
									) : null}
								</div>
							</TableCell>
							<TableCell>
								<Button
									type="button"
									variant="ghost"
									size="sm"
									className={cn(
										"font-bold",
										contractor.activeJobs > 0 ? "text-primary" : "text-foreground"
									)}
									onClick={() => setJobsContractor(contractor)}>
									{contractor.activeJobs}
								</Button>
							</TableCell>
							<TableCell>{contractor.totalJobs}</TableCell>
							<TableCell className="text-sm text-muted-foreground">
								{contractor.lastAssigned}
							</TableCell>
							<TableCell className="truncate text-sm text-muted-foreground">
								{contractor.notes}
							</TableCell>
							<TableCell className={adminTableActionsCellClassName}>
								<DropdownMenu modal={false}>
									<DropdownMenuTrigger asChild>
										<Button
											type="button"
											variant="ghost"
											size="icon-sm"
											aria-label={`Open contractor actions for ${contractor.name}`}>
											<MoreHorizontalIcon aria-hidden />
										</Button>
									</DropdownMenuTrigger>
									<DropdownMenuContent align="end">
										<DropdownMenuGroup>
											<DropdownMenuItem
												onSelect={() => {
													const next = !contractor.canSendDeliverables;

													setContractors((current) =>
														current.map((item) =>
															item.id === contractor.id
																? { ...item, canSendDeliverables: next }
																: item
														)
													);
													toast.success(
														next ? "Client delivery enabled" : "Client delivery disabled"
													);
												}}>
												<ShieldCheckIcon aria-hidden />
												{contractor.canSendDeliverables
													? "Disable client sending"
													: "Enable client sending"}
											</DropdownMenuItem>
											<DropdownMenuItem onSelect={() => toast.info("Opens contractor notes.")}>
												<NotebookPenIcon aria-hidden />
												Edit notes
											</DropdownMenuItem>
											<DropdownMenuItem
												variant={contractor.isActive ? "destructive" : "default"}
												onSelect={() => {
													const next = !contractor.isActive;

													setContractors((current) =>
														current.map((item) =>
															item.id === contractor.id ? { ...item, isActive: next } : item
														)
													);
													toast.success(next ? "Contractor reactivated" : "Contractor retired");
												}}>
												<AnimatePresence
													initial={false}
													mode="wait">
													<motion.span
														key={contractor.isActive ? "retire" : "reactivate"}
														aria-hidden
														className="inline-flex shrink-0"
														initial={{ opacity: 0 }}
														animate={{ opacity: 1 }}
														exit={{ opacity: 0 }}
														transition={{ duration: reduceMotion ? 0 : 0.12 }}>
														{contractor.isActive ? <UserRoundXIcon /> : <CheckIcon />}
													</motion.span>
												</AnimatePresence>
												{contractor.isActive ? "Retire contractor" : "Reactivate contractor"}
											</DropdownMenuItem>
										</DropdownMenuGroup>
									</DropdownMenuContent>
								</DropdownMenu>
							</TableCell>
						</TableRow>
					))}
				</FixedDataTable>
			</div>

			<Dialog
				open={inviteOpen}
				onOpenChange={setInviteOpen}>
				<DialogContent className="sm:max-w-md">
					<DialogHeader>
						<DialogTitle>Invite editor</DialogTitle>
						<DialogDescription>
							Send an email invite so a new contractor can create their editor account.
						</DialogDescription>
					</DialogHeader>
					<Input
						type="email"
						placeholder="editor@example.com"
						value={inviteEmail}
						onChange={(event) => setInviteEmail(event.target.value)}
					/>
					<DialogFooter>
						<Button
							type="button"
							variant="outline"
							onClick={() => setInviteOpen(false)}>
							Cancel
						</Button>
						<Button
							type="button"
							onClick={() => {
								toast.success(`Invitation sent to ${inviteEmail || "editor@example.com"}.`);
								setInviteEmail("");
								setInviteOpen(false);
							}}>
							Send invite
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>

			<Dialog
				open={jobsContractor !== null}
				onOpenChange={(open) => {
					if (!open) setJobsContractor(null);
				}}>
				<DialogContent className="flex flex-col gap-4">
					<DialogHeader className="pr-8">
						<DialogTitle>Active jobs</DialogTitle>
						<DialogDescription>Jobs assigned to {jobsContractor?.name}</DialogDescription>
					</DialogHeader>
					{activeJobs.length > 0 ? (
						<div className="min-h-0 flex-1 overflow-auto rounded-md border">
							<FixedDataTable
								minWidthClassName="min-w-5xl"
								columns={[
									{ key: "status", colClassName: "w-32", header: "Status" },
									{ key: "client", colClassName: "w-36", header: "Client" },
									{ key: "session", colClassName: "w-36", header: "Session" },
									{ key: "service", colClassName: "w-48", header: "Services" },
									{ key: "due", colClassName: "w-36", header: "Due" },
									{ key: "messages", colClassName: "w-72", header: "Messages" }
								]}>
								{activeJobs.map((job) => (
									<TableRow key={job.name}>
										<TableCell className="align-top">
											<Badge className={deliverableStatusBadgeClassNameMap[job.status]}>
												{deliverableStatusLabelMap[job.status]}
											</Badge>
										</TableCell>
										<TableCell className="align-top">
											<p className="font-medium">{job.name}</p>
											<p className="text-sm text-muted-foreground">{job.account}</p>
										</TableCell>
										<TableCell className="align-top">
											<p className="font-medium">{formatBookingDateMedium(job.date)}</p>
											<p className="text-sm text-muted-foreground">
												{formatBookingTimeLabel(job.time)}
											</p>
										</TableCell>
										<TableCell className="align-top">{job.service}</TableCell>
										<TableCell className="align-top">
											<EditDueCell
												dueAt={getEditorEditDueAt(getBookingStartTimestamp(job.date, job.time))}
												view="edits"
												dateOnly
											/>
										</TableCell>
										<TableCell className="align-top">
											<MockConversation
												name={job.name}
												date={job.date}
												viewer="admin"
												messages={jobMessages[job.name] ?? []}
												onReply={(message) =>
													setJobMessages((current) => ({
														...current,
														[job.name]: [...(current[job.name] ?? []), message]
													}))
												}
											/>
										</TableCell>
									</TableRow>
								))}
							</FixedDataTable>
						</div>
					) : (
						<p className="py-8 text-center text-muted-foreground">
							This contractor has no active jobs.
						</p>
					)}
					<DialogClose asChild>
						<Button
							aria-label="Close active jobs"
							className="absolute top-3 right-3"
							size="icon-sm"
							variant="ghost">
							<XIcon aria-hidden />
						</Button>
					</DialogClose>
				</DialogContent>
			</Dialog>
		</div>
	);
}
