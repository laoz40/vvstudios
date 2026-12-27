import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { convexServerEnvFields } from "../convex/envSchema.ts";

const STRIPPED_ENV_KEYS = new Set([
	"CONVEX_DEPLOYMENT",
	"VITE_CONVEX_URL",
	"VITE_CONVEX_SITE_URL",
	"PORT"
]);

const CONVEX_HEADER_COMMENT = "# Deployment used by `npx convex dev`";

const USAGE = `Usage: bun run worktree:setup [options]

Bootstrap a git worktree with an isolated local Convex deployment.

Options:
  --source-env <path>  Path to source .env.local (defaults to $T3CODE_PROJECT_ROOT/.env.local,
                       then the main git worktree's .env.local, then this worktree's .env.local)
  --team <slug>        Convex team slug (auto-detected from source CONVEX_DEPLOYMENT comment)
  --project <slug>     Convex project slug (auto-detected from source CONVEX_DEPLOYMENT comment)
  --skip-convex        Only copy/strip .env.local; skip local Convex init, env sync, and push
  -h, --help           Show this help message`;

interface TeamAndProject {
	team: string;
	project: string;
}

interface ParsedEnvSource {
	strippedContent: string;
	strippedKeys: string[];
	serverEnvLines: string[];
	serverEnvKeys: Set<string>;
	teamAndProject: TeamAndProject | undefined;
}

function parseCliArgs() {
	const { values } = parseArgs({
		args: process.argv.slice(2),
		options: {
			"source-env": { type: "string" },
			team: { type: "string" },
			project: { type: "string" },
			"skip-convex": { type: "boolean", default: false },
			help: { type: "boolean", short: "h", default: false }
		},
		strict: true,
		allowPositionals: false
	});

	return {
		sourceEnv: values["source-env"],
		team: values.team,
		project: values.project,
		skipConvex: values["skip-convex"],
		help: values.help
	};
}

function getMainWorktreeRoot(cwd: string): string | undefined {
	const result = spawnSync("git", ["worktree", "list", "--porcelain"], {
		cwd,
		encoding: "utf8",
		stdio: ["ignore", "pipe", "ignore"]
	});

	if (result.status !== 0) {
		return undefined;
	}

	const firstWorktreeLine = result.stdout
		.split(/\r?\n/u)
		.find((line) => line.startsWith("worktree "));

	return firstWorktreeLine?.slice("worktree ".length).trim() || undefined;
}

function resolveSourceEnvPath(
	explicitPath: string | undefined,
	worktreeRoot: string,
	mainWorktreeRoot: string | undefined
): string {
	if (explicitPath) {
		const resolved = path.resolve(process.cwd(), explicitPath);

		if (!fs.existsSync(resolved)) {
			throw new Error(`Source env file not found: ${resolved}`);
		}

		return resolved;
	}

	const candidates: string[] = [];

	if (process.env.T3CODE_PROJECT_ROOT) {
		candidates.push(path.join(process.env.T3CODE_PROJECT_ROOT, ".env.local"));
	}

	if (mainWorktreeRoot && path.resolve(mainWorktreeRoot) !== path.resolve(worktreeRoot)) {
		candidates.push(path.join(mainWorktreeRoot, ".env.local"));
	}

	candidates.push(path.join(worktreeRoot, ".env.local"));

	for (const candidate of candidates) {
		if (fs.existsSync(candidate)) {
			return candidate;
		}
	}

	throw new Error(
		`Could not locate a source .env.local file. Checked:\n${candidates.map((c) => `  - ${c}`).join("\n")}\nPass --source-env <path> or set T3CODE_PROJECT_ROOT.`
	);
}

