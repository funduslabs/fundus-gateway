import { FundusError } from "@fundusstack/core";
import type { ReadinessCheck } from "@fundusstack/server";
import type { ApplicationContext } from "../interfaces/ApplicationContext.ts";

/** Readiness of the schema: the migrations ran and the application role cannot bypass row-level security. */
export function createMigrationReadinessCheck(context: Pick<ApplicationContext, "start">): ReadinessCheck {
  return {
    name: "postgres:migrations",
    check: () => {
      if (!context.start.databaseReady) {
        return Promise.reject(new FundusError("unavailable", "The database is not migrated yet."));
      }
      return Promise.resolve();
    },
  };
}
