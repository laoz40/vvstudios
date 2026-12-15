import { formatDriveSessionMediaFolderName } from "#/domain/drive/folder-names";
import { ExternalLink, Folder, FolderOpen } from "lucide-react";
import { exhaustiveCheck } from "#/lib/result";

const driveFolderTypes = [
	{ kind: "rawMedia", name: "Raw Media", description: "Download recorded footage." },
	{ kind: "assets", name: "_Assets", description: "Client logos, brand files & assets." },
	{ kind: "deliverables", name: "Deliverables", description: "Upload edited files here." }
] as const;

type DriveFolderTarget =
	| { kind: "link"; url: string }
	| { kind: "action"; onClick: () => void }
	| { kind: "missing" };

interface DriveFolderCard {
	label: string;
	description: string;
	target: DriveFolderTarget;
}

const INTERACTIVE_CARD_CLASS =
	"group relative flex flex-col items-center justify-center gap-2 rounded-lg border border-border bg-muted/40 px-3 py-5 text-center transition-colors hover:border-foreground/25 hover:bg-accent/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:h-28";

function InteractiveCardContent({ label }: { label: string }) {
	return (
		<>
			<ExternalLink
				className="absolute top-2.5 right-2.5 size-3.5 text-muted-foreground transition-colors group-hover:text-foreground"
				aria-hidden="true"
			/>
			<FolderOpen
				className="size-9 text-primary"
				strokeWidth={1.5}
				aria-hidden
			/>
			<span className="text-sm leading-tight font-medium text-foreground">{label}</span>
		</>
	);
}

function DriveFolderCardButton({ card }: { card: DriveFolderCard }) {
	switch (card.target.kind) {
		case "link":
			return (
				<a
					href={card.target.url}
					target="_blank"
					rel="noreferrer"
					className={INTERACTIVE_CARD_CLASS}>
					<InteractiveCardContent label={card.label} />
				</a>
			);
		case "action": {
			const { onClick } = card.target;

			return (
				<button
					type="button"
					onClick={onClick}
					className={`${INTERACTIVE_CARD_CLASS} cursor-pointer`}>
					<InteractiveCardContent label={card.label} />
				</button>
			);
		}

		case "missing":
			return (
				<div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border bg-muted/20 px-3 py-5 text-center sm:h-28">
					<Folder
						className="size-9 text-muted-foreground/60"
						strokeWidth={1.5}
						aria-hidden
					/>
					<span className="text-sm leading-tight font-medium text-muted-foreground">
						{card.label}
					</span>
				</div>
			);
		default:
			return exhaustiveCheck(card.target);
	}
}

function DriveFolderCardItem({ card }: { card: DriveFolderCard }) {
	const caption = card.target.kind === "missing" ? "Not created" : card.description;

	return (
		<div className="flex flex-col gap-1.5">
			<DriveFolderCardButton card={card} />
			<p className="px-1 text-center text-xs leading-snug text-muted-foreground">{caption}</p>
		</div>
	);
}

export function DriveFoldersGrid({
	sessionStartAt,
	targets
}: {
	sessionStartAt: number;
	targets: Record<(typeof driveFolderTypes)[number]["kind"], DriveFolderTarget>;
}) {
	return (
		<div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
			{driveFolderTypes.map(({ kind, name, description }) => (
				<DriveFolderCardItem
					key={kind}
					card={{
						label:
							name === "_Assets" ? name : formatDriveSessionMediaFolderName(name, sessionStartAt),
						description,
						target: targets[kind]
					}}
				/>
			))}
		</div>
	);
}