function extractTeamAndProject(content: string): TeamAndProject | undefined {
	for (const line of content.split(/\r?\n/u)) {
		if (!line.trimStart().startsWith("CONVEX_DEPLOYMENT=")) {
			continue;
		}

		const match = line.match(/#\s*team:\s*([a-zA-Z0-9_-]+)\s*,\s*project:\s*([a-zA-Z0-9_-]+)/u);

		if (match?.[1] && match[2]) {
			return { team: match[1], project: match[2] };
		}
	}

	return undefined;
}

function parseEnvKey(line: string): string | undefined {
	const trimmed = line.trim();

	if (!trimmed || trimmed.startsWith("#")) {
		return undefined;
	}

	const normalized = trimmed.startsWith("export ")
		? trimmed.slice("export ".length).trim()
		: trimmed;

	const equalsIndex = normalized.indexOf("=");

	if (equalsIndex <= 0) {
		return undefined;
	}

	return normalized.slice(0, equalsIndex).trim() || undefined;
}

function parseSourceEnv(content: string): ParsedEnvSource {
	const serverEnvFieldNames = new Set(Object.keys(convexServerEnvFields));
	const keptLines: string[] = [];
	const strippedKeys: string[] = [];
	const serverEnvLines: string[] = [];
	const serverEnvKeys = new Set<string>();

	for (const line of content.split(/\r?\n/u)) {
		if (line.trim() === CONVEX_HEADER_COMMENT) {
			continue;
		}

		const key = parseEnvKey(line);

		if (key && STRIPPED_ENV_KEYS.has(key)) {
			strippedKeys.push(key);
			continue;
		}

		keptLines.push(line);

		if (key && serverEnvFieldNames.has(key)) {
			const trimmed = line.trim();

			const envLine = trimmed.startsWith("export ")
				? trimmed.slice("export ".length).trim()
				: trimmed;

			serverEnvLines.push(envLine);
			serverEnvKeys.add(key);
		}
	}

	const trimmedOutput = keptLines.join("\n").replace(/^\n+/u, "").replace(/\n+$/u, "");

	return {
		strippedContent: trimmedOutput ? `${trimmedOutput}\n` : "",
		strippedKeys: [...new Set(strippedKeys)],
		serverEnvLines,
		serverEnvKeys,
		teamAndProject: extractTeamAndProject(content)
	};
}

function runConvexCommand(args: string[], worktreeRoot: string, stdinInput?: string): void {
	const env = { ...process.env };
	delete env.CONVEX_DEPLOY_KEY;

	const result = spawnSync("bunx", ["convex", ...args], {
		cwd: worktreeRoot,
		env,
		input: stdinInput,
		stdio: stdinInput !== undefined ? ["pipe", "inherit", "inherit"] : "inherit"
	});

	if (result.error) {
		throw result.error;
	}

	if (result.status !== 0) {
		throw new Error(`convex ${args.join(" ")} failed with exit code ${result.status ?? 1}`);
	}
}

function resolveTeamAndProject(
	explicitTeam: string | undefined,
	explicitProject: string | undefined,
	fromSource: TeamAndProject | undefined,
	mainWorktreeRoot: string | undefined
): TeamAndProject | undefined {
	if (explicitTeam && explicitProject) {
		return { team: explicitTeam, project: explicitProject };
	}

	if (fromSource) {
		return {
			team: explicitTeam ?? fromSource.team,
			project: explicitProject ?? fromSource.project
		};
	}

	if (mainWorktreeRoot) {
		const mainEnvPath = path.join(mainWorktreeRoot, ".env.local");

		if (fs.existsSync(mainEnvPath)) {
			const fromMain = extractTeamAndProject(fs.readFileSync(mainEnvPath, "utf8"));

			if (fromMain) {
				return {
					team: explicitTeam ?? fromMain.team,
					project: explicitProject ?? fromMain.project
				};
			}
		}
	}

	return undefined;
}

function selectOrCreateLocalConvexDeployment(
	worktreeRoot: string,
	teamAndProject: TeamAndProject | undefined
): void {
	const localConfigPath = path.join(worktreeRoot, ".convex", "local", "default", "config.json");

	if (fs.existsSync(localConfigPath)) {
		console.log("Local Convex deployment already exists; selecting it...");
		runConvexCommand(["deployment", "select", "local"], worktreeRoot);

		return;
	}

	if (!teamAndProject) {
		throw new Error(
			"Could not detect Convex team and project slugs from source .env.local. Pass --team <slug> --project <slug> or run `bunx convex deployment create <team>:<project>:local --select`."
		);
	}

	const targetRef = `${teamAndProject.team}:${teamAndProject.project}:local`;
	console.log(`Creating and selecting local Convex deployment (${targetRef})...`);
	runConvexCommand(["deployment", "create", targetRef, "--select"], worktreeRoot);
}

function syncLocalConvexEnv(worktreeRoot: string, parsed: ParsedEnvSource): void {
	const expectedKeys = Object.keys(convexServerEnvFields);
	const missingKeys = expectedKeys.filter((key) => !parsed.serverEnvKeys.has(key));

	if (parsed.serverEnvLines.length > 0) {
		console.log(
			`Syncing ${parsed.serverEnvLines.length} Convex server env var(s) into local deployment...`
		);
		runConvexCommand(
			["env", "set", "--deployment", "local", "--force"],
			worktreeRoot,
			`${parsed.serverEnvLines.join("\n")}\n`
		);
	}

	if (missingKeys.length > 0) {
		console.warn(
			`Warning: ${missingKeys.length} key(s) from convex/envSchema.ts were not in source .env.local: ${missingKeys.join(", ")}`
		);
	}
}

function main() {
	const options = parseCliArgs();

	if (options.help) {
		console.log(USAGE);

		return;
	}

	const worktreeRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
	const mainWorktreeRoot = getMainWorktreeRoot(worktreeRoot);
	const sourceEnvPath = resolveSourceEnvPath(options.sourceEnv, worktreeRoot, mainWorktreeRoot);
	const targetEnvPath = path.join(worktreeRoot, ".env.local");

	const sourceContent = fs.readFileSync(sourceEnvPath, "utf8");
	const parsed = parseSourceEnv(sourceContent);

	fs.writeFileSync(targetEnvPath, parsed.strippedContent, { encoding: "utf8", mode: 0o600 });

	const strippedSummary =
		parsed.strippedKeys.length > 0 ? parsed.strippedKeys.join(", ") : "none present";

	console.log(`Wrote .env.local from ${sourceEnvPath} (stripped: ${strippedSummary}).`);

	if (options.skipConvex) {
		console.log("Skipped local Convex setup (--skip-convex).");

		return;
	}

	const teamAndProject = resolveTeamAndProject(
		options.team,
		options.project,
		parsed.teamAndProject,
		mainWorktreeRoot
	);

	selectOrCreateLocalConvexDeployment(worktreeRoot, teamAndProject);
	syncLocalConvexEnv(worktreeRoot, parsed);

	console.log("Pushing Convex functions once to local deployment...");
	runConvexCommand(["dev", "--once"], worktreeRoot);

	console.log(
		"\nWorktree local Convex setup complete. For manual Stripe webhook/payment E2E testing, switch to cloud dev with `bunx convex deployment select dev` (and back with `bunx convex deployment select local`)."
	);
}

main();
