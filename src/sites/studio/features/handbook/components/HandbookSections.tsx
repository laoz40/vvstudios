import type { ReactNode } from "react";
import { ArrowRight, ChevronRight, Clock } from "lucide-react";
import { cn } from "#/lib/utils";
import {
	EditorNotesMock,
	EditorRevisionsMock
} from "#studio/features/handbook/components/EditorDeliveryHandbookMocks";
import {
	DEMO_WORKFLOW_STEPS,
	EditorDriveMock,
	EditorServicesMock,
	EditorWorkflowMock
} from "#studio/features/handbook/components/EditorHandbookDialogs";
import { EditorOverviewMock } from "#studio/features/handbook/components/EditorHandbookMocks";
import { editStatuses } from "#studio/features/sessions/lib/edit-status-display";

export type HandbookRole = "admin" | "editor";

export type HandbookSection = {
	id: string;
	label: string;
	title: string;
	tryIt: string;
	renderGuide: () => ReactNode;
	renderMock: () => ReactNode;
};

export function HandbookReferenceTable({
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

export const EDITOR_HANDBOOK_SECTIONS: [HandbookSection, ...HandbookSection[]] = [
	{
		id: "overview",
		label: "Overview & tabs",
		title: "Overview & tabs",
		tryIt: "Click any session row to expand its edits, switch tabs, or sort by Next Edit Due.",
		renderGuide: () => (
			<div className="flex flex-col gap-3">
				<p className="text-sm text-muted-foreground">
					This dashboard is where you track and deliver all post-production work assigned to you by
					VV Studios. Each row represents a <strong className="text-foreground">session</strong> (a
					client&apos;s studio recording appointment), and each session contains one or more{" "}
					<strong className="text-foreground">edits</strong> (the individual deliverables the client
					ordered, such as a Complete Edit or Handcrafted Clips).
				</p>
				<div className="flex items-center gap-2 rounded-md border border-primary/40 bg-primary/10 px-3 py-2 text-sm text-foreground">
					<ChevronRight
						className="size-4 shrink-0 text-primary"
						aria-hidden
					/>
					<p>
						<strong>Click any session row</strong> to expand it and see its individual edits, update
						progress, and deliver files.
					</p>
				</div>
				<HandbookReferenceTable
					headers={["Area", "What it does"]}
					rows={[
						[
							"edits",
							"Edits tab",
							"Active sessions assigned to you that still have edits or client revisions due."
						],
						[
							"history",
							"History tab",
							"Completed sessions once every deliverable and revision has been sent."
						],
						[
							"due",
							"Next Edit Due",
							"Earliest deadline across a session's open edits. Click the header to sort."
						],
						["drive", "Drive icon", "Opens the client's Google Drive folders for that session."]
					]}
				/>
			</div>
		),
		renderMock: () => <EditorOverviewMock />
	},
	{
		id: "services",
		label: "Services",
		title: "Editing services & recording add-ons",
		tryIt: "Hover any badge in the Service column below to see its full service name.",
		renderGuide: () => (
			<div className="flex flex-col gap-3">
				<p className="text-sm text-muted-foreground">
					Sessions show short badges for the editing services and recording add-ons the client
					purchased. Here is what each one means for your edit:
				</p>
				<HandbookReferenceTable
					headers={["Service", "Short form", "What to deliver / keep in mind"]}
					rows={[
						[
							"rough-cut",
							"Rough Cut",
							"Rough Cut",
							"Minimum needed to make the episode postable. Remove mistakes and make clean cuts between camera angles. No hook, no B-roll, no graphics."
						],
						[
							"complete-edit",
							"Complete Edit",
							"Full Edit",
							"Full polished episode. Add a strong intro snippet with animated subtitles and B-roll, lower-third graphics, and cut filler words and silences for tight pacing."
						],
						[
							"vol-clips",
							"Clip Volume Pack",
							"Vol Clips",
							"10 quick, ready-to-post vertical clips with basic subtitles and vertical cropping. Nothing fancy: no B-roll, no animated subtitles, no custom graphics."
						],
						[
							"hc-clips",
							"Handcrafted Clips",
							"HC Clips",
							"5 standout vertical clips edited one at a time with animated subtitles, B-roll, and custom graphics. Check the _Assets folder in Google Drive (see Google Drive) for client logos and brand files."
						],
						[
							"4k",
							"4K UHD Recording",
							"4K",
							"Footage was recorded in 4K. Make sure you edit and render/export the final deliverables in 4K."
						],
						[
							"teleprompter",
							"Teleprompter",
							"Tele",
							"A teleprompter was used during recording, which means there may be a script available from the studio if you need it for captions or cuts."
						],
						[
							"remote",
							"Remote Podcast",
							"Remote",
							"Session included remote guests recorded alongside the in-studio setup."
						]
					]}
				/>
			</div>
		),
		renderMock: () => <EditorServicesMock />
	},
	{
		id: "workflow",
		label: "Edit workflow",
		title: "Edit workflow & delivering",
		tryIt: "Click Next to step through each stage, Undo to step back, or Deliver at Uploading.",
		renderGuide: () => (
			<div className="flex flex-col gap-3">
				<p className="text-sm text-muted-foreground">
					Update each edit&apos;s status as you move through your work. Both{" "}
					<strong className="text-foreground">VV Studios and the customer</strong> can see live edit
					progress, so keeping every stage up to date avoids check-in messages and keeps everyone
					aligned.
				</p>
				<ol
					aria-label="Edit workflow stages"
					className="flex flex-wrap items-center gap-2 rounded-md border border-border bg-background px-3 py-2">
					{DEMO_WORKFLOW_STEPS.map((status, index) => {
						const { label, className, icon: StatusIcon } = editStatuses[status];

						return (
							<li
								key={status}
								className="flex items-center gap-2">
								{index > 0 ? (
									<ArrowRight
										className="size-3.5 shrink-0 text-muted-foreground"
										aria-hidden
									/>
								) : null}
								<span
									className={cn(
										"inline-flex items-center gap-1.5 text-sm font-medium whitespace-nowrap",
										className
									)}>
									<StatusIcon
										className="size-4 shrink-0"
										aria-hidden
									/>
									{label}
								</span>
							</li>
						);
					})}
				</ol>
				<HandbookReferenceTable
					headers={["Stage / Control", "When to use it"]}
					rows={[
						["not-started", "Not started", "The edit is assigned to you and work has not begun."],
						[
							"downloading",
							"Downloading",
							"Switch here when you start pulling raw footage from Google Drive. On the live dashboard, moving here also opens the Drive folders for convenience."
						],
						[
							"editing",
							"Editing",
							"Switch here once raw files are downloaded and you are editing."
						],
						[
							"uploading",
							"Uploading",
							"Switch here when the edit is finished and you are exporting or uploading to the Deliverables folder in Google Drive."
						],
						[
							"sent",
							"Sent",
							"Once finished files are uploaded to Deliverables, click Deliver, add an optional note, and send to mark the edit as Sent."
						],
						["undo", "Undo icon", "Steps back one stage if you clicked Next too early."]
					]}
				/>
				<div className="flex items-start gap-2.5 rounded-md border border-primary/40 bg-primary/10 px-3 py-2.5 text-sm text-foreground">
					<Clock
						className="mt-0.5 size-4 shrink-0 text-primary"
						aria-hidden
					/>
					<p>
						<strong>Keep your project files until the revision window closes.</strong> After you
						deliver an edit, a small clock icon appears next to the <strong>Sent</strong> badge for{" "}
						<strong>2 business days</strong> while the client can still request revisions (see{" "}
						<strong>Revisions</strong>). Do not delete your editing project or raw footage until
						that clock icon disappears.
					</p>
				</div>
			</div>
		),
		renderMock: () => <EditorWorkflowMock />
	},
	{
		id: "drive",
		label: "Google Drive",
		title: "Google Drive folders",
		tryIt: "Click the Drive icon on the right to see the session's Google Drive folders.",
		renderGuide: () => (
			<div className="flex flex-col gap-3">
				<p className="text-sm text-muted-foreground">
					Use Google Drive to download the session&apos;s footage and audio, find any client assets,
					and upload your finished edits. Click the{" "}
					<strong className="text-foreground">Google Drive</strong> button on the right of the
					session row to open its folders.
				</p>
				<HandbookReferenceTable
					headers={["Folder", "How to use it"]}
					rows={[
						[
							"raw",
							"Raw Media",
							"Download the original video and audio from the recording session."
						],
						[
							"assets",
							"_Assets",
							"For Complete Edit or Handcrafted Clips, check here for any files the client shared, such as logos or brand guidelines."
						],
						[
							"deliverables",
							"Deliverables",
							"Upload your fully rendered edits and revisions here before clicking Deliver in the dashboard."
						]
					]}
				/>
			</div>
		),
		renderMock: () => <EditorDriveMock />
	},
	{
		id: "revisions",
		label: "Revisions",
		title: "Client revisions",
		tryIt:
			"Click View revision requests to read the client's notes. Hover over the dots to check each round, or click Deliver to send a revision.",
		renderGuide: () => (
			<div className="flex flex-col gap-3">
				<p className="text-sm text-muted-foreground">
					After you deliver an edit, the client can request changes through the revision link in
					their delivery email. When they submit a request, the edit&apos;s status changes to{" "}
					<strong className="text-foreground">Revision requested</strong> and the requested round
					shows a blue dot in <strong className="text-foreground">Client revisions</strong>.
				</p>
				<p className="text-sm text-muted-foreground">
					Expand the session in <strong className="text-foreground">Edits</strong> and click{" "}
					<strong className="text-foreground">View revision requests</strong> next to the edit. Each
					round contains the client&apos;s timestamped notes on what they want changed.
				</p>
				<HandbookReferenceTable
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
								Blue dot
							</span>,
							"The client has requested changes for this round."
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
			</div>
		),
		renderMock: () => <EditorRevisionsMock />
	},
	{
		id: "notes",
		label: "Session notes",
		title: "Session notes",
		tryIt: "Click View more in Admin notes, or click the pencil icon in Editor notes to edit.",
		renderGuide: () => (
			<div className="flex flex-col gap-3">
				<HandbookReferenceTable
					headers={["Column", "Purpose & behavior"]}
					rows={[
						[
							"admin",
							"Admin notes",
							"Written by the studio/admin with anything you need to know about the session, such as client context, editing brief, or special requests. Click View more to read long notes."
						],
						[
							"editor",
							"Editor notes",
							"Your place to notify the studio/admin of anything about the session (audio issues, missing files, questions, or updates). Click the pencil icon to add or edit."
						]
					]}
				/>
				<p className="text-xs text-muted-foreground">
					Whenever you save new or changed <strong className="text-foreground">Editor notes</strong>
					, the studio admin is automatically notified by email.
				</p>
			</div>
		),
		renderMock: () => <EditorNotesMock />
	}
];
