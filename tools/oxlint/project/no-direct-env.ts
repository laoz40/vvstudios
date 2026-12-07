import { defineRule } from "@oxlint/plugins";

/** Reject direct process.env and import.meta.env access so frontend code reads validated values from #/env. */
export const noDirectEnvRule = defineRule({
	meta: {
		type: "problem",
		docs: {
			description:
				"Disallow direct process.env and import.meta.env access outside the t3env module."
		},
		schema: [],
		messages: {
			directEnv:
				"Import validated environment variables from #/env instead of reading {{source}} directly."
		}
	},
	createOnce(context) {
		return {
			MemberExpression(node) {
				if (node.computed || node.property.type !== "Identifier" || node.property.name !== "env") {
					return;
				}

				if (node.object.type === "Identifier" && node.object.name === "process") {
					context.report({ node, messageId: "directEnv", data: { source: "process.env" } });

					return;
				}

				if (
					node.object.type === "MetaProperty" &&
					node.object.meta.name === "import" &&
					node.object.property.name === "meta"
				) {
					context.report({ node, messageId: "directEnv", data: { source: "import.meta.env" } });
				}
			}
		};
	}
});
