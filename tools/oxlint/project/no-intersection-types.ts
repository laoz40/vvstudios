import { defineRule } from "@oxlint/plugins";

/** Disallow TypeScript '&' intersection types in favor of interface extension or wrapping. */
export const noIntersectionTypesRule = defineRule({
	meta: {
		type: "suggestion",
		docs: {
			description: "Disallow TypeScript intersection types ('&')."
		},
		schema: [],
		messages: {
			noIntersection:
				"Avoid '&' intersection types. Build interfaces upward with 'interface B extends A', share a base interface across union branches, or wrap in a nested property instead of flattening."
		}
	},
	createOnce(context) {
		return {
			TSIntersectionType(node) {
				context.report({ node, messageId: "noIntersection" });
			}
		};
	}
});
