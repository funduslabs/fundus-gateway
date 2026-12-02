import { sql, type SQL } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import { killSwitchesSwitch } from "../tables/killSwitchesSwitch.ts";

/**
 * Whether a kill switch stops a tool or its server, as a condition on the
 * outer query's columns (ADR 0023): one of the same tenant on the server,
 * or on the tool, that is active or whose release SpiceDB has not
 * confirmed yet. PostgreSQL holds it from the trigger's commit, before
 * the outbox applies the relationship, so the call path refuses a stopped
 * tool as stopped on every replica.
 */
export function stoppedCondition(columns: {
  readonly tenantId: AnyPgColumn;
  readonly serverId: AnyPgColumn;
  readonly toolId: AnyPgColumn;
}): SQL<boolean> {
  return sql<boolean>`exists (select 1 from ${killSwitchesSwitch} where ${killSwitchesSwitch.tenantId} = ${columns.tenantId} and ${killSwitchesSwitch.serverId} = ${columns.serverId} and (${killSwitchesSwitch.toolId} is null or ${killSwitchesSwitch.toolId} = ${columns.toolId}) and ${killSwitchesSwitch.releaseAppliedAt} is null)`;
}
