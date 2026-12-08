import { defineRule } from "@oxlint/plugins";
import type { ESTree } from "@oxlint/plugins";
import { isJsxMarkup, unwrapJsxExpression } from "../shared/jsx-expressions.ts";

function countConditionalChildren(markup: ESTree.JSXElement | ESTree.JSXFragment): number {
	return markup.children.reduce((count, child) => {
		if (isJsxMarkup(child)) return count + countConditionalChildren(child);
		if (child.type === "JSXExpressionContainer" && child.expression.type !== "JSXEmptyExpression") {
			return count + countConditionalMarkup(child.expression);
		}

		return count;
	}, 0);
}

function countConditionalMarkup(expression: ESTree.Expression): number {
	const node = unwrapJsxExpression(expression);
	if (isJsxMarkup(node)) return countConditionalChildren(node);

	if (node.type === "ConditionalExpression") {
		const arms = [node.consequent, node.alternate].map(unwrapJsxExpression).filter(isJsxMarkup);
		if (arms.length === 0) return 0;

		return 1 + arms.reduce((count, arm) => count + countConditionalChildren(arm), 0);
	}

	if (node.type === "LogicalExpression" && node.operator === "&&") {
		const right = unwrapJsxExpression(node.right);
		if (isJsxMarkup(right)) return 1 + countConditionalChildren(right);

		return countConditionalMarkup(right);
	}

	return 0;
}

export const noStackedJsxTernaryRule = defineRule({
	meta: {
		type: "suggestion",
		docs: {
			description: "Disallow a JSX ternary arm with multiple conditional children."
		},
		messages: {
			useSeparateBranch:
				"This ternary arm contains multiple render decisions. Give the arm its own render branch."
		}
	},
	createOnce(context) {
		return {
			ConditionalExpression(node) {
				const arms = [node.consequent, node.alternate].map(unwrapJsxExpression).filter(isJsxMarkup);
				if (arms.some((arm) => countConditionalChildren(arm) >= 2)) {
					context.report({ node, messageId: "useSeparateBranch" });
				}
			}
		};
	}
});
