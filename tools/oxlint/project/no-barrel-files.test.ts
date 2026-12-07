/**
 * Barrel file lint rule.
 *
 * Valid usage
 * Allows normal modules and TanStack Router index routes under src/routes.
 *
 * Invalid usage
 * Rejects index.ts/tsx files outside src/routes and wildcard export * re-exports.
 */
import { RuleTester } from "oxlint/plugins-dev";

import { noBarrelFilesRule } from "./no-barrel-files.ts";

const tester = new RuleTester({ languageOptions: { parserOptions: { lang: "ts" } } });

tester.run("project/no-barrel-files", noBarrelFilesRule, {
	valid: [
		{
			filename: "src/sites/studio/lib/pricing.ts",
			code: "export const price = 100;"
		},
		{
			filename: "src/routes/_public/index.tsx",
			code: "export const Route = {};"
		}
	],
	invalid: [
		{
			filename: "src/sites/studio/lib/index.ts",
			code: 'export { price } from "./pricing";',
			errors: [{ messageId: "barrelFile" }]
		},
		{
			filename: "convex/booking/lib/helpers.ts",
			code: 'export * from "#convex/booking/lib/other";',
			errors: [{ messageId: "exportAll" }]
		}
	]
});
