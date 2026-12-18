import path from "node:path";
import { defineRule } from "@oxlint/plugins";
import type { ESTree } from "@oxlint/plugins";
import {
	CONVEX_BOUNDARY_LIB_PATHS,
	isConvexBoundaryLibImport,
	isConvexLibFile,
	isConvexLibImport,
	isConvexServiceFile
} from "../convex-layers/shared/paths.ts";

type FunctionNode = ESTree.Function | ESTree.ArrowFunctionExpression;

function getNamedHelperIdentifier(node: FunctionNode): ESTree.BindingIdentifier | null {
	if (node.type === "FunctionDeclaration") {
		return node.id;
	}

	const declarator = node.parent;

	if (
		declarator.type === "VariableDeclarator" &&
		declarator.id.type === "Identifier" &&
		declarator.parent.type === "VariableDeclaration" &&
		declarator.parent.kind === "const"
	) {
		return declarator.id;
	}

	return null;
}

function getReturnedCall(node: FunctionNode): ESTree.CallExpression | null {
	if (node.body === null) {
		return null;
	}

	if (node.body.type !== "BlockStatement") {
		return node.body.type === "CallExpression" ? node.body : null;
	}

	if (node.body.body.length !== 1) {
		return null;
	}

	const [statement] = node.body.body;

	if (statement?.type !== "ReturnStatement" || statement.argument?.type !== "CallExpression") {
		return null;
	}

	return statement.argument;
}

function hasConstrainedTypeParameters(node: FunctionNode): boolean {
	const params = node.typeParameters?.params;

	if (params === undefined) {
		return false;
	}

	return params.some((param) => param.constraint !== null || param.default !== null);
}

function hasTypePredicateReturn(node: FunctionNode): boolean {
	return node.returnType?.typeAnnotation.type === "TSTypePredicate";
}

function hasMatchingParameterAndArgument(
	param: ESTree.ParamPattern,
	argument: ESTree.Expression | ESTree.SpreadElement
): boolean {
	if (param.type === "Identifier" && param.name !== "this") {
		return argument.type === "Identifier" && argument.name === param.name;
	}

	if (param.type === "RestElement" && param.argument.type === "Identifier") {
		return (
			argument.type === "SpreadElement" &&
			argument.argument.type === "Identifier" &&
			argument.argument.name === param.argument.name
		);
	}

	return false;
}

function forwardsAllArgumentsInOrder(
	params: readonly ESTree.ParamPattern[],
	args: readonly (ESTree.Expression | ESTree.SpreadElement)[]
): boolean {
	if (params.length !== args.length) {
		return false;
	}

	return params.every((param, index) => {
		const argument = args[index];

		return argument !== undefined && hasMatchingParameterAndArgument(param, argument);
	});
}

function getForwardedCalleeName(
	call: ESTree.CallExpression,
	helperName: string,
	params: readonly ESTree.ParamPattern[]
): string | null {
	if (call.optional || (call.typeArguments?.params.length ?? 0) > 0) {
		return null;
	}

	if (call.callee.type !== "Identifier") {
		return null;
	}

	const calleeName = call.callee.name;

	if (calleeName === helperName) {
		return null;
	}

	const shadowsParameter = params.some(
		(param) =>
			(param.type === "Identifier" && param.name === calleeName) ||
			(param.type === "RestElement" &&
				param.argument.type === "Identifier" &&
				param.argument.name === calleeName)
	);

	return shadowsParameter ? null : calleeName;
}

function hasTypeAnnotationOnDeclarator(node: FunctionNode): boolean {
	return (
		node.parent.type === "VariableDeclarator" &&
		node.parent.id.type === "Identifier" &&
		node.parent.id.typeAnnotation !== null
	);
}

function hasOverloadSignature(node: FunctionNode): boolean {
	if (node.type !== "FunctionDeclaration" || node.id === null) {
		return false;
	}

	const container =
		node.parent.type === "ExportNamedDeclaration" ||
		node.parent.type === "ExportDefaultDeclaration"
			? node.parent.parent
			: node.parent;

	if (
		container.type !== "Program" &&
		container.type !== "BlockStatement" &&
		container.type !== "TSModuleBlock"
	) {
		return false;
	}

	const helperName = node.id.name;

	return container.body.some((statement) => {
		const declaration =
			statement.type === "ExportNamedDeclaration" ||
			statement.type === "ExportDefaultDeclaration"
				? statement.declaration
				: statement;

		return (
			declaration?.type === "TSDeclareFunction" &&
			declaration.id?.type === "Identifier" &&
			declaration.id.name === helperName
		);
	});
}

function isDomainLibImportSource(source: string, filename: string): boolean {
	if (isConvexLibImport(source)) {
		return !isConvexBoundaryLibImport(source);
	}

	if (!source.startsWith(".")) {
		return false;
	}

	const normalizedFilename = filename.replaceAll("\\", "/");
	const resolved = path.posix.resolve(path.posix.dirname(normalizedFilename), source);

	if (!isConvexLibFile(resolved)) {
		return false;
	}

	const convexIndex = resolved.lastIndexOf("/convex/");

	if (convexIndex === -1) {
		return true;
	}

	const convexRelative = resolved.slice(convexIndex + 1);
	const withExtension = convexRelative.endsWith(".ts") ? convexRelative : `${convexRelative}.ts`;

	return !CONVEX_BOUNDARY_LIB_PATHS.has(withExtension);
}

