import { defineRule } from "@oxlint/plugins";

const BANNED_EFFECT_HOOKS = new Set(["useEffect", "useLayoutEffect"]);

function getBannedHookName(name: string): "useEffect" | "useLayoutEffect" | null {
	if (name === "useEffect" || name === "useLayoutEffect") {
		return name;
	}

	return null;
}

/** Disallow direct useEffect and useLayoutEffect usage outside the useMountEffect escape hatch. */
export const noUseEffectRule = defineRule({
	meta: {
		type: "problem",
		docs: {
			description: "Disallow direct useEffect and useLayoutEffect imports and calls."
		},
		schema: [],
		messages: {
			bannedHook:
				"Avoid {{hook}}. Derive state inline, run side effects in event handlers, use TanStack Query / useSyncExternalStore / React 19 ref cleanups, reset with key, or use useMountEffect from #/lib/use-mount-effect."
		}
	},
	createOnce(context) {
		return {
			ImportDeclaration(node) {
				if (node.source.value !== "react") {
					return;
				}

				for (const specifier of node.specifiers) {
					if (specifier.type !== "ImportSpecifier") {
						continue;
					}

					const importedName =
						specifier.imported.type === "Identifier"
							? specifier.imported.name
							: specifier.imported.value;

					const hook = getBannedHookName(importedName);

					if (hook !== null) {
						context.report({ node: specifier, messageId: "bannedHook", data: { hook } });
					}
				}
			},
			CallExpression(node) {
				if (node.callee.type === "Identifier" && BANNED_EFFECT_HOOKS.has(node.callee.name)) {
					context.report({
						node: node.callee,
						messageId: "bannedHook",
						data: { hook: node.callee.name }
					});

					return;
				}

				if (
					node.callee.type === "MemberExpression" &&
					!node.callee.computed &&
					node.callee.property.type === "Identifier" &&
					BANNED_EFFECT_HOOKS.has(node.callee.property.name)
				) {
					context.report({
						node: node.callee.property,
						messageId: "bannedHook",
						data: { hook: node.callee.property.name }
					});
				}
			}
		};
	}
});
