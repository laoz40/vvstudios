import path from "node:path";
import * as ts from "typescript/unstable/ast";
import { type ModuleGraph, type Origin } from "./module-graph.ts";
import {
	CONVEX_BOUNDARY_LIB_PATHS,
	isConvexHandlerFile,
	isConvexLibFile,
	isConvexServiceFile
} from "./paths.ts";

type FunctionLikeNode = ts.FunctionDeclaration | ts.ArrowFunction | ts.FunctionExpression;

interface ServiceForwardingWrapper {
	file: string;
	relative: string;
	declarationName: string;
	lookupKeys: string[];
	targetName: string;
	node: ts.Node;
	source: ts.SourceFile;
	libOrigins: Origin[];
}

export function isConvexCheckHandler(
	graph: ModuleGraph,
	file: string,
	relative: string
): boolean {
	return (
		!isConvexLibFile(file) &&
		!isConvexServiceFile(file) &&
		relative !== "convex/devSeed.ts" &&
		(isConvexHandlerFile(file) || graph.isEndpoint(file))
	);
}

function formatLineColumn(source: ts.SourceFile, node: ts.Node): { line: number; column: number } {
	const before = source.text.slice(0, ts.skipTrivia(source.text, node.pos)).split("\n");

	return {
		line: before.length,
		column: (before.at(-1)?.length ?? 0) + 1
	};
}

function hasModifier(
	modifiers: ts.NodeArray<ts.ModifierLike> | undefined,
	kind: ts.SyntaxKind
): boolean {
	if (!modifiers) {
		return false;
	}

	return [...modifiers].some((modifier) => modifier.kind === kind);
}

function isExportedStatement(statement: ts.FunctionDeclaration | ts.VariableStatement): boolean {
	return hasModifier(statement.modifiers, ts.SyntaxKind.ExportKeyword);
}

function isDefaultExportedStatement(
	statement: ts.FunctionDeclaration | ts.VariableStatement
): boolean {
	return hasModifier(statement.modifiers, ts.SyntaxKind.DefaultKeyword);
}

function isAsyncFunction(node: FunctionLikeNode): boolean {
	return hasModifier(node.modifiers, ts.SyntaxKind.AsyncKeyword);
}

function hasConstrainedTypeParameters(node: FunctionLikeNode): boolean {
	if (!node.typeParameters) {
		return false;
	}

	return [...node.typeParameters].some(
		(param) => param.constraint !== undefined || param.defaultType !== undefined
	);
}

function hasTypePredicateReturn(node: FunctionLikeNode): boolean {
	return node.type?.kind === ts.SyntaxKind.TypePredicate;
}

function hasOverloadSignature(source: ts.SourceFile, helperName: string): boolean {
	return [...source.statements].some(
		(statement) =>
			ts.isFunctionDeclaration(statement) &&
			statement.body === undefined &&
			statement.name?.text === helperName
	);
}

function getReturnedCall(node: FunctionLikeNode): ts.CallExpression | null {
	if (!node.body) {
		return null;
	}

	if (!ts.isBlock(node.body)) {
		return ts.isCallExpression(node.body) ? node.body : null;
	}

	if (node.body.statements.length !== 1) {
		return null;
	}

	const [statement] = node.body.statements;

	if (!statement || !ts.isReturnStatement(statement) || !statement.expression) {
		return null;
	}

	return ts.isCallExpression(statement.expression) ? statement.expression : null;
}

function hasMatchingParameterAndArgument(
	param: ts.ParameterDeclaration,
	argument: ts.Expression
): boolean {
	if (param.initializer !== undefined || !ts.isIdentifier(param.name)) {
		return false;
	}

	if (param.name.text === "this") {
		return false;
	}

	if (param.dotDotDotToken !== undefined) {
		return (
			ts.isSpreadElement(argument) &&
			ts.isIdentifier(argument.expression) &&
			argument.expression.text === param.name.text
		);
	}

	return ts.isIdentifier(argument) && argument.text === param.name.text;
}

function forwardsAllArgumentsInOrder(
	params: readonly ts.ParameterDeclaration[],
	args: readonly ts.Expression[]
): boolean {
	if (params.length !== args.length) {
		return false;
	}

	return params.every((param, index) => {
		const argument = args[index];

		return argument !== undefined && hasMatchingParameterAndArgument(param, argument);
	});
}

