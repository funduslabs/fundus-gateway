import { and, eq, sql } from "drizzle-orm";
import { serversServer } from "../../servers/index.ts";
import { connectionsConnection } from "../tables/connectionsConnection.ts";
import { connectionsTarget } from "../tables/connectionsTarget.ts";

/**
 * The join condition of a connection with its server's current target, of
 * the connection's issuer and client: found for the server's URL now and
 * its OAuth configuration now (ADR 0025 §2, §5). Needs `servers_server`
 * joined by the connection's server.
 */
export const currentTargetCondition = and(
  eq(connectionsTarget.tenantId, connectionsConnection.tenantId),
  eq(connectionsTarget.serverId, connectionsConnection.serverId),
  eq(connectionsTarget.serverUrl, serversServer.url),
  // The target's time came through JavaScript, which keeps milliseconds only.
  sql`${connectionsTarget.configuredAt} is not distinct from date_trunc('milliseconds', ${serversServer.credentialUpdatedAt})`,
  sql`${connectionsTarget.target} ->> 'issuer' = ${connectionsConnection.issuer}`,
  sql`${connectionsTarget.client} ->> 'clientId' = ${connectionsConnection.clientId}`,
);
