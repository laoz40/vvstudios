import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const SOURCE_FILE_PATTERN = /\.(?:[cm]?[jt]sx?)$/;

const IGNORED_PATH_PATTERNS = [
	/^convex\/_generated\//,
	/^src\/.*\.gen\.ts$/,
	/^tools\/oxlint\/checks\/no-lint-disable\.test\.ts$/
];

const LINT_DISABLE_PATTERN = /(?:\/\/|\/\*)\s*(?:oxlint|eslint)-disable(?:-next-line|-line)?\b/;

export function isCheckedSourcePath(filePath: string): boolean {
	if (!SOURCE_FILE_PATTERN.test(filePath)) return false;

	return !IGNORED_PATH_PATTERNS.some((pattern) => pattern.test(filePath));
}

export function findLintDisableLines(contents: string): number[] {
	const lines: number[] = [];

	for (const [index, line] of contents.split(/\r?\n/).entries()) {
		if (LINT_DISABLE_PATTERN.test(line)) {
			lines.push(index + 1);
		}
	}

	return lines;
}

export function checkLintDisableComments(cwd: string): string[] {
	const paths = execFileSync(
		"git",
		["ls-files", "--cached", "--others", "--exclude-standard", "-z"],
		{ cwd, encoding: "utf8" }
	).split("\0");

	const violations: string[] = [];

	for (const filePath of paths) {
		if (!filePath || !isCheckedSourcePath(filePath) || !existsSync(`${cwd}/${filePath}`)) continue;

		const contents = readFileSync(`${cwd}/${filePath}`, "utf8");

		for (const line of findLintDisableLines(contents)) {
			violations.push(
				`${filePath}:${line}: lint-disable comment is disallowed; fix or restructure the code instead`
			);
		}
	}

	return violations;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
	const violations = checkLintDisableComments(process.cwd());

	for (const violation of violations) console.error(violation);

	if (violations.length > 0) process.exitCode = 1;
}
