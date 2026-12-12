import { defineRule } from "@oxlint/plugins";
import type { ESTree } from "@oxlint/plugins";
import { unwrapJsxExpression } from "../shared/jsx-expressions.ts";
import { isReactDomEventProp } from "../shared/react-dom-event-props.ts";

function unwrapAction(expression: ESTree.Expression): ESTree.Expression {
	const node = unwrapJsxExpression(expression);

	if (
		node.type === "AwaitExpression" ||
		(node.type === "UnaryExpression" && node.operator === "void")
	) {
		return unwrapAction(node.argument);
	}

	return node;
}

function performsAction(expression: ESTree.Expression): boolean {
	const node = unwrapAction(expression);

	switch (node.type) {
		case "CallExpression":
		case "NewExpression":
		case "AssignmentExpression":
		case "UpdateExpression":
			return true;
		case "ChainExpression":
			return node.expression.type === "CallExpression";
		case "ConditionalExpression":
			return performsAction(node.consequent) || performsAction(node.alternate);
		case "LogicalExpression":
			return performsAction(node.left) || performsAction(node.right);
		case "SequenceExpression":
			return node.expressions.some(performsAction);
		default:
			return false;
	}
}

function conditionallyPerformsAction(expression: ESTree.Expression): boolean {
	const node = unwrapAction(expression);

	if (node.type === "ConditionalExpression") {
		return performsAction(node.consequent) || performsAction(node.alternate);
	}

	if (node.type === "LogicalExpression") {
		return conditionallyPerformsAction(node.left) || performsAction(node.right);
	}

	return node.type === "SequenceExpression" && node.expressions.some(conditionallyPerformsAction);
}

function isFunction(node: ESTree.Node): node is ESTree.ArrowFunctionExpression | ESTree.Function {
	return (
		node.type === "ArrowFunctionExpression" ||
		node.type === "FunctionExpression" ||
		node.type === "FunctionDeclaration"
	);
}

export const noBranchingInlineEventHandlerRule = defineRule({
	meta: {
		type: "suggestion",
		docs: {
			description: "Move branching React DOM event handlers out of JSX."
		},
		messages: {
			extractHandler: "Move the branching logic into a handler function and pass it to this event prop."
		}
	},
	createOnce(context) {
		const inlineHandlers = new WeakSet<ESTree.Node>();

		function reportBranch(node: ESTree.Node) {
			let owner = node.parent;

			while (owner !== null && !isFunction(owner)) {
				owner = owner.parent;
			}

			if (owner !== null && inlineHandlers.delete(owner)) {
				context.report({ node: owner, messageId: "extractHandler" });
			}
		}

		return {
			JSXAttribute(prop) {
				if (!isReactDomEventProp(prop)) return;

				const { value } = prop;
				if (value?.type !== "JSXExpressionContainer" || value.expression.type === "JSXEmptyExpression") {
					return;
				}

				const handler = unwrapJsxExpression(value.expression);
				if (!isFunction(handler) || handler.body === null) return;

				if (handler.body.type === "BlockStatement") {
					inlineHandlers.add(handler);
				} else if (conditionallyPerformsAction(handler.body)) {
					context.report({ node: handler, messageId: "extractHandler" });
				}
			},
			IfStatement: reportBranch,
			SwitchStatement: reportBranch,
			ExpressionStatement(node) {
				if (conditionallyPerformsAction(node.expression)) reportBranch(node);
			},
			ReturnStatement(node) {
				if (node.argument !== null && conditionallyPerformsAction(node.argument)) {
					reportBranch(node);
				}
			}
		};
	}
});
