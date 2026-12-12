import path from "node:path";
import * as ts from "typescript/unstable/ast";
import {
	API,
	TypeFlags,
	type Checker,
	type Type,
	type UnionOrIntersectionType
} from "typescript/unstable/sync";

function isUnionOrIntersection(type: Type): type is UnionOrIntersectionType {
	return (type.flags & TypeFlags.UnionOrIntersection) !== 0;
}

function canRenderFalsyNumber(type: Type | undefined, checker: Checker): boolean {
	if (type === undefined) return false;

	if ((type.flags & (TypeFlags.Number | TypeFlags.BigInt | TypeFlags.Enum)) !== 0) return true;

	if ((type.flags & (TypeFlags.NumberLiteral | TypeFlags.BigIntLiteral)) !== 0 && "value" in type) {
		return type.value === 0 || type.value === "0";
	}

	if (isUnionOrIntersection(type)) {
		return type.getTypes().some((part) => canRenderFalsyNumber(part, checker));
	}

	if ((type.flags & TypeFlags.TypeParameter) !== 0) {
		return canRenderFalsyNumber(checker.getConstraintOfTypeParameter(type), checker);
	}

	return false;
}

function collectRenderedGuards(expression: ts.Expression, guards: ts.Expression[]) {
	const node = ts.skipOuterExpressions(expression);

	if (ts.isConditionalExpression(node)) {
		collectRenderedGuards(node.whenTrue, guards);
		collectRenderedGuards(node.whenFalse, guards);

		return;
	}

	if (!ts.isBinaryExpression(node)) return;

	const operator = node.operatorToken.kind;

	if (operator === ts.SyntaxKind.AmpersandAmpersandToken) {
		guards.push(node.left);
		collectRenderedGuards(node.right, guards);
	} else if (operator === ts.SyntaxKind.QuestionQuestionToken) {
		collectRenderedGuards(node.left, guards);
		collectRenderedGuards(node.right, guards);
	} else if (operator === ts.SyntaxKind.BarBarToken) {
		// A falsy value on the left is replaced by the fallback.
		collectRenderedGuards(node.right, guards);
	}
}

function findJsxGuards(source: ts.SourceFile): ts.Expression[] {
	const guards: ts.Expression[] = [];

	function visit(node: ts.Node) {
		if (
			ts.isJsxExpression(node) &&
			node.expression !== undefined &&
			(ts.isJsxElement(node.parent) || ts.isJsxFragment(node.parent))
		) {
			collectRenderedGuards(node.expression, guards);
		}

		node.forEachChild(visit);
	}

	visit(source);

	return guards;
}

function reportNumericGuards(source: ts.SourceFile, checker: Checker) {
	const guards = findJsxGuards(source);

	if (guards.length === 0) return;

	const types = checker.getTypeAtLocation(guards);

	for (const [index, guard] of guards.entries()) {
		if (!canRenderFalsyNumber(types[index], checker)) continue;

		const start = ts.getTokenPosOfNode(guard, source);
		const lines = source.text.slice(0, start).split("\n");
		const column = (lines.at(-1)?.length ?? 0) + 1;
		console.error(
			`${path.relative(root, source.fileName)}:${lines.length}:${column}: A numeric && guard can render zero or NaN. Use a boolean condition or a ternary with a null fallback. [no-numeric-jsx-guards]`
		);
		process.exitCode = 1;
	}
}

const root = process.cwd();

const config = path.join(root, "tsconfig.json");

const srcPrefix = path.join(root, "src") + path.sep;

const api = new API({ cwd: root });

try {
	const snapshot = api.updateSnapshot({ openProject: config });
	const project = snapshot.getProject(config);

	if (project === undefined) throw new Error("TSGo could not open the JSX lint project.");

	for (const file of project.rootFiles) {
		if (!file.startsWith(srcPrefix) || !file.endsWith(".tsx")) continue;

		const source = project.program.getSourceFile(file);

		if (source === undefined) throw new Error(`TSGo could not load ${file}.`);

		reportNumericGuards(source, project.checker);
	}
} finally {
	api.close();
}
