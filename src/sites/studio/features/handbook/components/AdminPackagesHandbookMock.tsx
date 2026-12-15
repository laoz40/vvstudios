import { cn } from "#/lib/utils";
import {
	adminTableActionsCellClassName,
	adminTableActionsColumnClassName,
	adminTableRowClassName
} from "#studio/features/admin/lib/admin-table-styles";
import { useState } from "react";
import { toast } from "sonner";
import BrandStripeIcon from "#/components/ui/brand-stripe-icon";
import { Button } from "#/components/ui/button";
import DotsHorizontalIcon from "#/components/ui/dots-horizontal-icon";
import DownloadIcon from "#/components/ui/download-icon";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuSub,
	DropdownMenuSubContent,
	DropdownMenuSubTrigger,
	DropdownMenuTrigger
} from "#/components/ui/dropdown-menu";
import MailFilledIcon from "#/components/ui/mail-filled-icon";
import PenIcon from "#/components/ui/pen-icon";
import Stack3Icon from "#/components/ui/stack-3-icon";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow
} from "#/components/ui/table";
import { AdminDropdownReceiptRow } from "#studio/features/admin/components/AdminDropdownReceiptRow";
import { AdminTableInfoPopover } from "#studio/features/admin/components/AdminTableInfoPopover";
import { StatusIcon } from "#studio/features/admin/components/StatusIcon";
import { getAdminPackageStatusDisplay } from "#studio/features/admin/lib/admin-packages";
import {
	adminDashboardAddonBadgeClassName,
	sortDashboardAddons
} from "#studio/features/sessions/lib/dashboard-addons";
import { DashboardAddonBadge } from "#studio/features/sessions/components/SessionServiceCell";

interface MockPackage {
	id: string;
	customerName: string;
	accountName: string;
	receiptNumber: string;
	packageSize: number;
	bookedSessions: number;
	duration: string;
	addons: readonly string[];
	completeEditQuantity?: string;
	dateDisplay: string;
	dateAt: number;
	dateLabel: string;
	relativeDate: string;
	isPastDue: boolean;
	originalPaid: string;
	adjustmentAmount: string | null;
	adjustmentPaid: boolean;
	archived: boolean;
}

const INITIAL_MOCK_PACKAGES: MockPackage[] = [
	{
		id: "pkg-1",
		customerName: "Jordan Lee",
		accountName: "Northside Podcast",
		receiptNumber: "VV-2026-0143",
		packageSize: 4,
		bookedSessions: 2,
		duration: "2h",
		addons: ["Complete Edit", "4K UHD Recording"],
		completeEditQuantity: "1",
		dateDisplay: "14 Aug 2026",
		dateAt: Temporal.Instant.from("2026-08-14T00:00:00Z").epochMilliseconds,
		dateLabel: "Package expiry",
		relativeDate: "In 3 months",
		isPastDue: false,
		originalPaid: "$1,920",
		adjustmentAmount: null,
		adjustmentPaid: true,
		archived: false
	},
	{
		id: "pkg-2",
		customerName: "Morgan Patel",
		accountName: "Signal Works",
		receiptNumber: "VV-2026-0118",
		packageSize: 4,
		bookedSessions: 4,
		duration: "1h",
		addons: ["Remote Podcast"],
		dateDisplay: "10 May 2026",
		dateAt: Temporal.Instant.from("2026-05-10T00:00:00Z").epochMilliseconds,
		dateLabel: "Adjustment due",
		relativeDate: "2 days ago",
		isPastDue: true,
		originalPaid: "$1,120",
		adjustmentAmount: "$180",
		adjustmentPaid: false,
		archived: false
	}
];

