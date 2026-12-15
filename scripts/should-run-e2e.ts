import { spawnSync } from "node:child_process";
import { appendFileSync } from "node:fs";
import { parseArgs } from "node:util";

const NON_RUNTIME_EXACT_PATHS = new Set([
	".fallowrc.jsonc",
	".github/CODEOWNERS",
	".gitignore",
	".oxfmtrc.json",
	".oxlintrc.json",
	"scripts/get-google-refresh-token.mjs",
	"scripts/lint.ts",
	"scripts/verify.sh",
	"vitest.config.ts",
	"vitest.setup.ts"
]);

const NON_RUNTIME_PREFIXES = [
	".agents/",
	".github/ISSUE_TEMPLATE/",
	"docs/",
	"scripts/tests/",
	"tools/checks/",
	"tools/oxlint/"
];

const PREVIEW_SCRIPT_PATTERN = /^scripts\/preview-.*\.(?:ts|tsx)$/;

const MARKDOWN_PATTERN = /\.mdx?$/i;

function isNonRuntimePath(filePath: string): boolean {
	const normalized = filePath.replaceAll("\\", "/").replace(/^\.\//, "");

	if (!normalized) {
		return false;
	}

	if (MARKDOWN_PATTERN.test(normalized)) {
		return true;
	}

	if (NON_RUNTIME_EXACT_PATHS.has(normalized)) {
		return true;
	}

	if (NON_RUNTIME_PREFIXES.some((prefix) => normalized.startsWith(prefix))) {
		return true;
	}

	return PREVIEW_SCRIPT_PATTERN.test(normalized);
}

interface E2ESelectionResult {
	run: boolean;
	reason: string;
	triggeringFiles: string[];
}

function evaluateE2ESelection(changedFiles: readonly string[]): E2ESelectionResult {
	if (changedFiles.length === 0) {
		return {
			run: true,
			reason: "No changed files detected; running E2E as a safety fallback.",
			triggeringFiles: []
		};
	}

	const triggeringFiles = changedFiles.filter((filePath) => !isNonRuntimePath(filePath));

	if (triggeringFiles.length === 0) {
		return {
			run: false,
			reason: `All ${changedFiles.length} changed file(s) are non-runtime docs, agent files, or local tooling.`,
			triggeringFiles: []
		};
	}

	const sample = triggeringFiles.slice(0, 5).join(", ");
	const suffix = triggeringFiles.length > 5 ? ` (+${triggeringFiles.length - 5} more)` : "";

	return {
		run: true,
		reason: `${triggeringFiles.length} changed file(s) can affect runtime, build, or E2E: ${sample}${suffix}`,
		triggeringFiles
	};
}

function listChangedFiles(baseRef: string, headRef: string): string[] | null {
	// --no-renames emits both the old and new paths so renames crossing the runtime boundary always run E2E.
	const result = spawnSync(
		"git",
		["diff", "--no-renames", "--name-only", "-z", `${baseRef}...${headRef}`],
		{ encoding: "utf8", maxBuffer: 10 * 1024 * 1024 }
	);

	if (result.status !== 0 || result.error) {
		return null;
	}

	return result.stdout.split("\0").filter((entry) => entry.length > 0);
}

function writeGitHubOutputs(result: E2ESelectionResult, changedFiles: readonly string[]) {
	const outputPath = process.env.GITHUB_OUTPUT;

	if (outputPath) {
		appendFileSync(outputPath, `run=${result.run ? "true" : "false"}\n`);
	}

	const summaryPath = process.env.GITHUB_STEP_SUMMARY;

	if (summaryPath && !result.run) {
		const listed = changedFiles.slice(0, 20).map((filePath) => `- \`${filePath}\``);

		if (changedFiles.length > 20) {
			listed.push(`- ...and ${changedFiles.length - 20} more`);
		}

		appendFileSync(
			summaryPath,
			`Skipped E2E tests: ${result.reason}\n\nChanged files:\n${listed.join("\n")}\n`
		);
	}
}

const parsed = parseArgs({
	args: process.argv.slice(2),
	allowPositionals: true,
	options: {
		base: { type: "string" },
		head: { type: "string" },
		files: { type: "boolean", default: false }
	}
});

let changedFiles: string[] | null = null;

let selection: E2ESelectionResult;

if (parsed.values.files) {
	changedFiles = parsed.positionals;
	selection = evaluateE2ESelection(changedFiles);
} else if (parsed.values.base && parsed.values.head) {
	changedFiles = listChangedFiles(parsed.values.base, parsed.values.head);
	selection =
		changedFiles === null
			? {
					run: true,
					reason: "Unable to diff base and head commits; running E2E as a safety fallback.",
					triggeringFiles: []
				}
			: evaluateE2ESelection(changedFiles);
} else {
	console.error(
		"Usage: bun scripts/should-run-e2e.ts --base <ref> --head <ref> | --files <path...>"
	);
	process.exit(2);
}

writeGitHubOutputs(selection, changedFiles ?? []);

console.log(`E2E: ${selection.run ? "run" : "skip"} (${selection.reason})`);
