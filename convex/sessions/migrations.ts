import { Migrations, vMigrationArgs } from "@convex-dev/migrations";
import type { RegisteredMutation } from "convex/server";
import type { Infer } from "convex/values";
import { components, internal } from "#convex/_generated/api";
import { backfillSessionNotes } from "#convex/sessions/services/messages";
import schema from "#convex/schema";

const migrations = new Migrations(components.migrations, { schema });

export const backfillSessionMessages: RegisteredMutation<
	"internal",
	Infer<typeof vMigrationArgs>,
	Promise<unknown>
> = migrations.define({ table: "bookings", batchSize: 50, migrateOne: backfillSessionNotes });

export const runBackfillSessionMessages = migrations.runner(
	internal.sessions.migrations.backfillSessionMessages
);