export function AdminPackagesMock() {
	const [packages, setPackages] = useState<MockPackage[]>(INITIAL_MOCK_PACKAGES);

	return (
		<div className="overflow-x-auto border-y">
			<Table className="w-full table-fixed">
				<colgroup>
					<col className="w-7/97" />
					<col className="w-20/97" />
					<col className="w-18/97" />
					<col className="w-22/97" />
					<col className="w-18/97" />
					<col className="w-12/97" />
					<col className={adminTableActionsColumnClassName} />
				</colgroup>
				<TableHeader>
					<TableRow>
						<TableHead className="text-center">Status</TableHead>
						<TableHead>Customer</TableHead>
						<TableHead>Package</TableHead>
						<TableHead>Add-ons</TableHead>
						<TableHead>Expiry / Due</TableHead>
						<TableHead className="text-right">Amount</TableHead>
						<TableHead />
					</TableRow>
				</TableHeader>
				<TableBody>
					{packages.map((pkg) => {
						const status = getAdminPackageStatusDisplay(
							{
								status: "paid",
								isPaid: true,
								expiresAt: pkg.adjustmentAmount === null ? pkg.dateAt : undefined,
								adjustment:
									pkg.adjustmentAmount === null
										? null
										: {
												invoiceDueAt: pkg.dateAt,
												invoiceEmailStatus: "sent",
												paymentStatus: pkg.adjustmentPaid ? "paid" : "unpaid"
											}
							},
							Temporal.Instant.from("2026-05-12T00:00:00Z").epochMilliseconds
						);

						return (
							<TableRow
								key={pkg.id}
								className={cn(adminTableRowClassName, "bg-background hover:bg-background")}>
								<TableCell className="text-center">
									<div className="flex justify-center">
										<StatusIcon {...status} />
									</div>
								</TableCell>
								<TableCell>
									<div className="flex min-w-0 flex-col gap-0.5 whitespace-normal">
										<p className="truncate font-medium">{pkg.customerName}</p>
										<p className="truncate text-sm text-muted-foreground">{pkg.accountName}</p>
									</div>
								</TableCell>
								<TableCell>
									<Button
										type="button"
										variant="link"
										className="h-auto flex-col items-start gap-0.5 p-0 text-left"
										onClick={() =>
											toast.info(`Opens Sessions filtered by receipt:${pkg.receiptNumber}`)
										}>
										<span className="font-medium text-foreground">
											{pkg.packageSize} sessions ({pkg.duration})
										</span>
										<span className="text-xs text-muted-foreground">
											{pkg.bookedSessions} / {pkg.packageSize} booked
										</span>
									</Button>
								</TableCell>
								<TableCell>
									<div className="flex flex-wrap gap-1 whitespace-normal">
										{sortDashboardAddons(pkg.addons).map((addon) => (
											<DashboardAddonBadge
												key={addon}
												addon={addon}
												badgeClassName={adminDashboardAddonBadgeClassName}
												quantities={pkg}
											/>
										))}
									</div>
								</TableCell>
								<TableCell>
									<div className="flex flex-col gap-0.5">
										<AdminTableInfoPopover
											content={pkg.relativeDate}
											className={pkg.isPastDue ? "text-destructive" : undefined}>
											{pkg.dateDisplay}
										</AdminTableInfoPopover>
										<span className="text-xs text-muted-foreground">{pkg.dateLabel}</span>
									</div>
								</TableCell>
								<TableCell className="text-right tabular-nums">
									<div className="flex flex-col items-end gap-0.5">
										<span className="text-green">{pkg.originalPaid}</span>
										{pkg.adjustmentAmount ? (
											<span className={pkg.adjustmentPaid ? "text-green" : "text-destructive"}>
												{pkg.adjustmentAmount}
											</span>
										) : null}
									</div>
								</TableCell>
								<TableCell className={adminTableActionsCellClassName}>
									<DropdownMenu modal={false}>
										<DropdownMenuTrigger asChild>
											<Button
												type="button"
												variant="ghost"
												size="icon-sm"
												aria-label={`Open package actions for ${pkg.customerName}`}>
												<DotsHorizontalIcon aria-hidden />
											</Button>
										</DropdownMenuTrigger>
										<DropdownMenuContent
											align="end"
											className="w-72">
											<DropdownMenuSub>
												<DropdownMenuSubTrigger>
													<DotsHorizontalIcon aria-hidden />
													Other
												</DropdownMenuSubTrigger>
												<DropdownMenuSubContent className="w-72">
													<AdminDropdownReceiptRow
														copyLabel="receipt number"
														value={pkg.receiptNumber}
														onSearch={(q) => toast.info(`Filters by ${q}`)}
													/>
													<DropdownMenuSeparator />
													<DropdownMenuItem
														onSelect={() =>
															toast.success(
																`Package scheduling email re-sent to ${pkg.customerName}.`
															)
														}>
														<MailFilledIcon
															size={16}
															aria-hidden
														/>
														Resend package email
													</DropdownMenuItem>
													<DropdownMenuItem
														onSelect={() => toast.success(`Downloaded ${pkg.receiptNumber}.pdf.`)}>
														<DownloadIcon
															size={16}
															aria-hidden
														/>
														Download receipt
													</DropdownMenuItem>
													{pkg.adjustmentAmount ? (
														<DropdownMenuItem
															onSelect={() =>
																toast.info("Opens Stripe billing for package invoices.")
															}>
															<BrandStripeIcon
																size={16}
																aria-hidden
															/>
															Stripe billing
														</DropdownMenuItem>
													) : null}
												</DropdownMenuSubContent>
											</DropdownMenuSub>
											<DropdownMenuSeparator />
											<DropdownMenuItem onSelect={() => toast.info("Opens Edit package.")}>
												<PenIcon
													size={16}
													aria-hidden
												/>
												Edit package
											</DropdownMenuItem>
											<DropdownMenuItem
												onSelect={() => {
													setPackages((current) =>
														current.map((item) =>
															item.id === pkg.id ? { ...item, archived: !item.archived } : item
														)
													);
													toast.success(pkg.archived ? "Package unarchived." : "Package archived.");
												}}>
												<Stack3Icon
													size={16}
													aria-hidden
												/>
												{pkg.archived ? "Unarchive package" : "Archive package"}
											</DropdownMenuItem>
										</DropdownMenuContent>
									</DropdownMenu>
								</TableCell>
							</TableRow>
						);
					})}
				</TableBody>
			</Table>
		</div>
	);
}
