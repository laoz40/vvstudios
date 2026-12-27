import { spawn } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { stripVTControlCharacters } from "node:util";

const isCi = Boolean(process.env.CI);

const existingBaseUrl = process.env.E2E_BASE_URL || undefined;

let server: ReturnType<typeof spawn> | undefined;

let runner: ReturnType<typeof spawn> | undefined;

const stop = () => {
	runner?.kill("SIGTERM");
	server?.kill("SIGTERM");
};

process.on("SIGINT", stop);

process.on("SIGTERM", stop);

const startIsolatedServer = () => {
	const proc = spawn("bun", ["run", "dev", "--bypass-lock"], {
		stdio: ["ignore", "pipe", "inherit"],
		env: { ...process.env, FORCE_COLOR: "0", E2E_DYNAMIC_PORT: "1" }
	});

	server = proc;

	return new Promise<string>((resolve, reject) => {
		const timeout = setTimeout(() => reject(new Error("Timed out waiting for Vite")), 60_000);
		proc.once("exit", () => clearTimeout(timeout));
		proc.once("error", reject);
		proc.once("exit", (code) => reject(new Error(`Vite exited before becoming ready (${code})`)));
		const lines = createInterface({ input: proc.stdout });
		lines.on("line", (line) => {
			console.log(line);
			const cleanLine = stripVTControlCharacters(line);
			const match = cleanLine.match(/https?:\/\/(?:localhost|127\.0\.0\.1):(\d+)\//u);

			if (match) {
				clearTimeout(timeout);
				resolve(`http://localhost:${match[1]}`);
			}
		});
	});
};

try {
	const address = existingBaseUrl ?? (await startIsolatedServer());

	console.log(`E2E server: ${address}`);

	const outputEnv = isCi
		? {}
		: {
				E2E_OUTPUT_DIR:
					process.env.E2E_OUTPUT_DIR ?? join(tmpdir(), `vvstudios-e2e-${process.pid}`),
				PLAYWRIGHT_HTML_OUTPUT_DIR:
					process.env.PLAYWRIGHT_HTML_OUTPUT_DIR ??
					join(tmpdir(), `vvstudios-e2e-report-${process.pid}`)
			};

	runner = spawn("bunx", ["playwright", "test", ...process.argv.slice(2)], {
		stdio: "inherit",
		env: { ...process.env, E2E_BASE_URL: address, ...outputEnv }
	});

	const exitCode = await new Promise<number>((resolve, reject) => {
		runner!.once("error", reject);
		runner!.once("exit", (code) => resolve(code ?? 1));
	});

	process.exitCode = exitCode;
} finally {
	stop();
}
