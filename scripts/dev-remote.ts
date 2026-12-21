import { spawn, spawnSync } from "node:child_process";
import { createInterface } from "node:readline";
import { stripVTControlCharacters } from "node:util";
import { z } from "zod";

const tailscaleStatusSchema = z.object({
	Self: z.object({ DNSName: z.string().optional() }).optional()
});

const tailscaleServeSchema = z.object({
	Web: z
		.record(
			z.string(),
			z.object({
				Handlers: z.record(z.string(), z.object({ Proxy: z.string().optional() })).optional()
			})
		)
		.optional()
});

const runTailscale = (args: string[]) => {
	const result = spawnSync("tailscale", args, { encoding: "utf8" });

	if (result.error) {
		throw result.error;
	}

	if (result.status !== 0) {
		throw new Error(result.stderr.trim() || `tailscale ${args.join(" ")} failed`);
	}

	return result.stdout;
};

const getDnsName = (): string => {
	const status = tailscaleStatusSchema.parse(JSON.parse(runTailscale(["status", "--json"])));
	const dnsName = status.Self?.DNSName?.replace(/\.$/u, "");

	if (!dnsName) {
		throw new Error("Could not determine Tailscale DNS name from `tailscale status --json`");
	}

	return dnsName;
};

const findExistingServeUrl = (port: string): string | undefined => {
	const config = tailscaleServeSchema.parse(
		JSON.parse(runTailscale(["serve", "status", "--json"]))
	);

	const target = `http://127.0.0.1:${port}`;

	for (const [hostPort, entry] of Object.entries(config.Web ?? {})) {
		if (entry.Handlers?.["/"]?.Proxy === target) {
			return hostPort.endsWith(":443") ? `https://${hostPort.slice(0, -4)}` : `https://${hostPort}`;
		}
	}

	return undefined;
};

const server = spawn("bun", ["run", "dev", "--bypass-lock", ...process.argv.slice(2)], {
	stdio: ["ignore", "pipe", "inherit"],
	env: { ...process.env, FORCE_COLOR: "0", E2E_DYNAMIC_PORT: "1" }
});

let createdServePort: string | undefined;

let cleanedUp = false;

const cleanup = () => {
	if (cleanedUp) {
		return;
	}

	cleanedUp = true;

	if (createdServePort) {
		const port = createdServePort;
		createdServePort = undefined;
		spawnSync("tailscale", ["serve", `--https=${port}`, "off"], { stdio: "ignore" });
	}

	server.kill("SIGTERM");
};

process.on("SIGINT", cleanup);

process.on("SIGTERM", cleanup);

try {
	const port = await new Promise<string>((resolve, reject) => {
		const timeout = setTimeout(() => reject(new Error("Timed out waiting for Vite")), 60_000);
		server.once("error", (error) => {
			clearTimeout(timeout);
			reject(error);
		});
		server.once("exit", (code) => {
			clearTimeout(timeout);
			reject(new Error(`Vite exited before becoming ready (${code})`));
		});
		const lines = createInterface({ input: server.stdout });
		lines.on("line", (line) => {
			console.log(line);
			const cleanLine = stripVTControlCharacters(line);
			const portMatch = cleanLine.match(/https?:\/\/(?:localhost|127\.0\.0\.1):(\d+)\//u)?.[1];

			if (portMatch) {
				clearTimeout(timeout);
				resolve(portMatch);
			}
		});
	});

	let remoteUrl = findExistingServeUrl(port);

	if (!remoteUrl) {
		const dnsName = getDnsName();
		runTailscale(["serve", "--bg", `--https=${port}`, `http://127.0.0.1:${port}`]);
		createdServePort = port;
		remoteUrl = `https://${dnsName}:${port}`;
	}

	console.log(`\nRemote URL: ${remoteUrl}\n`);

	const exitCode = await new Promise<number>((resolve) => {
		server.once("exit", (code) => resolve(code ?? 0));
	});

	process.exitCode = exitCode;
} finally {
	cleanup();
}