function getForwardedCallee(
	call: ts.CallExpression,
	helperName: string,
	params: readonly ts.ParameterDeclaration[]
): ts.Identifier | null {
	if (call.questionDotToken !== undefined || (call.typeArguments?.length ?? 0) > 0) {
		return null;
	}

	if (!ts.isIdentifier(call.expression)) {
		return null;
	}

	const calleeName = call.expression.text;

	if (calleeName === helperName) {
		return null;
	}

	const shadowsParameter = params.some(
		(param) => ts.isIdentifier(param.name) && param.name.text === calleeName
	);

	return shadowsParameter ? null : call.expression;
}

function collectExportedLocalInfo(source: ts.SourceFile): {
	exportedLocalNames: Set<string>;
	defaultExportedLocalNames: Set<string>;
} {
	const exportedLocalNames = new Set<string>();
	const defaultExportedLocalNames = new Set<string>();

	for (const statement of source.statements) {
		if (
			ts.isExportDeclaration(statement) &&
			!statement.isTypeOnly &&
			!statement.moduleSpecifier &&
			statement.exportClause &&
			ts.isNamedExports(statement.exportClause)
		) {
			for (const element of statement.exportClause.elements) {
				if (element.isTypeOnly) continue;
				const local = element.propertyName ?? element.name;
				exportedLocalNames.add(local.text);
				if (element.name.text === "default") {
					defaultExportedLocalNames.add(local.text);
				}
			}
		} else if (ts.isExportAssignment(statement) && ts.isIdentifier(statement.expression)) {
			exportedLocalNames.add(statement.expression.text);
			defaultExportedLocalNames.add(statement.expression.text);
		}
	}

	return { exportedLocalNames, defaultExportedLocalNames };
}

function isInTypePosition(node: ts.Node): boolean {
	for (let current: ts.Node | undefined = node; current; current = current.parent) {
		if (
			ts.isTypeNode(current) ||
			ts.isTypeAliasDeclaration(current) ||
			ts.isInterfaceDeclaration(current) ||
			ts.isTypeParameterDeclaration(current)
		) {
			return true;
		}
	}

	return false;
}

function isNonValueIdentifier(node: ts.Identifier): boolean {
	const parent = node.parent;

	if (
		ts.isImportSpecifier(parent) ||
		ts.isImportClause(parent) ||
		ts.isNamespaceImport(parent) ||
		ts.isExportSpecifier(parent) ||
		ts.isVariableDeclaration(parent) ||
		ts.isFunctionDeclaration(parent) ||
		ts.isParameterDeclaration(parent) ||
		ts.isBindingElement(parent) ||
		ts.isMethodDeclaration(parent) ||
		ts.isPropertyDeclaration(parent) ||
		ts.isPropertyAssignment(parent) ||
		ts.isPropertyAccessExpression(parent)
	) {
		return parent.name === node;
	}

	if (ts.isLabeledStatement(parent) || ts.isBreakStatement(parent) || ts.isContinueStatement(parent)) {
		return parent.label === node;
	}

	return false;
}

