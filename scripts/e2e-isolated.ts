import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawn } from "node:child_process";
import { createInterface } from "node:readline";

const server = spawn("bun", ["run", "dev", "--bypass-lock"], {
	stdio: ["ignore", "pipe", "inherit"],
	env: { ...process.env, FORCE_COLOR: "0", E2E_DYNAMIC_PORT: "1" }
});

let runner: ReturnType<typeof spawn> | undefined;

const stop = () => {
	runner?.kill("SIGTERM");
	server.kill("SIGTERM");
};

process.on("SIGINT", stop);

process.on("SIGTERM", stop);

try {
	const address = await new Promise<string>((resolve, reject) => {
		const timeout = setTimeout(() => reject(new Error("Timed out waiting for Vite")), 60_000);
		server.once("exit", () => clearTimeout(timeout));
		server.once("error", reject);
		server.once("exit", (code) => reject(new Error(`Vite exited before becoming ready (${code})`)));
		const lines = createInterface({ input: server.stdout });
		lines.on("line", (line) => {
			console.log(line);
			const match = line.match(/https?:\/\/(?:localhost|127\.0\.0\.1):(\d+)\//u);

			if (match) {
				clearTimeout(timeout);
				resolve(`http://localhost:${match[1]}`);
			}
		});
	});

	console.log(`E2E server: ${address}`);
	runner = spawn("bunx", ["playwright", "test", ...process.argv.slice(2)], {
		stdio: "inherit",
		env: {
			...process.env,
			E2E_BASE_URL: address,
			E2E_OUTPUT_DIR: join(tmpdir(), `vvstudios-e2e-${process.pid}`),
			PLAYWRIGHT_HTML_OUTPUT_DIR: join(tmpdir(), `vvstudios-e2e-report-${process.pid}`)
		}
	});

	const exitCode = await new Promise<number>((resolve, reject) => {
		runner!.once("error", reject);
		runner!.once("exit", (code) => resolve(code ?? 1));
	});

	process.exitCode = exitCode;
} finally {
	stop();
}
