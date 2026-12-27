import { err, ok } from "@fundusstack/platform-sdk/core";
import { readinessCheckOf } from "./readinessCheckOf.ts";
import type { IReadinessCheck } from "@fundusstack/server-sdk/http";
import type { IApplicationContext } from "../interfaces/IApplicationContext.ts";

/**
 * Readiness of the schema: the migrations ran and the application role cannot bypass row-level security.
 *
 * @param context - The start state, whose `isDatabaseReady` the start sets once the database is ready.
 * @returns The check `postgres:migrations`, which fails until the database is ready.
 */
export function createMigrationReadinessCheck(context: Pick<IApplicationContext, "start">): IReadinessCheck {
  return readinessCheckOf("postgres:migrations", () =>
    Promise.resolve(
      context.start.isDatabaseReady
        ? ok(undefined)
        : err({ code: "unavailable", detail: "The database is not migrated yet." }),
    ),
  );
}
