/**
 * Lint-disable comment check.
 *
 * Directive detection
 * Reports oxlint-disable and eslint-disable line and block comments while ignoring plain prose.
 *
 * Path filtering
 * Checks source files and skips generated outputs and non-source files.
 *
 * CLI behavior
 * Exits non-zero when a tracked or untracked source file contains a lint-disable comment.
 */
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { findLintDisableLines, isCheckedSourcePath } from "../../checks/no-lint-disable.ts";

void test("reports oxlint-disable and eslint-disable comments with line numbers", () => {
	const source = [
		"const ok = 1;",
		"// oxlint-disable-next-line no-unused-vars",
		"const a = 2;",
		"/* eslint-disable */",
		"const b = 3; // oxlint-disable-line eqeqeq",
		"// Mentioning oxlint-disable in a sentence is fine."
	].join("\n");

	assert.deepEqual(findLintDisableLines(source), [2, 4, 5]);
});

void test("filters generated and non-source paths", () => {
	assert.equal(isCheckedSourcePath("src/app.tsx"), true);
	assert.equal(isCheckedSourcePath("convex/env.ts"), true);
	assert.equal(isCheckedSourcePath("convex/_generated/api.d.ts"), false);
	assert.equal(isCheckedSourcePath("src/routeTree.gen.ts"), false);
	assert.equal(isCheckedSourcePath("AGENTS.md"), false);
});

void test("CLI rejects lint-disable comments in source files and passes when removed", () => {
	const cwd = mkdtempSync(join(tmpdir(), "no-lint-disable-"));
	const script = fileURLToPath(new URL("../../checks/no-lint-disable.ts", import.meta.url));

	try {
		execFileSync("git", ["init", "--quiet"], { cwd });
		mkdirSync(join(cwd, "src"), { recursive: true });
		writeFileSync(join(cwd, "src/example.ts"), "// oxlint-disable-next-line no-undef\nexport const x = 1;\n");

		const failed = spawnSync(process.execPath, ["--experimental-strip-types", script], {
			cwd,
			encoding: "utf8"
		});

		assert.equal(failed.status, 1);
		assert.match(failed.stderr, /src\/example\.ts:1: lint-disable comment is disallowed/);

		writeFileSync(join(cwd, "src/example.ts"), "export const x = 1;\n");

		const passed = spawnSync(process.execPath, ["--experimental-strip-types", script], {
			cwd,
			encoding: "utf8"
		});

		assert.equal(passed.status, 0);
	} finally {
		rmSync(cwd, { recursive: true, force: true });
	}
});
