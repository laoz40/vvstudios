/**
 * Banned effect hooks lint rule.
 *
 * Valid usage
 * Allows other React hooks, useMountEffect, and unrelated functions.
 *
 * Invalid usage
 * Rejects direct useEffect and useLayoutEffect imports, aliased imports, direct calls, and namespace calls.
 */
import { RuleTester } from "oxlint/plugins-dev";

import { noUseEffectRule } from "./no-use-effect.ts";

const tester = new RuleTester({ languageOptions: { parserOptions: { lang: "ts" } } });

tester.run("project/no-use-effect", noUseEffectRule, {
	valid: [
		'import { useState, useSyncExternalStore } from "react"; const [x, setX] = useState(0);',
		'import { useMountEffect } from "#/lib/use-mount-effect"; useMountEffect(() => {});',
		'import { useEffect } from "other-lib";'
	],
	invalid: [
		{
			code: 'import { useEffect } from "react";',
			errors: [{ messageId: "bannedHook" }]
		},
		{
			code: 'import { useEffect as fx } from "react"; fx(() => {}, []);',
			errors: [{ messageId: "bannedHook" }]
		},
		{
			code: 'import { useLayoutEffect } from "react";',
			errors: [{ messageId: "bannedHook" }]
		},
		{
			code: "useEffect(() => {}, []);",
			errors: [{ messageId: "bannedHook" }]
		},
		{
			code: "useLayoutEffect(() => {}, []);",
			errors: [{ messageId: "bannedHook" }]
		},
		{
			code: 'import * as React from "react"; React.useEffect(() => {}, []);',
			errors: [{ messageId: "bannedHook" }]
		},
		{
			code: 'import * as React from "react"; React.useLayoutEffect(() => {}, []);',
			errors: [{ messageId: "bannedHook" }]
		}
	]
});
