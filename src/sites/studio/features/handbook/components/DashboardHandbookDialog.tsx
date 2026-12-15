import { useRef, useState, type RefObject } from "react";
import { useMountEffect } from "#/lib/use-mount-effect";
import { Image } from "@unpic/react";
import { MousePointerClick, X } from "lucide-react";
import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import {
	Dialog,
	DialogClose,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle
} from "#/components/ui/dialog";
import { Input } from "#/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "#/components/ui/tabs";
import { cn } from "#/lib/utils";
import logoYellow from "#studio/assets/vv-logo-yellow.svg";
import { ADMIN_HANDBOOK_SECTIONS } from "#studio/features/handbook/components/AdminHandbookSections";
import { EDITOR_HANDBOOK_SECTIONS } from "#studio/features/handbook/components/HandbookSections";
import {
	collectHandbookGuideText,
	filterHandbookSections,
	handbookSearchPattern,
	highlightHandbookMatches,
	type HandbookRole,
	type HandbookSection
} from "#studio/features/handbook/lib/handbook-search";

function getSectionsForRole(role: HandbookRole): [HandbookSection, ...HandbookSection[]] {
	return role === "admin" ? ADMIN_HANDBOOK_SECTIONS : EDITOR_HANDBOOK_SECTIONS;
}

interface DashboardHandbookDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	initialRole: HandbookRole;
	allowRoleSwitch?: boolean;
}

function HandbookMatchHighlighter({
	contentRef,
	pattern,
	resultsRef,
	sectionId
}: {
	contentRef: RefObject<HTMLElement | null>;
	pattern: string;
	resultsRef: RefObject<HTMLElement | null>;
	sectionId: string;
}) {
	useMountEffect(() => {
		const content = contentRef.current;
		const results = resultsRef.current;

		if (!content || !results) {
			return undefined;
		}

		return highlightHandbookMatches({ content, results, sectionId, pattern });
	});

	return null;
}

export function DashboardHandbookDialog({
	open,
	onOpenChange,
	initialRole,
	allowRoleSwitch = false
}: DashboardHandbookDialogProps) {
	const [activeRole, setActiveRole] = useState<HandbookRole>(initialRole);
	const sections = getSectionsForRole(activeRole);
	const [activeSectionId, setActiveSectionId] = useState<string>(sections[0].id);
	const [query, setQuery] = useState("");
	const [guideText, setGuideText] = useState<ReadonlyMap<string, string>>();
	const contentRef = useRef<HTMLElement>(null);
	const resultsRef = useRef<HTMLElement>(null);

	const activeSection = sections.find((section) => section.id === activeSectionId) ?? sections[0];
	const pattern = handbookSearchPattern(query);
	const matchingSections = filterHandbookSections({ sections, pattern, guideText });
	const noMatches = matchingSections.length === 0;

	function openSection(sectionId: string) {
		setActiveSectionId(sectionId);

		if (!pattern || sectionId !== activeSection.id) contentRef.current?.scrollTo({ top: 0 });
	}

	function handleRoleChange(nextValue: string) {
		if (nextValue !== "admin" && nextValue !== "editor") return;

		setActiveRole(nextValue);
		setQuery("");
		setGuideText(undefined);
		openSection(getSectionsForRole(nextValue)[0].id);
	}

	function handleSearchChange(nextQuery: string) {
		setQuery(nextQuery);

		const nextPattern = handbookSearchPattern(nextQuery);
		const content = contentRef.current;

		if (!nextPattern || !content) return;

		const nextGuideText = guideText ?? collectHandbookGuideText(content);

		const firstMatch = filterHandbookSections({
			sections,
			pattern: nextPattern,
			guideText: nextGuideText
		})[0];

		setGuideText(nextGuideText);

		if (firstMatch) setActiveSectionId(firstMatch.id);
	}

	return (
		<Dialog
			open={open}
			onOpenChange={onOpenChange}>
			<DialogContent
				data-lenis-prevent
				className="flex h-5/6 w-11/12 max-w-none flex-col gap-0 p-0 sm:max-w-none sm:p-0">
				<div className="flex shrink-0 items-center justify-between gap-4 border-b border-border px-5 py-3">
					<DialogHeader className="gap-0 text-left">
						<DialogTitle className="flex items-center gap-2.5 text-lg">
							<Image
								src={logoYellow}
								alt=""
								aria-hidden
								width={24}
								height={24}
								layout="fixed"
								loading="eager"
								className="size-6 shrink-0"
							/>
							<span>{activeRole === "admin" ? "Admin Handbook" : "Editor Handbook"}</span>
							<Badge
								variant="outline"
								className="border-primary/40 bg-primary/10 text-xs font-medium text-primary">
								Beta
							</Badge>
						</DialogTitle>
						<DialogDescription className="sr-only">
							Search or browse the interactive guide to dashboard features.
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
						data-lenis-prevent
						className="flex min-h-0 shrink-0 flex-col gap-3 border-b border-border bg-muted/20 p-3 md:w-52 md:border-r md:border-b-0">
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

						<Input
							type="search"
							aria-label="Search handbook"
							placeholder="Search handbook"
							value={query}
							onChange={(event) => handleSearchChange(event.currentTarget.value)}
						/>

						<nav
							ref={resultsRef}
							className="flex gap-1 overflow-x-auto pb-1 md:flex-col md:overflow-x-visible md:overflow-y-auto md:pb-0">
							<p
								role="status"
								className={noMatches ? "px-3 py-2 text-sm text-muted-foreground" : "sr-only"}>
								{query.trim() &&
									(noMatches
										? "No matching sections."
										: `${matchingSections.length} matching ${matchingSections.length === 1 ? "section" : "sections"}.`)}
							</p>
							{matchingSections.map((section) => {
								const isActive = section.id === activeSection.id;

								return (
									<button
										key={section.id}
										type="button"
										aria-current={isActive ? "page" : undefined}
										onClick={() => openSection(section.id)}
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
						ref={contentRef}
						aria-live="polite"
						data-lenis-prevent
						className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain p-6 md:p-10 lg:px-14 lg:py-10">
						<div className="flex w-full flex-col gap-5">
							{sections.map((section) => (
								<div
									key={section.id}
									data-handbook-guide={section.id}
									hidden={section.id !== activeSection.id}
									className="flex max-w-4xl flex-col gap-3">
									<h3 className="text-xl font-semibold text-foreground">{section.title}</h3>
									{section.renderGuide()}
								</div>
							))}

							<div className="flex min-w-0 flex-col gap-4 rounded-lg border border-dashed border-primary/40 bg-primary/5 p-3 sm:p-5">
								<div className="flex flex-col gap-1">
									<h4 className="flex items-center gap-2 text-sm font-semibold text-foreground">
										<MousePointerClick
											className="size-4 shrink-0 text-primary"
											aria-hidden
										/>
										Interactive preview
									</h4>
									<p
										data-handbook-try-it
										className="text-sm text-muted-foreground">
										{activeSection.tryIt}
									</p>
								</div>

								<div className="min-w-0 rounded-md bg-background p-3 md:p-4">
									{activeSection.renderMock()}
								</div>
							</div>
						</div>
					</section>
				</div>
				{open && pattern && !noMatches ? (
					<HandbookMatchHighlighter
						key={`${activeSection.id}:${pattern}`}
						contentRef={contentRef}
						pattern={pattern}
						resultsRef={resultsRef}
						sectionId={activeSection.id}
					/>
				) : null}
			</DialogContent>
		</Dialog>
	);
}
