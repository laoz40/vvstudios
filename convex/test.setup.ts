/// <reference types="vite/client" />

import { register as registerMigrations } from "@convex-dev/migrations/test";
import { register as registerRateLimiter } from "@convex-dev/rate-limiter/test";
import { convexTest } from "convex-test";
import schema from "#convex/schema";

const modules = import.meta.glob([
	"./*.ts",
	"./**/*.ts",
	"!./test.setup.ts",
	"!./tests/**",
	"!./**/*.test.ts"
]);

export function createConvexTest() {
	const testClient = convexTest(schema, modules);
	registerMigrations(testClient);
	registerRateLimiter(testClient);

	return testClient;
}
