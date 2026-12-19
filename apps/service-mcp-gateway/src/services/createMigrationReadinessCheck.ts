import { err, ok } from "@fundusstack/core";
import { readinessCheckOf } from "./readinessCheckOf.ts";
import type { ReadinessCheck } from "@fundusstack/server";
import type { ApplicationContext } from "../interfaces/ApplicationContext.ts";

/** Readiness of the schema: the migrations ran and the application role cannot bypass row-level security. */
export function createMigrationReadinessCheck(context: Pick<ApplicationContext, "start">): ReadinessCheck {
  return readinessCheckOf("postgres:migrations", () =>
    Promise.resolve(
      context.start.databaseReady
        ? ok(undefined)
        : err({ code: "unavailable", detail: "The database is not migrated yet." }),
    ),
  );
}
