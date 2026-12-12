import { toast } from "sonner";

export async function copyText(value: string, label: string, successMessage = `Copied ${label}.`) {
	try {
		await navigator.clipboard.writeText(value);
		toast.success(successMessage);
	} catch {
		toast.error(`Unable to copy ${label}.`);
	}
}
