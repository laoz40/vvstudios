import type { ReactNode } from "react";

export type HandbookRole = "admin" | "editor";

export interface HandbookSection {
	id: string;
	label: string;
	title: string;
	tryIt: string;
	renderGuide: () => ReactNode;
	renderMock: () => ReactNode;
}

const guideAttribute = "data-handbook-guide";

const highlightName = "handbook-search";

export function handbookSearchPattern(query: string): string {
	return query
		.trim()
		.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
		.replace(/\s+/g, "\\s+");
}

function readGuideText(root: Element) {
	const textNodes: { node: Text; start: number }[] = [];
	let text = "";

	function visit(node: Node) {
		if (node instanceof Text) {
			textNodes.push({ node, start: text.length });
			text += node.data;

			return;
		}

		if (!(node instanceof Element) || node.getAttribute("aria-hidden") === "true") return;

		// Keep spaces between table cells and other blocks without splitting inline emphasis.
		const separatesText = node.matches("br, div, h3, h4, li, p, td, th, code + code");

		if (separatesText) text += " ";

		for (const child of node.childNodes) visit(child);

		if (separatesText) text += " ";
	}

	visit(root);

	return { text, textNodes };
}

export function collectHandbookGuideText(container: HTMLElement): ReadonlyMap<string, string> {
	const textBySectionId = new Map<string, string>();

	for (const guide of container.querySelectorAll(`[${guideAttribute}]`)) {
		const sectionId = guide.getAttribute(guideAttribute);

		if (sectionId !== null) {
			textBySectionId.set(sectionId, readGuideText(guide).text);
		}
	}

	return textBySectionId;
}

export function filterHandbookSections({
	sections,
	pattern,
	guideText
}: {
	sections: readonly HandbookSection[];
	pattern: string;
	guideText: ReadonlyMap<string, string> | undefined;
}): readonly HandbookSection[] {
	if (!pattern) return sections;

	const matcher = new RegExp(pattern, "iu");

	return sections.filter(
		({ id, label, tryIt }) =>
			matcher.test(label) || matcher.test(tryIt) || matcher.test(guideText?.get(id) ?? "")
	);
}

function findMatchRanges(root: Element, matcher: RegExp): Range[] {
	const { text, textNodes } = readGuideText(root);
	const ranges: Range[] = [];

	for (const match of text.matchAll(matcher)) {
		const endOffset = match.index + match[0].length;
		const firstNode = textNodes.find(({ node, start }) => start + node.length > match.index);
		const lastNode = textNodes.find(({ node, start }) => start + node.length >= endOffset);

		if (!firstNode || !lastNode) continue;

		const range = root.ownerDocument.createRange();
		range.setStart(firstNode.node, match.index - firstNode.start);
		range.setEnd(lastNode.node, endOffset - lastNode.start);
		ranges.push(range);
	}

	return ranges;
}

export function highlightHandbookMatches({
	content,
	results,
	sectionId,
	pattern
}: {
	content: HTMLElement;
	results: HTMLElement;
	sectionId: string;
	pattern: string;
}): (() => void) | undefined {
	const matcher = new RegExp(pattern, "giu");

	const contentRanges = Array.from(
		content.querySelectorAll(
			`[${guideAttribute}="${CSS.escape(sectionId)}"], [data-handbook-try-it]`
		)
	).flatMap((element) => findMatchRanges(element, matcher));

	const resultRanges = Array.from(results.querySelectorAll("button")).flatMap((button) =>
		findMatchRanges(button, matcher)
	);

	const firstMatch = contentRanges[0];

	if (firstMatch) {
		// A match in a wide table may also be offscreen horizontally.
		firstMatch.startContainer.parentElement
			?.closest("td, th")
			?.scrollIntoView({ block: "nearest", inline: "nearest" });

		const line = firstMatch.getClientRects().item(0);
		const viewport = content.getBoundingClientRect();

		if (line && (line.top < viewport.top || line.bottom > viewport.bottom)) {
			const paddingTop = Number.parseFloat(getComputedStyle(content).paddingTop);
			content.scrollTop += line.top - viewport.top - paddingTop;
		}
	} else {
		content.scrollTop = 0;
	}

	if (!("highlights" in CSS)) return undefined;

	const highlight = new Highlight(...contentRanges, ...resultRanges);
	CSS.highlights.set(highlightName, highlight);

	return () => {
		if (CSS.highlights.get(highlightName) === highlight) CSS.highlights.delete(highlightName);
	};
}