function collectHandlerUsedServiceOrigins(
	graph: ModuleGraph,
	source: ts.SourceFile,
	used: Set<string>
): void {
	const directServiceImportNames = new Set<string>();
	const namespaceServiceImportNames = new Set<string>();

	const recordOrigins = (origins: Origin[]) => {
		for (const origin of origins) {
			if (origin.name === "*") {
				for (const exported of graph.exports(origin.file)) {
					if (isConvexServiceFile(exported.file)) {
						used.add(`${exported.file}\0${exported.name}`);
					}
				}
			} else if (isConvexServiceFile(origin.file)) {
				used.add(`${origin.file}\0${origin.name}`);
			}
		}
	};

	for (const statement of source.statements) {
		if (ts.isExportDeclaration(statement) && !statement.isTypeOnly) {
			if (statement.exportClause && ts.isNamedExports(statement.exportClause)) {
				for (const element of statement.exportClause.elements) {
					if (element.isTypeOnly) continue;
					recordOrigins(graph.origins(element.name));
				}
			} else if (statement.moduleSpecifier && ts.isStringLiteral(statement.moduleSpecifier)) {
				const resolved = graph.resolve(statement.moduleSpecifier.text, source.fileName);
				if (resolved) {
					recordOrigins(graph.exports(resolved));
				}
			}

			continue;
		}

		if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier)) {
			continue;
		}

		if (statement.importClause?.phaseModifier === ts.SyntaxKind.TypeKeyword) {
			continue;
		}

		const clause = statement.importClause;

		if (clause?.name) {
			const hasServiceOrigin = graph.origins(clause.name).some((o) => isConvexServiceFile(o.file));
			if (hasServiceOrigin) directServiceImportNames.add(clause.name.text);
		}

		const bindings = clause?.namedBindings;

		if (!bindings) continue;

		if (ts.isNamespaceImport(bindings)) {
			const resolved = graph.resolve(statement.moduleSpecifier.text, source.fileName);
			const exposesService =
				resolved !== undefined &&
				(isConvexServiceFile(resolved) ||
					graph.exports(resolved).some((o) => isConvexServiceFile(o.file)));
			if (exposesService) namespaceServiceImportNames.add(bindings.name.text);
		} else if (ts.isNamedImports(bindings)) {
			for (const element of bindings.elements) {
				if (element.isTypeOnly) continue;
				const hasServiceOrigin = graph
					.origins(element.name)
					.some((o) => isConvexServiceFile(o.file));
				if (hasServiceOrigin) directServiceImportNames.add(element.name.text);
			}
		}
	}

	if (directServiceImportNames.size === 0 && namespaceServiceImportNames.size === 0) {
		return;
	}

	const visit = (node: ts.Node) => {
		if (ts.isImportDeclaration(node) || isInTypePosition(node)) {
			return;
		}

		if (
			(ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node)) &&
			ts.isIdentifier(node.expression) &&
			namespaceServiceImportNames.has(node.expression.text)
		) {
			const accessOrigins = graph.origins(node);
			recordOrigins(accessOrigins.length > 0 ? accessOrigins : graph.origins(node.expression));

			return;
		}

		if (
			ts.isVariableDeclaration(node) &&
			ts.isObjectBindingPattern(node.name) &&
			node.initializer &&
			ts.isIdentifier(node.initializer) &&
			namespaceServiceImportNames.has(node.initializer.text)
		) {
			for (const element of node.name.elements) {
				recordOrigins(graph.origins(element));
			}

			return;
		}

		if (ts.isIdentifier(node) && !isNonValueIdentifier(node)) {
			if (directServiceImportNames.has(node.text) || namespaceServiceImportNames.has(node.text)) {
				recordOrigins(graph.origins(node));
			}

			return;
		}

		node.forEachChild(visit);
	};

	visit(source);
}

function collectExportedServiceWrappers(
	graph: ModuleGraph,
	root: string,
	file: string,
	source: ts.SourceFile
): ServiceForwardingWrapper[] {
	const wrappers: ServiceForwardingWrapper[] = [];
	const relative = path.relative(root, file).replaceAll("\\", "/");
	const { exportedLocalNames, defaultExportedLocalNames } = collectExportedLocalInfo(source);

	const inspectCandidate = (
		fn: FunctionLikeNode,
		nameNode: ts.Identifier,
		isExported: boolean,
		isDefaultExport: boolean,
		hasDeclaratorTypeAnnotation: boolean
	) => {
		if (!isExported) return;
		if (isAsyncFunction(fn) || fn.asteriskToken !== undefined) return;
		if (
			hasConstrainedTypeParameters(fn) ||
			hasTypePredicateReturn(fn) ||
			hasDeclaratorTypeAnnotation
		) {
			return;
		}

		if (ts.isFunctionDeclaration(fn) && hasOverloadSignature(source, nameNode.text)) {
			return;
		}

		const call = getReturnedCall(fn);
		if (!call) return;

		const params = [...fn.parameters];
		const args = [...call.arguments];
		const callee = getForwardedCallee(call, nameNode.text, params);
		if (!callee || !forwardsAllArgumentsInOrder(params, args)) return;

		const libOrigins = graph.origins(callee).filter((origin) => {
			if (!isConvexLibFile(origin.file)) return false;
			const originRelative = path.relative(root, origin.file).replaceAll("\\", "/");

			return !CONVEX_BOUNDARY_LIB_PATHS.has(originRelative);
		});

		if (libOrigins.length === 0) return;

		const lookupKeys = new Set<string>([`${file}\0${nameNode.text}`]);

		for (const origin of graph.origins(nameNode)) {
			if (origin.file === file) {
				lookupKeys.add(`${file}\0${origin.name}`);
			}
		}

		if (isDefaultExport) {
			lookupKeys.add(`${file}\0default`);
		}

		wrappers.push({
			file,
			relative,
			declarationName: nameNode.text,
			lookupKeys: [...lookupKeys],
			targetName: callee.text,
			node: nameNode,
			source,
			libOrigins
		});
	};

	for (const statement of source.statements) {
		if (ts.isFunctionDeclaration(statement) && statement.name && statement.body) {
			inspectCandidate(
				statement,
				statement.name,
				isExportedStatement(statement) || exportedLocalNames.has(statement.name.text),
				isDefaultExportedStatement(statement) ||
					defaultExportedLocalNames.has(statement.name.text),
				false
			);
		} else if (
			ts.isVariableStatement(statement) &&
			(statement.declarationList.flags & ts.NodeFlags.Const) !== 0
		) {
			const statementExported = isExportedStatement(statement);

			for (const declaration of statement.declarationList.declarations) {
				if (
					ts.isIdentifier(declaration.name) &&
					declaration.initializer &&
					(ts.isArrowFunction(declaration.initializer) ||
						ts.isFunctionExpression(declaration.initializer))
				) {
					inspectCandidate(
						declaration.initializer,
						declaration.name,
						statementExported || exportedLocalNames.has(declaration.name.text),
						defaultExportedLocalNames.has(declaration.name.text),
						declaration.type !== undefined
					);
				}
			}
		}
	}

	return wrappers;
}

