export function formatDriveClientHeaderLabel(clientName: string, accountName: string) {
	const client = clientName.trim();
	const account = accountName.trim();

	return account && account !== client ? `${client} · ${account}` : client;
}