function addLibImportedBindings(
	statement: ESTree.ImportDeclaration,
	filename: string,
	libImportedBindings: Set<string>
): void {
	if (statement.importKind === "type" || !isDomainLibImportSource(statement.source.value, filename)) {
		return;
	}

	for (const specifier of statement.specifiers) {
		if (specifier.type === "ImportSpecifier" && specifier.importKind !== "type") {
			libImportedBindings.add(specifier.local.name);
		} else if (specifier.type === "ImportDefaultSpecifier") {
			libImportedBindings.add(specifier.local.name);
		}
	}
}

function addExportedLocalNames(
	statement: ESTree.ExportNamedDeclaration,
	exportedLocalNames: Set<string>
): void {
	if (statement.exportKind === "type" || statement.source !== null || statement.declaration !== null) {
		return;
	}

	for (const specifier of statement.specifiers) {
		if (specifier.exportKind !== "type" && specifier.local.type === "Identifier") {
			exportedLocalNames.add(specifier.local.name);
		}
	}
}

function collectProgramServiceContext(program: ESTree.Program, filename: string) {
	const libImportedBindings = new Set<string>();
	const exportedLocalNames = new Set<string>();

	for (const statement of program.body) {
		if (statement.type === "ImportDeclaration") {
			addLibImportedBindings(statement, filename, libImportedBindings);
		} else if (statement.type === "ExportNamedDeclaration") {
			addExportedLocalNames(statement, exportedLocalNames);
		} else if (
			statement.type === "ExportDefaultDeclaration" &&
			statement.declaration.type === "Identifier"
		) {
			exportedLocalNames.add(statement.declaration.name);
		}
	}

	return { libImportedBindings, exportedLocalNames };
}

function isTopLevelExportedFunction(
	node: FunctionNode,
	exportedLocalNames: ReadonlySet<string>
): boolean {
	if (node.type === "FunctionDeclaration") {
		if (
			node.parent.type === "ExportNamedDeclaration" ||
			node.parent.type === "ExportDefaultDeclaration"
		) {
			return true;
		}

		return (
			node.parent.type === "Program" && node.id !== null && exportedLocalNames.has(node.id.name)
		);
	}

	const declarator = node.parent;

	if (
		declarator.type !== "VariableDeclarator" ||
		declarator.id.type !== "Identifier" ||
		declarator.parent.type !== "VariableDeclaration"
	) {
		return false;
	}

	const declaration = declarator.parent;

	if (declaration.parent.type === "ExportNamedDeclaration") {
		return true;
	}

	return declaration.parent.type === "Program" && exportedLocalNames.has(declarator.id.name);
}

/**
 * Report named synchronous helper functions whose sole body is calling another function identifier
 * with the exact same arguments in the same order and returning the result unchanged.
 *
 * Intentionally skips:
 * - async and generator functions (different return wrapping / control protocol)
 * - member-call callees such as obj.method(a) (preserves `this` binding)
 * - optional calls, `new` expressions, and explicit call type arguments (`fn<T>(a)`)
 * - default values, destructuring, `this` parameters, and type-predicate returns
 * - functions with constrained/defaulted generic parameters or overload signatures
 * - void-returning functions that omit `return` (they discard the callee's return value)
 * - anonymous callbacks and object/class methods
 * - calls with type assertions (`as`, `satisfies`, `!`) or extra argument wrapping
 * - top-level exported Convex service functions that forward directly to a domain `lib/` import,
 *   which are validated cross-file by `tools/checks/convex-layers.ts` so real unique
 *   handler-facing service boundaries stay allowed while service-only, unused, and duplicate
 *   service wrappers still fail lint
 */
export const noForwardingWrapperRule = defineRule({
	meta: {
		type: "problem",
		docs: {
			description:
				"Disallow named helper functions that only forward their arguments unchanged to another function."
		},
		schema: [],
		messages: {
			forwardingWrapper:
				"Helper '{{name}}' only forwards its arguments unchanged to '{{target}}'. Call '{{target}}' directly instead."
		}
	},
	create(context) {
		const inConvexService = isConvexServiceFile(context.filename);
		let libImportedBindings = new Set<string>();
		let exportedLocalNames = new Set<string>();

		function checkFunction(node: FunctionNode) {
			if (node.async || node.generator) {
				return;
			}

			const helperId = getNamedHelperIdentifier(node);

			if (helperId === null) {
				return;
			}

			if (
				hasConstrainedTypeParameters(node) ||
				hasTypePredicateReturn(node) ||
				hasTypeAnnotationOnDeclarator(node) ||
				hasOverloadSignature(node)
			) {
				return;
			}

			const call = getReturnedCall(node);

			if (call === null) {
				return;
			}

			const target = getForwardedCalleeName(call, helperId.name, node.params);

			if (target === null || !forwardsAllArgumentsInOrder(node.params, call.arguments)) {
				return;
			}

			if (
				inConvexService &&
				isTopLevelExportedFunction(node, exportedLocalNames) &&
				libImportedBindings.has(target)
			) {
				return;
			}

			context.report({
				node: helperId,
				messageId: "forwardingWrapper",
				data: { name: helperId.name, target }
			});
		}

		return {
			Program(node: ESTree.Program) {
				if (!inConvexService) {
					return;
				}

				const collected = collectProgramServiceContext(node, context.filename);
				libImportedBindings = collected.libImportedBindings;
				exportedLocalNames = collected.exportedLocalNames;
			},
			FunctionDeclaration: checkFunction,
			ArrowFunctionExpression: checkFunction,
			FunctionExpression: checkFunction
		};
	}
});
