import { ok } from "@fundusstack/platform-sdk/core";
import type { IReadinessCheck } from "@fundusstack/server-sdk/http";
import type { IApplicationContext } from "../interfaces/IApplicationContext.ts";
import { readinessCheckOf } from "./readinessCheckOf.ts";
import { withTimeout } from "./withTimeout.ts";

/**
 * Readiness of PostgreSQL: the application role can run a query.
 *
 * @param context - The database pool and the configuration with the readiness timeout.
 * @returns The check `postgres:connection`, which fails when `select 1` fails or exceeds the timeout.
 */
export function createDatabaseReadinessCheck(
  context: Pick<IApplicationContext, "database" | "config">,
): IReadinessCheck {
  return readinessCheckOf("postgres:connection", async () => {
    const answered = await withTimeout(
      context.database.$client`select 1`.execute(),
      context.config.durations.readinessTimeout,
    );
    return answered.isOk ? ok(undefined) : answered;
  });
}
