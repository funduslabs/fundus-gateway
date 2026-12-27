import type { ITelemetry } from "@fundusstack/server-sdk/http";
import type { IApplicationContext } from "../interfaces/IApplicationContext.ts";

/**
 * Reports the transactions that got no database connection in time as
 * `db.client.connection.timeouts`, by the pool's name
 * (`db.client.connection.pool.name`). It is `0` from the start, so an alert
 * sees the first one.
 *
 * @param telemetry - The service's telemetry.
 * @param databases - The pools whose waits have a time limit.
 */
export function measureConnectionTimeouts(
  telemetry: ITelemetry,
  databases: Pick<IApplicationContext, "database" | "dataKeyDatabase">,
): void {
  const pools = [
    { name: "service-mcp-gateway", timeouts: databases.database.connectionTimeouts },
    { name: "service-mcp-gateway-data-keys", timeouts: databases.dataKeyDatabase.connectionTimeouts },
  ];
  telemetry.meter
    .createObservableCounter("db.client.connection.timeouts", {
      description: "Transactions that got no connection of the pool within database.connectionTimeout.",
      unit: "{timeout}",
    })
    .addCallback((result) => {
      for (const { name, timeouts } of pools) {
        result.observe(timeouts.count(), { "db.client.connection.pool.name": name });
      }
    });
}
