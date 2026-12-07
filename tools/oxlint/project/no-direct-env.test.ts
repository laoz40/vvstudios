/**
 * Direct environment access lint rule.
 *
 * Valid usage
 * Allows importing validated env from #/env and reading env properties on other objects.
 *
 * Invalid usage
 * Rejects process.env and import.meta.env reads.
 */
import { RuleTester } from "oxlint/plugins-dev";

import { noDirectEnvRule } from "./no-direct-env.ts";

const tester = new RuleTester({ languageOptions: { parserOptions: { lang: "ts" } } });

tester.run("project/no-direct-env", noDirectEnvRule, {
	valid: [
		'import { env } from "#/env"; const url = env.VITE_CONVEX_URL;',
		"const config = { env: 'prod' }; const current = config.env;"
	],
	invalid: [
		{
			code: "const url = process.env.VITE_CONVEX_URL;",
			errors: [{ messageId: "directEnv" }]
		},
		{
			code: "const url = import.meta.env.VITE_CONVEX_URL;",
			errors: [{ messageId: "directEnv" }]
		}
	]
});
