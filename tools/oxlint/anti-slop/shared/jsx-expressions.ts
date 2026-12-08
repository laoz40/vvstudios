import type { ESTree } from "@oxlint/plugins";

export function unwrapJsxExpression(expression: ESTree.Expression): ESTree.Expression {
	let node = expression;

	while (
		node.type === "ParenthesizedExpression" ||
		node.type === "TSAsExpression" ||
		node.type === "TSSatisfiesExpression" ||
		node.type === "TSTypeAssertion" ||
		node.type === "TSNonNullExpression"
	) {
		node = node.expression;
	}

	return node;
}

export function isJsxMarkup(node: ESTree.Node): node is ESTree.JSXElement | ESTree.JSXFragment {
	return node.type === "JSXElement" || node.type === "JSXFragment";
}