/**
 * Validate exported Convex service forwarding wrappers against the whole-project module graph.
 *
 * A single-file AST rule cannot distinguish an intentional handler-to-lib service boundary from
 * a redundant service-only wrapper, dead export, or duplicate service entry point. This check
 * allows an exported service-to-lib forwarding wrapper only when it is both:
 * 1. Used as a value by at least one Convex handler/endpoint module, and
 * 2. The unique exported service forwarding wrapper for that underlying lib function.
 */
export function checkConvexServiceWrappers(graph: ModuleGraph, root: string): string[] {
	const handlerUsedServiceExports = new Set<string>();
	const serviceWrappers: ServiceForwardingWrapper[] = [];

	for (const file of graph.files) {
		if (/(?:[/\\](?:_generated|tests?)[/\\]|\.(?:test|spec)\.)/u.test(file)) continue;
		const source = graph.source(file);
		if (!source || source.isDeclarationFile) continue;

		const relative = path.relative(root, file).replaceAll("\\", "/");

		if (isConvexCheckHandler(graph, file, relative)) {
			collectHandlerUsedServiceOrigins(graph, source, handlerUsedServiceExports);
		} else if (isConvexServiceFile(file)) {
			serviceWrappers.push(...collectExportedServiceWrappers(graph, root, file, source));
		}
	}

	const violations: string[] = [];
	const handlerWrappersByLibTarget = new Map<string, ServiceForwardingWrapper[]>();

	for (const wrapper of serviceWrappers) {
		const isUsedByHandler = wrapper.lookupKeys.some((key) => handlerUsedServiceExports.has(key));

		if (!isUsedByHandler) {
			const { line, column } = formatLineColumn(wrapper.source, wrapper.node);
			const primaryOrigin = wrapper.libOrigins[0];
			const targetName = primaryOrigin?.name ?? wrapper.targetName;
			const targetFile = primaryOrigin
				? ` (${path.relative(root, primaryOrigin.file).replaceAll("\\", "/")})`
				: "";
			violations.push(
				`${wrapper.relative}:${line}:${column}: convex-layers/redundantServiceWrapper: Service wrapper '${wrapper.declarationName}' only forwards to '${targetName}'${targetFile} and is not called by any Convex handler. Import '${targetName}' from lib directly in services or remove the unused wrapper.`
			);
			continue;
		}

		const seenTargets = new Set<string>();

		for (const origin of wrapper.libOrigins) {
			const targetKey = `${origin.file}\0${origin.name}`;
			if (seenTargets.has(targetKey)) continue;
			seenTargets.add(targetKey);
			const group = handlerWrappersByLibTarget.get(targetKey) ?? [];
			group.push(wrapper);
			handlerWrappersByLibTarget.set(targetKey, group);
		}
	}

	const reportedDuplicates = new Set<string>();

	for (const [targetKey, group] of handlerWrappersByLibTarget) {
		if (group.length < 2) continue;

		const [originFile = "", originName = ""] = targetKey.split("\0");
		const targetRelative = path.relative(root, originFile).replaceAll("\\", "/");

		for (const wrapper of group) {
			const others = group
				.filter((other) => other !== wrapper)
				.map((other) => `${other.relative}#${other.declarationName}`)
				.sort()
				.join(", ");
			const dedupeKey = `${wrapper.file}\0${wrapper.declarationName}\0${others}`;
			if (reportedDuplicates.has(dedupeKey)) continue;
			reportedDuplicates.add(dedupeKey);
			const { line, column } = formatLineColumn(wrapper.source, wrapper.node);
			violations.push(
				`${wrapper.relative}:${line}:${column}: convex-layers/duplicateServiceWrapper: Service wrapper '${wrapper.declarationName}' duplicates '${others}' forwarding to '${originName}' (${targetRelative}). Share one service entry point across handlers instead.`
			);
		}
	}

	return violations;
}
