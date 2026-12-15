import { createEnv } from "@t3-oss/env-core";
import { convexServerEnvFields } from "#convex/envSchema";

export const env = createEnv({
	server: convexServerEnvFields,
	runtimeEnv: process.env,
	emptyStringAsUndefined: true
});
