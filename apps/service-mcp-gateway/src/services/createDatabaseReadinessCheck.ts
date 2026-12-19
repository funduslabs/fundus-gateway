import { ok } from "@fundusstack/core";
import type { ReadinessCheck } from "@fundusstack/server";
import type { IApplicationContext } from "../interfaces/IApplicationContext.ts";
import { readinessCheckOf } from "./readinessCheckOf.ts";
import { withTimeout } from "./withTimeout.ts";

/** Readiness of PostgreSQL: the application role can run a query. */
export function createDatabaseReadinessCheck(
  context: Pick<IApplicationContext, "database" | "config">,
): ReadinessCheck {
  return readinessCheckOf("postgres:connection", async () => {
    const answered = await withTimeout(
      context.database.$client`select 1`.execute(),
      context.config.durations.readinessTimeout,
    );
    return answered.isOk ? ok(undefined) : answered;
  });
}
