/**
 * Marketing home page smoke test.
 *
 * 1. Home page load
 *    Renders the root marketing page with the expected studio document title.
 */
import { expect, test } from "@playwright/test";

test("home page loads", async ({ page }) => {
	await page.goto("/");

	await expect(page).toHaveTitle(/Podcast Studio Hire Sydney \| VV Studios/);
});
