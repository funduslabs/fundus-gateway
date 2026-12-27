import { Given } from "@cucumber/cucumber";
import { useDatabase } from "@fundusstack/testing-sdk/environment";
import type { GatewayWorld } from "../../support/GatewayWorld.ts";
import {
  connectionRowOf,
  storedConnectionOf,
  testOAuthClientOf,
  valueOf,
} from "../../support/storedConnectionOf.ts";

Given(
  "the connection of {string} to the server {string} was stored with the key ring of connections.encryptionKeys",
  async function (this: GatewayWorld, principal: string, server: string) {
    // As a gateway before data keys stored it: the tokens and the registered client's secret under the installation's key ring.
    const connection = await storedConnectionOf(this, { principal, server });
    const { tenantId, principalId } = connection;
    const oauth = await testOAuthClientOf(this, { tenantId, installation: true });
    const grant = valueOf(
      oauth.reEncryptGrant({
        grant: connection.grant,
        owner: { tenantId, principalId },
        associatedData: connectionRowOf(connection),
      }),
    );
    const client = valueOf(oauth.reEncryptClientSecret({ client: connection.client, tenantId }));
    if (grant === connection.grant || client === connection.client) {
      throw new Error("The connection was not encrypted with the data key before.");
    }
    await useDatabase(this.databaseUrl, async (sql) => {
      await sql`
        update mcp_gateway.connections_connection
        set access_token = ${grant.accessToken}, refresh_token = ${grant.refreshToken ?? null}
        where tenant_id = ${tenantId} and id = ${connection.id}`;
      await sql`
        update mcp_gateway.connections_target set client = ${sql.json(JSON.parse(JSON.stringify(client)))}
        where tenant_id = ${tenantId} and server_id = ${connection.serverId}`;
    });
  },
);
