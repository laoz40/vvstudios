import { defineRule } from "@oxlint/plugins";

const INDEX_FILE_PATTERN = /(?:^|\/)index\.tsx?$/;

const ROUTE_INDEX_PATTERN = /(?:^|\/)src\/routes\/.*\/index\.tsx?$/;

/** Reject barrel files (index.ts/tsx outside src/routes) and wildcard re-exports. */
export const noBarrelFilesRule = defineRule({
	meta: {
		type: "suggestion",
		docs: {
			description: "Disallow barrel files (index.ts/tsx outside routes) and export * re-exports."
		},
		schema: [],
		messages: {
			barrelFile:
				"Import directly from the defining module instead of creating a barrel file ({{filename}}).",
			exportAll:
				"Import directly from the defining module instead of re-exporting with `export *`."
		}
	},
	createOnce(context) {
		return {
			Program(node) {
				const normalized = context.filename.replaceAll("\\", "/");

				if (INDEX_FILE_PATTERN.test(normalized) && !ROUTE_INDEX_PATTERN.test(normalized)) {
					context.report({
						node,
						messageId: "barrelFile",
						data: { filename: normalized.split("/").at(-1) ?? "index.ts" }
					});
				}
			},
			ExportAllDeclaration(node) {
				context.report({ node, messageId: "exportAll" });
			}
		};
	}
});
