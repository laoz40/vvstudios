/**
 * Admin search prefix banner must mark exact-match filters and show context-sensitive footer hints.
 *
 * 1. Exact-match chip indicators for sessions and packages
 *    Session filters append an asterisk and hint attributes to Email, Phone, Receipt, ABN, and Date; package filters mark Email, Phone, Receipt, and ABN; partial filters remain unmarked.
 *
 * 2. Consistent footer row with and without Load all
 *    The footer always renders the exact-match legend when Load all is hidden, and renders both the Load all prompt and the legend when Load all is shown.
 *
 * 3. Context-sensitive footer hint for active prefix
 *    Selecting an exact or formatted prefix replaces the default legend with that field's example hint, while All and partial prefixes show the default legend.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { AdminSearchRefineBanner } from "#studio/features/admin/components/AdminSearchRefineBanner";
import {
	ADMIN_PACKAGE_SEARCH_NARROW_FIELDS,
	ADMIN_SESSION_SEARCH_NARROW_FIELDS
} from "#studio/features/admin/lib/admin-search-narrow";

function extractButtonTexts(markup: string): string[] {
	return Array.from(markup.matchAll(/<button[^>]*>([\s\S]*?)<\/button>/g), (match) =>
		(match[1] ?? "").replace(/<[^>]+>/g, "").trim()
	);
}

describe("AdminSearchRefineBanner", () => {
	test("marks exact-match chips with an asterisk for sessions and packages while leaving partial chips unmarked", () => {
		const sessionMarkup = renderToStaticMarkup(
			<AdminSearchRefineBanner
				narrowFields={ADMIN_SESSION_SEARCH_NARROW_FIELDS}
				searchQuery="Sam"
				onNarrowSearch={() => {}}
			/>
		);

		expect(extractButtonTexts(sessionMarkup)).toEqual([
			"All",
			"Name",
			"Account",
			"Email*",
			"Phone*",
			"Receipt*",
			"IG",
			"Editor",
			"ABN*",
			"Date*"
		]);
		expect(sessionMarkup).toContain('title="Exact match (e.g. alex@studio.com)"');
		expect(sessionMarkup).toContain('aria-label="Email: Exact match (e.g. alex@studio.com)"');
		expect(sessionMarkup).toContain('title="Exact format (e.g. today, 12/04/2026, apr 2026)"');
		expect(sessionMarkup).not.toContain('aria-label="Name:');

		const packageMarkup = renderToStaticMarkup(
			<AdminSearchRefineBanner
				narrowFields={ADMIN_PACKAGE_SEARCH_NARROW_FIELDS}
				searchQuery="Sam"
				onNarrowSearch={() => {}}
			/>
		);

		expect(extractButtonTexts(packageMarkup)).toEqual([
			"All",
			"Name",
			"Account",
			"Email*",
			"Phone*",
			"Receipt*",
			"IG",
			"ABN*"
		]);
	});

	test("always renders the footer row with the default legend and adds Load all when prompted", () => {
		const withoutLoadAll = renderToStaticMarkup(
			<AdminSearchRefineBanner
				narrowFields={ADMIN_SESSION_SEARCH_NARROW_FIELDS}
				searchQuery="Sam"
				showLoadAllPrompt={false}
				onNarrowSearch={() => {}}
			/>
		);

		expect(withoutLoadAll).toContain("border-t border-border/60");
		expect(withoutLoadAll).toContain("* Exact match");
		expect(withoutLoadAll).not.toContain("Showing first 20 matches");
		expect(withoutLoadAll).not.toContain("Load all");

		const withLoadAll = renderToStaticMarkup(
			<AdminSearchRefineBanner
				narrowFields={ADMIN_SESSION_SEARCH_NARROW_FIELDS}
				searchQuery="Sam"
				showLoadAllPrompt
				onConfirmLoadAll={() => {}}
				onNarrowSearch={() => {}}
			/>
		);

		expect(withLoadAll).toContain("Showing first 20 matches");
		expect(withLoadAll).toContain("Load all");
		expect(withLoadAll).toContain("* Exact match");
	});

	test("shows the active field example hint for exact-match prefixes and the default legend otherwise", () => {
		const expectedHints: { hint: string; query: string }[] = [
			{ query: "email:alex@studio.com", hint: "* Exact match (e.g. alex@studio.com)" },
			{ query: "phone:0412345678", hint: "* Exact match (e.g. 0412 345 678)" },
			{ query: "receipt:VV-20260327-ABCD", hint: "* Exact match (e.g. VV-20260327-ABCD)" },
			{ query: "abn:12345678901", hint: "* Exact match (11 digits)" },
			{ query: "date:today", hint: "* Exact format (e.g. today, 12/04/2026, apr 2026)" }
		];

		for (const { query, hint } of expectedHints) {
			const markup = renderToStaticMarkup(
				<AdminSearchRefineBanner
					narrowFields={ADMIN_SESSION_SEARCH_NARROW_FIELDS}
					searchQuery={query}
					onNarrowSearch={() => {}}
				/>
			);

			expect(markup).toContain(hint);
		}

		for (const query of ["Sam", "name:Sam", "account:Studio", "ig:vvstudios", "editor:Sam"]) {
			const markup = renderToStaticMarkup(
				<AdminSearchRefineBanner
					narrowFields={ADMIN_SESSION_SEARCH_NARROW_FIELDS}
					searchQuery={query}
					onNarrowSearch={() => {}}
				/>
			);

			expect(markup).toContain(">* Exact match<");
		}
	});
});
