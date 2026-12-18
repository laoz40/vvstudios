import { formatTimestampDateShort } from "#/domain/time/studio-time";
import { AdminTableInlineFieldSeparator } from "#studio/features/admin/components/AdminDashboardTableUtils";
import { PrivacySensitiveText } from "#studio/features/admin/components/PrivacySensitiveText";
import { formatBookingTimestampTime } from "#studio/lib/bookingdatetime";

function formatInstagramHandle(instagramHandle: string) {
	const trimmedHandle = instagramHandle.trim();

	return trimmedHandle.startsWith("@") ? trimmedHandle : `@${trimmedHandle}`;
}

export function AdminCustomerCell({
	onSearch,
	rowId,
	session
}: {
	onSearch: (searchQuery: string) => void;
	rowId: string;
	session: {
		name: string;
		accountName: string;
		abn?: string;
		email: string;
		phone?: string;
		instagramHandle?: string;
	};
}) {
	const accountDisplayValue =
		session.accountName.trim().length > 0 ? session.accountName : session.abn;

	return (
		<div className="flex min-w-0 flex-col gap-1 whitespace-normal">
			<p className="min-w-0 truncate font-medium">
				<PrivacySensitiveText
					rowId={rowId}
					value={session.name}
					label="customer name"
					searchPrefix="name"
					onSearch={onSearch}>
					{session.name}
				</PrivacySensitiveText>
			</p>
			{accountDisplayValue ? (
				<p className="min-w-0 truncate text-sm">
					<PrivacySensitiveText
						rowId={rowId}
						value={accountDisplayValue}
						label={session.accountName.trim().length > 0 ? "account name" : "ABN"}
						searchPrefix={session.accountName.trim().length > 0 ? "account" : "abn"}
						additionalPopoverFields={
							session.accountName.trim().length > 0 && session.abn
								? [{ fieldLabel: "ABN", value: session.abn, searchPrefix: "abn" }]
								: undefined
						}
						onSearch={onSearch}>
						{accountDisplayValue}
					</PrivacySensitiveText>
				</p>
			) : null}
		</div>
	);
}

export function AdminContactCell({
	onSearch,
	rowId,
	session
}: {
	onSearch: (searchQuery: string) => void;
	rowId: string;
	session: {
		name: string;
		accountName: string;
		abn?: string;
		email: string;
		phone?: string;
		instagramHandle?: string;
	};
}) {
	return (
		<div className="flex min-w-0 flex-col gap-1 whitespace-normal">
			<p className="min-w-0 truncate font-medium">
				<PrivacySensitiveText
					rowId={rowId}
					value={session.email}
					label="email"
					searchPrefix="email"
					onSearch={onSearch}>
					{session.email}
				</PrivacySensitiveText>
			</p>
			<p className="flex min-w-0 items-baseline text-sm">
				{session.phone ? (
					<span className="shrink-0 whitespace-nowrap">
						<PrivacySensitiveText
							rowId={rowId}
							value={session.phone}
							label="phone number"
							searchPrefix="phone"
							onSearch={onSearch}>
							{session.phone}
						</PrivacySensitiveText>
					</span>
				) : (
					<span>No phone provided</span>
				)}
				{session.instagramHandle ? (
					<>
						<AdminTableInlineFieldSeparator />
						<span className="min-w-0 flex-1 truncate">
							<PrivacySensitiveText
								rowId={rowId}
								value={formatInstagramHandle(session.instagramHandle)}
								label="Instagram handle"
								searchPrefix="ig"
								onSearch={onSearch}>
								{formatInstagramHandle(session.instagramHandle)}
							</PrivacySensitiveText>
						</span>
					</>
				) : null}
			</p>
		</div>
	);
}

export function AdminCreatedCell({ timestamp }: { timestamp: number }) {
	return (
		<div className="flex flex-col gap-1 whitespace-normal">
			<p className="font-medium whitespace-nowrap">{formatTimestampDateShort(timestamp)}</p>
			<p className="text-sm text-muted-foreground">{formatBookingTimestampTime(timestamp)}</p>
		</div>
	);
}
