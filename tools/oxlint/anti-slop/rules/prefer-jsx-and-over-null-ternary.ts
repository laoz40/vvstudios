import { defineRule } from "@oxlint/plugins";
import type { ESTree } from "@oxlint/plugins";
import { isJsxMarkup, unwrapJsxExpression } from "../shared/jsx-expressions.ts";

const BOOLEAN_BINARY_OPERATORS = new Set([
	"==",
	"!=",
	"===",
	"!==",
	"<",
	"<=",
	">",
	">=",
	"in",
	"instanceof"
]);

const ELEMENTS_WITH_SPECIAL_CHILDREN = new Set([
	"area",
	"base",
	"br",
	"col",
	"embed",
	"hr",
	"img",
	"input",
	"link",
	"meta",
	"param",
	"script",
	"source",
	"style",
	"textarea",
	"track",
	"wbr"
]);

function isOrdinaryMarkup(node: ESTree.Node): boolean {
	if (node.type === "JSXFragment") return true;
	if (node.type !== "JSXElement") return false;

	const { name, attributes } = node.openingElement;

	return (
		name.type === "JSXIdentifier" &&
		/^[a-z][a-zA-Z0-9]*$/.test(name.name) &&
		!ELEMENTS_WITH_SPECIAL_CHILDREN.has(name.name) &&
		!attributes.some(
			(attribute) =>
				attribute.type === "JSXSpreadAttribute" ||
				(attribute.name.type === "JSXIdentifier" &&
					(attribute.name.name === "dangerouslySetInnerHTML" || attribute.name.name === "is"))
		)
	);
}

function isBooleanExpression(expression: ESTree.Expression): boolean {
	const node = unwrapJsxExpression(expression);

	switch (node.type) {
		case "BinaryExpression":
			return BOOLEAN_BINARY_OPERATORS.has(node.operator);
		case "UnaryExpression":
			return node.operator === "!";
		case "LogicalExpression":
			return isBooleanExpression(node.left) && isBooleanExpression(node.right);
		case "Literal":
			return typeof node.value === "boolean";
		default:
			return false;
	}
}

export const preferJsxAndOverNullTernaryRule = defineRule({
	meta: {
		type: "suggestion",
		docs: {
			description: "Prefer && for a JSX child guarded by a boolean with a null fallback."
		},
		messages: {
			useAnd: "Use a boolean && guard here. Preserve the condition under which the JSX renders."
		}
	},
	createOnce(context) {
		return {
			JSXExpressionContainer({ expression, parent }) {
				if (expression.type === "JSXEmptyExpression" || !isOrdinaryMarkup(parent)) return;

				const node = unwrapJsxExpression(expression);
				if (node.type !== "ConditionalExpression" || !isBooleanExpression(node.test)) return;

				const consequent = unwrapJsxExpression(node.consequent);
				const alternate = unwrapJsxExpression(node.alternate);
				if (
					(isJsxMarkup(consequent) && alternate.type === "Literal" && alternate.value === null) ||
					(isJsxMarkup(alternate) && consequent.type === "Literal" && consequent.value === null)
				) {
					context.report({ node, messageId: "useAnd" });
				}
			}
		};
	}
});
