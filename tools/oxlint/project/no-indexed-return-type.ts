import { defineRule } from "@oxlint/plugins";

/** Disallow indexing into ReturnType<...> (e.g. ReturnType<typeof fn>["prop"]). */
export const noIndexedReturnTypeRule = defineRule({
	meta: {
		type: "suggestion",
		docs: {
			description: "Disallow indexing into ReturnType<...>."
		},
		schema: [],
		messages: {
			noIndexedReturnType:
				"Avoid indexing into ReturnType<...>. Export a named interface or type from the source function/hook instead."
		}
	},
	createOnce(context) {
		return {
			TSIndexedAccessType(node) {
				let current = node.objectType;

				while (current.type === "TSTypeReference" && current.typeName.type === "Identifier") {
					if (current.typeName.name === "ReturnType") {
						context.report({ node, messageId: "noIndexedReturnType" });

						return;
					}

					if (
						(current.typeName.name === "Awaited" || current.typeName.name === "NonNullable") &&
						current.typeArguments?.params.length === 1
					) {
						const [inner] = current.typeArguments.params;

						if (inner === undefined) {
							return;
						}

						current = inner;
						continue;
					}

					return;
				}
			}
		};
	}
});
