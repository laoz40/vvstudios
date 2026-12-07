import type { ComponentProps } from "react";
import { ExternalLink, Folder, FolderOpen } from "lucide-react";
import { Button } from "#/components/ui/button";
import type { DriveDialogStatus } from "#studio/features/admin/lib/drive-folders-dialog";
import { DriveFoldersGrid } from "#studio/features/sessions/components/DriveFoldersGrid";

function toFolderTarget(
	url: string | undefined
): ComponentProps<typeof DriveFoldersGrid>["targets"]["assets"] {
	return url ? { kind: "link", url } : { kind: "missing" };
}

function PackageFolderRow({ label, url }: { label: string; url: string | undefined }) {
	if (!url) {
		return (
			<div className="flex h-9 items-center gap-2 rounded-md border border-dashed px-3 text-sm text-muted-foreground">
				<Folder
					className="size-4 shrink-0"
					aria-hidden
				/>
				<span className="truncate">{label}</span>
				<span className="ml-auto text-xs">Not created</span>
			</div>
		);
	}

	return (
		<Button
			variant="outline"
			className="w-full justify-start"
			asChild>
			<a
				href={url}
				target="_blank"
				rel="noreferrer">
				<FolderOpen
					data-icon="inline-start"
					aria-hidden
				/>
				<span className="truncate">{label}</span>
				<ExternalLink
					data-icon="inline-end"
					className="ml-auto"
					aria-hidden
				/>
			</a>
		</Button>
	);
}

export function SavedFolderLinks({
	folders,
	packageFolderName,
	sessionStartAt
}: {
	folders: NonNullable<DriveDialogStatus["folders"]>;
	packageFolderName: string | undefined;
	sessionStartAt: number;
}) {
	if (folders.length === 0) return null;

	const rawMediaFolder = folders.find((folder) => folder.name === "Raw Media");
	const assetsFolder = folders.find((folder) => folder.name === "Assets");
	const deliverablesFolder = folders.find((folder) => folder.name === "Deliverables");
	const packageFolder = folders.find((folder) => folder.name === "Package");

	return (
		<div className="flex flex-col gap-3">
			<DriveFoldersGrid
				sessionStartAt={sessionStartAt}
				targets={{
					rawMedia: toFolderTarget(rawMediaFolder?.url),
					assets: toFolderTarget(assetsFolder?.url),
					deliverables: toFolderTarget(deliverablesFolder?.url)
				}}
			/>

			{packageFolderName !== undefined ? (
				<PackageFolderRow
					label={packageFolderName}
					url={packageFolder?.url}
				/>
			) : null}
		</div>
	);
}
